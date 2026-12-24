import type { FastifyPluginAsync, FastifyRequest } from "fastify";
import { Readable } from "node:stream";
import { ChatRequestSchema } from "@alpha/shared";
import { processBase64Image, ProcessedImage } from "../services/image-processor.js";
import { ContentBlockedError, aiGateway } from "../services/ai-gateway.js";
import { authenticate } from "../middleware/auth.js";
import { env } from "../config/env.js";
import { addMessage, countUserMessagesToday, getScanAnalysis, recentMessages } from "../services/scan-store.js";

const CHAT_MESSAGES_PER_MINUTE = 10;

// Messages sent to the LLM with the scan's analysis, the new one included
const CHAT_CONTEXT_MESSAGES = 20;

// The only error text a client sees; the real error stays in the log
const CHAT_REPLY_FAILED = "Failed to generate a reply.";

// Sent when the provider's safety filter blocks a reply
const CHAT_REPLY_BLOCKED = "I can only help with the technical analysis of this chart.";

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
    const userId = request.user!.id;

    // 1. Validate. The schema is strict: `messages` or `analysisContext` from an old client is a 400.
    const parseResult = ChatRequestSchema.safeParse(request.body);
    if (!parseResult.success) {
      return reply.code(400).send({
        error: "INVALID_REQUEST",
        message: "Invalid chat payload",
        details: parseResult.error.format()
      });
    }

    const { scanId, message, image } = parseResult.data;

    // 2. The scan must be the user's. Missing and not-owned look the same.
    const analysis = await getScanAnalysis(userId, scanId);
    if (!analysis) {
      return reply.code(404).send({ error: "NOT_FOUND", message: "Scan not found" });
    }

    // 3. Daily chat limit, across all the user's scans, before the LLM is called
    if ((await countUserMessagesToday(userId)) >= env.CHAT_DAILY_LIMIT) {
      return reply.code(429).send({
        error: "CHAT_DAILY_LIMIT_REACHED",
        message: "Daily chat limit reached. Try again tomorrow."
      });
    }

    let processedImage: ProcessedImage | undefined;
    if (image) {
      try {
        processedImage = processBase64Image(image);
      } catch {
        // Optional image decoding error can be ignored or warned
      }
    }

    // 4. Save the user's message first: it counts toward the limit even if the reply fails.
    // Then load the recent messages, which now end with it.
    await addMessage(scanId, userId, "user", message);
    const messages = await recentMessages(userId, scanId, CHAT_CONTEXT_MESSAGES);

    // 5. Stream the reply back as plain text chunks. Once the first chunk is
    // written the response is already committed to 200 OK, so a failure
    // mid-stream is surfaced as trailing text rather than an HTTP error status.
    async function* textChunks() {
      let replyText = "";
      try {
        for await (const chunk of aiGateway.followUpChatStream({
          analysisContext: analysis!,
          messages,
          image: processedImage
        })) {
          replyText += chunk;
          yield chunk;
        }
      } catch (err) {
        if (!(err instanceof ContentBlockedError)) {
          request.log.error({ err }, "Follow-up chat stream failed");
          yield `\n\n${CHAT_REPLY_FAILED}`;
          return; // a failed reply is not saved
        }

        request.log.info("Chat reply blocked by the provider's safety filter");
        if (replyText !== "") {
          // Blocked part way: end on the fixed line and save nothing, as for a failed reply
          yield `\n\n${CHAT_REPLY_BLOCKED}`;
          return;
        }
        // Blocked before any text: the fixed line is the reply, saved so the chat stays in pairs
        replyText = CHAT_REPLY_BLOCKED;
        yield CHAT_REPLY_BLOCKED;
      }

      // Reached only when the stream ended without error, or was blocked before any text. If the client
      // disconnects mid-reply, the generator is closed at its current `yield`
      // and this never runs, so no partial reply is saved.
      if (replyText.trim() === "") return;
      try {
        await addMessage(scanId, userId, "assistant", replyText);
      } catch (err) {
        // The text has been sent already; only the log hears about it
        request.log.error({ err }, "Saving the chat reply failed");
      }
    }

    reply.header("Content-Type", "text/plain; charset=utf-8");
    reply.header("Cache-Control", "no-cache");
    return reply.send(Readable.from(textChunks()));
  });
};
