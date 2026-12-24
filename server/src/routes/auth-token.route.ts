import { parseCookies } from "better-auth/cookies";
import type { FastifyPluginAsync } from "fastify";
import { auth } from "../lib/auth.js";
import { authenticate } from "../middleware/auth.js";

/**
 * Hands the website a signed bearer token to relay to the extension. Session
 * cookie only: a bearer token must not be exchangeable for another one.
 */
export const authTokenRoute: FastifyPluginAsync = async (fastify) => {
  fastify.get(
    "/auth/extension-token",
    {
      preHandler: [
        async (request, reply) => {
          reply.header("Cache-Control", "no-store");
          if (request.headers.authorization !== undefined) {
            return reply.code(401).send({ error: "UNAUTHORIZED", message: "Session cookie required" });
          }
        },
        authenticate
      ]
    },
    async (request, reply) => {
      // Better Auth's own name for the cookie: production adds a `__Secure-` prefix.
      const { authCookies } = await auth.$context;
      // Already `token.signature`, and `authenticate` has just checked the signature.
      const token = parseCookies(request.headers.cookie ?? "").get(authCookies.sessionToken.name);

      if (!token) {
        return reply.code(401).send({ error: "UNAUTHORIZED", message: "Not signed in" });
      }

      return reply.send({ token });
    }
  );
};
