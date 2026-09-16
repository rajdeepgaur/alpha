import { FastifyPluginAsync } from "fastify";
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

    try {
      let processedImage: ProcessedImage | undefined;
      if (image) {
        try {
          processedImage = processBase64Image(image);
        } catch {
          // Optional image decoding error can be ignored or warned
        }
      }

      // 2. Invoke interactive technical Q&A AI
      const replyText = await aiGateway.followUpChat({
        messages,
        analysisContext,
        image: processedImage
      });

      return reply.code(200).send({
        reply: replyText
      });
    } catch (err: any) {
      request.log.error({ err }, "Follow-up chat failed");
      return reply.code(500).send({
        error: "CHAT_FAILED",
        message: err.message || "Failed to process chat query"
      });
    }
  });
};
