import { createRemoteJWKSet, jwtVerify } from "jose";
import { sql } from "drizzle-orm";
import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from "fastify";
import { env } from "../config/env.js";
import { signJwt, type JwtClaims } from "../middleware/auth.js";
import { db } from "../db/index.js";
import { issueRefreshToken, revokeRefreshToken, rotateRefreshToken } from "../services/refresh-token.js";

const REFRESH_COOKIE_NAME = "alpha_rt";
const REFRESH_COOKIE_PATH = "/api/v1/auth";
const REFRESH_COOKIE_MAX_AGE = 30 * 24 * 60 * 60; // seconds, 30 days

const neonJwks = createRemoteJWKSet(new URL(`${env.NEON_AUTH_URL}/.well-known/jwks.json`));
// Neon issues `iss` as the bare origin, not the full NEON_AUTH_URL (which carries
// the tenant path, e.g. "/neondb/auth", needed only for the JWKS URL above).
const NEON_JWT_ISSUER = new URL(env.NEON_AUTH_URL).origin;

interface NeonJwtPayload {
  sub: string;
  email: string;
  name?: string | null;
  image?: string | null;
  createdAt?: string;
}

/**
 * Refreshing mints a new access token but `rotateRefreshToken` only knows the
 * user id — re-read the current profile fields from Neon's own `user` table
 * (same Postgres instance, managed by Neon Auth, see AGENTS.md §2a) rather
 * than caching them, so a Neon-side profile edit is reflected immediately.
 */
async function getNeonAuthUser(userId: string): Promise<Omit<JwtClaims, "sub"> | null> {
  const result = await db.execute(
    sql`SELECT email, name, image, "createdAt" FROM neon_auth."user" WHERE id = ${userId} LIMIT 1`
  );
  const row = result.rows[0] as { email: string; name: string | null; image: string | null; createdAt: string | Date } | undefined;
  if (!row) return null;

  return {
    email: row.email,
    name: row.name ?? null,
    avatarUrl: row.image ?? null,
    createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : row.createdAt
  };
}

function setRefreshCookie(reply: FastifyReply, rawToken: string): void {
  reply.setCookie(REFRESH_COOKIE_NAME, rawToken, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: REFRESH_COOKIE_PATH,
    maxAge: REFRESH_COOKIE_MAX_AGE
  });
}

function clearRefreshCookie(reply: FastifyReply): void {
  reply.clearCookie(REFRESH_COOKIE_NAME, { path: REFRESH_COOKIE_PATH });
}

function readRefreshToken(request: FastifyRequest): string | undefined {
  const cookieToken = request.cookies[REFRESH_COOKIE_NAME];
  if (cookieToken) return cookieToken;
  return (request.body as { refreshToken?: string } | undefined)?.refreshToken;
}

export const authRoute: FastifyPluginAsync = async (fastify) => {
  fastify.post<{ Body: { neonToken?: string; source?: string } }>("/auth/exchange", async (request, reply) => {
    const { neonToken, source } = request.body ?? {};
    if (!neonToken) {
      return reply.code(401).send({ error: "UNAUTHORIZED", message: "Missing Neon token" });
    }

    let payload: NeonJwtPayload;
    try {
      const result = await jwtVerify(neonToken, neonJwks, { issuer: NEON_JWT_ISSUER });
      payload = result.payload as unknown as NeonJwtPayload;
    } catch (err) {
      request.log.warn({ err }, "Neon JWT verification failed");
      return reply.code(401).send({ error: "UNAUTHORIZED", message: "Invalid or expired sign-in token" });
    }

    if (!payload.sub || !payload.email) {
      return reply.code(401).send({ error: "UNAUTHORIZED", message: "Neon token missing required claims" });
    }

    const createdAt = payload.createdAt ?? new Date().toISOString();
    const accessToken = await signJwt({
      sub: payload.sub,
      email: payload.email,
      name: payload.name ?? null,
      avatarUrl: payload.image ?? null,
      createdAt
    });

    const user = {
      id: payload.sub,
      email: payload.email,
      name: payload.name ?? null,
      avatarUrl: payload.image ?? null,
      plan: "FREE",
      createdAt
    };

    const rawRefreshToken = await issueRefreshToken(payload.sub);

    if (source === "extension") {
      return reply.send({ accessToken, refreshToken: rawRefreshToken, user });
    }

    setRefreshCookie(reply, rawRefreshToken);
    return reply.send({ accessToken, user });
  });

  fastify.post("/auth/refresh", async (request, reply) => {
    const refreshToken = readRefreshToken(request);
    if (!refreshToken) {
      return reply.code(401).send({ error: "UNAUTHORIZED", message: "Missing refresh token" });
    }

    const rotated = await rotateRefreshToken(refreshToken);
    if (!rotated) {
      clearRefreshCookie(reply);
      return reply.code(401).send({ error: "UNAUTHORIZED", message: "Invalid or expired refresh token" });
    }

    const profile = await getNeonAuthUser(rotated.userId);
    if (!profile) {
      clearRefreshCookie(reply);
      return reply.code(401).send({ error: "UNAUTHORIZED", message: "User no longer exists" });
    }

    const accessToken = await signJwt({ sub: rotated.userId, ...profile });

    const usingCookie = Boolean(request.cookies[REFRESH_COOKIE_NAME]);
    if (usingCookie) {
      setRefreshCookie(reply, rotated.rawToken);
      return reply.send({ accessToken });
    }

    return reply.send({ accessToken, refreshToken: rotated.rawToken });
  });

  fastify.post("/auth/revoke", async (request, reply) => {
    const refreshToken = readRefreshToken(request);
    if (refreshToken) await revokeRefreshToken(refreshToken);
    clearRefreshCookie(reply);
    return reply.send({ ok: true });
  });
};
