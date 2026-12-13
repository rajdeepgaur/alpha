import { FastifyPluginAsync } from "fastify";
import { AnalyzeRequestSchema } from "@alpha/shared";
import { processBase64Image } from "../services/image-processor.js";
import { aiGateway } from "../services/ai-gateway.js";
import { authenticate } from "../middleware/auth.js";
import { consumeDailyScan } from "../middleware/quota.js";

export const analyzeRoute: FastifyPluginAsync = async (fastify) => {
  fastify.post("/analyze", { preHandler: [authenticate] }, async (request, reply) => {
    // 1. Validate incoming request body
    const parseResult = AnalyzeRequestSchema.safeParse(request.body);
    if (!parseResult.success) {
      return reply.code(400).send({
        error: "INVALID_REQUEST",
        message: "Invalid request payload",
        details: parseResult.error.format()
      });
    }

    const { image, mimeType, timeframeHint, assetHint } = parseResult.data;

    // 2. Count the scan only now, so a bad request never uses one up
    if (!(await consumeDailyScan(request, reply))) return reply;

    try {
      // 3. Process & sanitize base64 image
      const processedImage = processBase64Image(image, mimeType);

      // 4. Run Multimodal AI Vision Analysis
      const analysis = await aiGateway.analyzeChart({
        image: processedImage,
        assetHint,
        timeframeHint
      });

      return reply.code(200).send(analysis);
    } catch (err: any) {
      request.log.error({ err }, "Chart analysis execution failed");
      return reply.code(500).send({
        error: "ANALYSIS_FAILED",
        message: err.message || "Failed to analyze chart screenshot"
      });
    }
  });
};
