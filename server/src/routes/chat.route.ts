import type { FastifyPluginAsync, FastifyRequest } from "fastify";
import { Readable } from "node:stream";
import { ChatRequestSchema } from "@alpha/shared";
import { processBase64Image, ProcessedImage } from "../services/image-processor.js";
import { aiGateway } from "../services/ai-gateway.js";
import { authenticate } from "../middleware/auth.js";

const CHAT_MESSAGES_PER_MINUTE = 10;

const chatRateLimit = {
  max: CHAT_MESSAGES_PER_MINUTE,
  timeWindow: "1 minute",
  // The plugin appends its hook to the route's own preHandlers, so this runs
  // after `authenticate` has set request.user.
  hook: "preHandler" as const,
  keyGenerator: (request: FastifyRequest) => request.user!.id,
  // The global error handler uses `name` as the response's `error` code.
  errorResponseBuilder: (_request: FastifyRequest, context: { statusCode: number; after: string }) =>
    Object.assign(new Error(`Too many messages. Try again in ${context.after}.`), {
      name: "RATE_LIMITED",
      statusCode: context.statusCode
    })
};

export const chatRoute: FastifyPluginAsync = async (fastify) => {
  fastify.post("/chat", { preHandler: [authenticate], config: { rateLimit: chatRateLimit } }, async (request, reply) => {
    // 1. Validate chat request body
    const parseResult = ChatRequestSchema.safeParse(request.body);
    if (!parseResult.success) {
      return reply.code(400).send({
        error: "INVALID_REQUEST",
        message: "Invalid chat payload",
        details: parseResult.error.format()
      });
    }

    const { messages, analysisContext, image } = parseResult.data;

    let processedImage: ProcessedImage | undefined;
    if (image) {
      try {
        processedImage = processBase64Image(image);
      } catch {
        // Optional image decoding error can be ignored or warned
      }
    }

    // 2. Stream the interactive technical Q&A reply back as plain text chunks.
    // Once the first chunk is written the response is already committed to
    // 200 OK, so a failure mid-stream is surfaced as trailing text rather
    // than an HTTP error status.
    async function* textChunks() {
      try {
        for await (const chunk of aiGateway.followUpChatStream({
          messages,
          analysisContext,
          image: processedImage
        })) {
          yield chunk;
        }
      } catch (err: any) {
        request.log.error({ err }, "Follow-up chat stream failed");
        yield `\n\n[Error: ${err.message || "Failed to generate reply"}]`;
      }
    }

    reply.header("Content-Type", "text/plain; charset=utf-8");
    reply.header("Cache-Control", "no-cache");
    return reply.send(Readable.from(textChunks()));
  });
};
