import type { FastifyReply, FastifyRequest } from "fastify";
import type { User } from "better-auth";
import { fromNodeHeaders } from "better-auth/node";
import { auth } from "../lib/auth.js";

declare module "fastify" {
  interface FastifyRequest {
    user?: User;
  }
}

/**
 * One validation path for both surfaces: `getSession` transparently accepts
 * either the website's session cookie or the extension's `Authorization:
 * Bearer` header (via Better Auth's bearer plugin) — see AGENTS.md §2a.
 */
export async function authenticate(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  const session = await auth.api.getSession({ headers: fromNodeHeaders(request.headers) });

  if (!session) {
    reply.code(401).send({ error: "UNAUTHORIZED", message: "Not signed in" });
    return;
  }

  request.user = session.user;
}
