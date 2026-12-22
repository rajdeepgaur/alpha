import Fastify, { FastifyError } from "fastify";
import cors from "@fastify/cors";
import rateLimit from "@fastify/rate-limit";
import sensible from "@fastify/sensible";
import { env } from "./config/env.js";
import { analyzeRoute } from "./routes/analyze.route.js";
import { chatRoute } from "./routes/chat.route.js";
import { authRoute } from "./routes/auth.route.js";
import { authTokenRoute } from "./routes/auth-token.route.js";
import { userRoute } from "./routes/user.route.js";
import { scansRoute } from "./routes/scans.route.js";
import { ALPHA_EXTENSION_ID, cutQueryParams } from "./lib/auth.js";

const ALPHA_EXTENSION_ORIGIN = `chrome-extension://${ALPHA_EXTENSION_ID}`;

/**
 * The parts of a 5xx error that are safe to log. A failed query carries its
 * parameters (session tokens included) in the message, the stack, its own
 * fields and any error wrapping it, so copy only what's listed here.
 */
function toLoggableError(error: Error): Record<string, unknown> {
  const { code } = error as { code?: unknown };
  const message = cutQueryParams(error.message);
  // The stack opens with the message, so take the frames from after it.
  const stack = error.stack ?? "";
  const messageStart = stack.indexOf(error.message);
  const frames =
    messageStart === -1 ? cutQueryParams(stack) : stack.slice(messageStart + error.message.length).trimStart();

  return {
    // Pino's error serializer reads the error's class from here.
    constructor: error.constructor,
    message,
    ...(code !== undefined && { code }),
    stack: `${error.name}: ${message}${frames && `\n    ${frames}`}`,
    ...(error.cause instanceof Error && { cause: toLoggableError(error.cause) })
  };
}

/**
 * Instantiate Fastify Application Server
 */
const server = Fastify({
  logger: {
    level: env.NODE_ENV === "production" ? "info" : "debug"
  },
  bodyLimit: 20 * 1024 * 1024 // 20MB payload limit for high-res screenshots
});

// Register Sensible Fastify utilities
await server.register(sensible);

// Global error handler. Must be set before CORS and the routes are registered:
// each route, including the CORS plugin's preflight route, keeps whichever
// handler exists when it loads.
server.setErrorHandler((error: FastifyError, request, reply) => {
  const statusCode = error.statusCode || 500;

  if (statusCode >= 500) {
    // The real message stays in the log: it can hold database, query or LLM provider detail.
    request.log.error({ err: toLoggableError(error) }, cutQueryParams(error.message));
    reply.code(statusCode).send({
      error: "InternalServerError",
      message: "An unexpected error occurred"
    });
    return;
  }

  // The client's mistake, not ours: one line, no stack
  request.log.info({ statusCode, errorName: error.name }, error.message);
  reply.code(statusCode).send({ error: error.name, message: error.message });
});

// Configure CORS for the Alpha website and the Alpha Chrome extension only
await server.register(cors, {
  origin: (origin, cb) => {
    // Allow requests with no origin (like mobile apps, curl, service workers)
    if (!origin) {
      cb(null, true);
      return;
    }

    // Allow Alpha's exact Chrome extension origin only (not any chrome-extension://)
    if (origin === ALPHA_EXTENSION_ORIGIN) {
      cb(null, true);
      return;
    }

    // Allow the deployed Alpha website origin
    if (origin === env.WEB_ORIGIN) {
      cb(null, true);
      return;
    }

    // Allow localhost and local IP origins for development, never in production
    if (
      env.NODE_ENV !== "production" &&
      (origin.startsWith("http://localhost:") ||
        origin.startsWith("http://127.0.0.1:") ||
        origin.startsWith("https://localhost:") ||
        origin.startsWith("https://127.0.0.1:"))
    ) {
      cb(null, true);
      return;
    }

    // Reject with an error, not cb(null, false), which would still run the route
    cb(server.httpErrors.forbidden("Not allowed by CORS"), false);
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
  // Lets browser JS read Better Auth's bearer-token handoff header across the
  // website↔API subdomain boundary — without this it's invisible to fetch()
  // even though it's present in the raw network response (see AGENTS.md §2a).
  exposedHeaders: ["set-auth-token"]
});

// Rate limiting is opt-in per route (see chat.route.ts)
await server.register(rateLimit, { global: false });

// Health check endpoints
server.get("/health", async () => {
  return {
    status: "ok",
    service: "alpha-backend",
    environment: env.NODE_ENV,
    timestamp: new Date().toISOString()
  };
});

server.get("/api/v1/health", async () => {
  return {
    status: "ok",
    service: "alpha-backend",
    version: "1.0.0",
    timestamp: new Date().toISOString()
  };
});

// Better Auth's own basePath ("/api/auth") is mounted at the root, not under
// /api/v1 — its own built-in rate limiting covers these endpoints.
await server.register(authRoute);

// Register API v1 Route Handlers
await server.register(analyzeRoute, { prefix: "/api/v1" });
await server.register(chatRoute, { prefix: "/api/v1" });
await server.register(userRoute, { prefix: "/api/v1" });
await server.register(scansRoute, { prefix: "/api/v1" });
await server.register(authTokenRoute, { prefix: "/api/v1" });

/**
 * Start Fastify Server
 */
const start = async () => {
  try {
    const address = await server.listen({
      port: env.PORT,
      host: "0.0.0.0"
    });
    server.log.info(`🚀 Alpha AI Backend Server running on ${address}`);
    server.log.info(`📊 Environment: ${env.NODE_ENV} | Quota: ${env.FREE_DAILY_SCAN_LIMIT} scans per user per day`);
  } catch (err) {
    server.log.error(err);
    process.exit(1);
  }
};

// Graceful Shutdown Handlers
const shutdown = async (signal: string) => {
  server.log.info(`Received ${signal}. Gracefully shutting down...`);
  try {
    await server.close();
    server.log.info("Alpha Server closed cleanly.");
    process.exit(0);
  } catch (err) {
    server.log.error({ err }, "Error during server shutdown");
    process.exit(1);
  }
};

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

// Execute start
start();
