import { SignJWT, jwtVerify } from "jose";
import type { FastifyReply, FastifyRequest } from "fastify";
import { env } from "../config/env.js";

const secret = new TextEncoder().encode(env.JWT_SECRET);

export interface JwtClaims {
  sub: string;
  email: string;
  name: string | null;
  avatarUrl: string | null;
  createdAt: string;
}

declare module "fastify" {
  interface FastifyRequest {
    user?: JwtClaims;
  }
}

/**
 * Mints OUR OWN short-lived JWT after the Neon OAuth exchange completes.
 * Never verifies Neon's own session token — it's opaque by design (see AGENTS.md §2a).
 */
export async function signJwt(claims: JwtClaims): Promise<string> {
  return new SignJWT({
    email: claims.email,
    name: claims.name,
    avatarUrl: claims.avatarUrl,
    createdAt: claims.createdAt
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(claims.sub)
    .setIssuedAt()
    .setExpirationTime(env.JWT_EXPIRES_IN)
    .sign(secret);
}

export async function authenticate(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  const authHeader = request.headers.authorization;
  if (!authHeader?.startsWith("Bearer ")) {
    reply.code(401).send({ error: "UNAUTHORIZED", message: "Missing bearer token" });
    return;
  }

  const token = authHeader.slice("Bearer ".length);

  try {
    const { payload } = await jwtVerify(token, secret);
    request.user = {
      sub: payload.sub as string,
      email: payload.email as string,
      name: (payload.name as string | null) ?? null,
      avatarUrl: (payload.avatarUrl as string | null) ?? null,
      createdAt: (payload.createdAt as string) ?? new Date().toISOString()
    };
  } catch {
    reply.code(401).send({ error: "UNAUTHORIZED", message: "Invalid or expired token" });
  }
}
