import { FastifyPluginAsync } from "fastify";
import { Readable } from "node:stream";
import { ChatRequestSchema } from "@alpha/shared";
import { processBase64Image, ProcessedImage } from "../services/image-processor.js";
import { aiGateway } from "../services/ai-gateway.js";
import { authenticate } from "../middleware/auth.js";

export const chatRoute: FastifyPluginAsync = async (fastify) => {
  fastify.post("/chat", { preHandler: [authenticate] }, async (request, reply) => {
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
