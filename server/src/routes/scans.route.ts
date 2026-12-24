import type { FastifyPluginAsync, FastifyReply } from "fastify";
import { z } from "zod";
import { authenticate } from "../middleware/auth.js";
import { decodeScanCursor, deleteScan, getScan, listScans } from "../services/scan-store.js";

const ListQuerySchema = z.object({
  cursor: z.string().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20)
});

const ScanParamsSchema = z.object({
  id: z.string().uuid()
});

function invalidRequest(reply: FastifyReply, message: string) {
  return reply.code(400).send({ error: "INVALID_REQUEST", message });
}

// Missing and not-owned look the same, so scan IDs can't be probed
function scanNotFound(reply: FastifyReply) {
  return reply.code(404).send({ error: "NOT_FOUND", message: "Scan not found" });
}

/**
 * The user's saved scans: list, open (with its chat) and delete.
 * Every query filters on the signed-in user's id.
 */
export const scansRoute: FastifyPluginAsync = async (fastify) => {
  fastify.get("/scans", { preHandler: [authenticate] }, async (request, reply) => {
    const query = ListQuerySchema.safeParse(request.query);
    if (!query.success) return invalidRequest(reply, "limit must be a whole number from 1 to 50");

    let cursor = null;
    if (query.data.cursor !== undefined) {
      cursor = decodeScanCursor(query.data.cursor);
      if (!cursor) return invalidRequest(reply, "Invalid cursor");
    }

    const page = await listScans(request.user!.id, cursor, query.data.limit);
    return reply.send(page);
  });

  fastify.get("/scans/:id", { preHandler: [authenticate] }, async (request, reply) => {
    const params = ScanParamsSchema.safeParse(request.params);
    if (!params.success) return invalidRequest(reply, "Invalid scan id");

    const detail = await getScan(request.user!.id, params.data.id);
    if (!detail) return scanNotFound(reply);

    return reply.send(detail);
  });

  fastify.delete("/scans/:id", { preHandler: [authenticate] }, async (request, reply) => {
    const params = ScanParamsSchema.safeParse(request.params);
    if (!params.success) return invalidRequest(reply, "Invalid scan id");

    const deleted = await deleteScan(request.user!.id, params.data.id);
    if (!deleted) return scanNotFound(reply);

    return reply.code(204).send();
  });
};
