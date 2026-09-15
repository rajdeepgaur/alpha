import { randomBytes, createHash } from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "../db/index.js";
import { refreshTokens } from "../db/schema.js";

const REFRESH_TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const REUSE_GRACE_WINDOW_MS = 10 * 1000; // tolerates legitimate concurrent-refresh races

export interface RotatedToken {
  userId: string;
  rawToken: string;
}

export function hashToken(raw: string): string {
  return createHash("sha256").update(raw).digest("hex");
}

export async function issueRefreshToken(userId: string): Promise<string> {
  const rawToken = randomBytes(32).toString("base64url");

  await db.insert(refreshTokens).values({
    userId,
    tokenHash: hashToken(rawToken),
    expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS)
  });

  return rawToken;
}

/**
 * Rotates a refresh token on use. Reusing an already-rotated token outside the
 * grace window is treated as theft and revokes every token for that user.
 */
export async function rotateRefreshToken(raw: string): Promise<RotatedToken | null> {
  const tokenHash = hashToken(raw);

  const [row] = await db.select().from(refreshTokens).where(eq(refreshTokens.tokenHash, tokenHash)).limit(1);

  if (!row || row.expiresAt < new Date()) return null;

  if (row.revokedAt) {
    const revokedMsAgo = Date.now() - row.revokedAt.getTime();
    const withinGrace = revokedMsAgo <= REUSE_GRACE_WINDOW_MS;

    // Only a token revoked by ordinary rotation gets the grace-window pass.
    // A token swept up in a prior family revocation (reason "security") or
    // an explicit sign-out (reason "manual") must never be resurrected, even
    // seconds later — otherwise the grace window designed to tolerate benign
    // concurrent-refresh races would also undo the theft response it exists
    // alongside.
    if (withinGrace && row.revokedReason === "rotated") {
      const rawToken = await issueRefreshToken(row.userId);
      return { userId: row.userId, rawToken };
    }

    await db
      .update(refreshTokens)
      .set({ revokedAt: new Date(), revokedReason: "security" })
      .where(eq(refreshTokens.userId, row.userId));
    return null;
  }

  await db.update(refreshTokens).set({ revokedAt: new Date(), revokedReason: "rotated" }).where(eq(refreshTokens.id, row.id));
  const rawToken = await issueRefreshToken(row.userId);
  return { userId: row.userId, rawToken };
}

export async function revokeRefreshToken(raw: string): Promise<void> {
  await db
    .update(refreshTokens)
    .set({ revokedAt: new Date(), revokedReason: "manual" })
    .where(eq(refreshTokens.tokenHash, hashToken(raw)));
}
