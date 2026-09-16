import type { FastifyPluginAsync } from "fastify";
import { auth } from "../lib/auth.js";

/**
 * Mounts Better Auth's own catch-all handler. Fastify's default JSON body
 * parser is scoped out here (buffer passthrough instead) because Better Auth
 * parses the raw request body itself and some of its own endpoints (e.g.
 * sign-out) send an empty body with a JSON content-type, which Fastify's
 * default parser rejects.
 */
export const authRoute: FastifyPluginAsync = async (fastify) => {
  fastify.addContentTypeParser("application/json", { parseAs: "buffer" }, (_request, body, done) => {
    done(null, body);
  });

  fastify.all("/api/auth/*", async (request, reply) => {
    const url = new URL(request.url, `http://${request.headers.host}`);

    const headers = new Headers();
    for (const [key, value] of Object.entries(request.headers)) {
      if (value) headers.append(key, Array.isArray(value) ? value.join(", ") : value);
    }

    const init: RequestInit = { method: request.method, headers };
    const rawBody = request.body as Buffer | undefined;
    // An empty body must be forwarded as `undefined`, not a zero-length
    // buffer — Better Auth's own endpoints that take no body (e.g. sign-out)
    // fail to parse a present-but-empty JSON body and return 400.
    if (!["GET", "HEAD"].includes(request.method) && rawBody && rawBody.length > 0) {
      init.body = new Uint8Array(rawBody);
    }

    const response = await auth.handler(new Request(url, init));

    reply.status(response.status);
    response.headers.forEach((value, key) => reply.header(key, value));
    reply.send(response.body ? Buffer.from(await response.arrayBuffer()) : null);
  });
};
