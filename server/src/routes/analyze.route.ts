import { FastifyPluginAsync } from "fastify";
import { AnalyzeRequestSchema } from "@alpha/shared";
import { processBase64Image } from "../services/image-processor.js";
import { ContentBlockedError, aiGateway } from "../services/ai-gateway.js";
import { createScan } from "../services/scan-store.js";
import { authenticate } from "../middleware/auth.js";
import { consumeDailyScan, refundQuota } from "../middleware/quota.js";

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
    const countedDate = await consumeDailyScan(request, reply);
    if (countedDate === null) return reply;

    const userId = request.user!.id;

    let analysis;
    let model;
    try {
      // 3. Process & sanitize base64 image
      const processedImage = processBase64Image(image, mimeType);

      // 4. Run Multimodal AI Vision Analysis (validated with the shared schema inside)
      ({ analysis, model } = await aiGateway.analyzeChart({
        image: processedImage,
        assetHint,
        timeframeHint
      }));
    } catch (err) {
      const blocked = err instanceof ContentBlockedError;
      if (blocked) {
        request.log.info("Chart analysis blocked by the provider's safety filter");
      } else {
        request.log.error({ err }, "Chart analysis execution failed");
      }

      // A failed analysis doesn't use up a scan
      try {
        await refundQuota(userId, countedDate);
      } catch (refundErr) {
        request.log.error({ err: refundErr }, "Failed to refund scan quota");
      }

      // Re-sending the same image would be blocked again, so the message doesn't say "Try again"
      if (blocked) {
        return reply.code(422).send({
          error: "CONTENT_BLOCKED",
          message: "This screenshot can't be analysed. Try a different chart."
        });
      }

      // Fixed message: the real error, which can carry SDK text, stays in the log
      return reply.code(500).send({
        error: "ANALYSIS_FAILED",
        message: "Analysis failed. Try again."
      });
    }

    // 5. Save real chart analyses; a no-chart or too-short-timeframe result is not kept
    const worthSaving =
      analysis.chartDetected && analysis.verdict !== "NO_CHART" && analysis.verdict !== "INVALID_TIMEFRAME";
    if (!worthSaving) return reply.code(200).send(analysis);

    try {
      const scanId = await createScan(userId, analysis, model);
      return reply.code(200).send({ ...analysis, scanId });
    } catch (err) {
      // The user still gets the analysis; only the saved copy is missing
      request.log.error({ err }, "Failed to save scan");
      return reply.code(200).send(analysis);
    }
  });
};
