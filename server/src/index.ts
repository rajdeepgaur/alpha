import Fastify, { FastifyError } from "fastify";
import cors from "@fastify/cors";
import sensible from "@fastify/sensible";
import cookie from "@fastify/cookie";
import rateLimit from "@fastify/rate-limit";
import { env } from "./config/env.js";
import { analyzeRoute } from "./routes/analyze.route.js";
import { chatRoute } from "./routes/chat.route.js";
import { authRoute } from "./routes/auth.route.js";
import { userRoute } from "./routes/user.route.js";

// Fixed extension ID derived from extension/.secrets/extension-key.pem (see AGENTS.md).
const ALPHA_EXTENSION_ORIGIN = "chrome-extension://akbfcmllndjdgjddphoemchomhpjmflh";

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

// Cookie support (parses/signs the httpOnly refresh-token cookie for the website)
await server.register(cookie);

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

    // Allow localhost and local IP origins for development
    if (
      origin.startsWith("http://localhost:") ||
      origin.startsWith("http://127.0.0.1:") ||
      origin.startsWith("https://localhost:") ||
      origin.startsWith("https://127.0.0.1:")
    ) {
      cb(null, true);
      return;
    }

    cb(new Error("Not allowed by CORS"), false);
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "x-session-token"]
});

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

// Register API v1 Route Handlers
await server.register(
  async (instance) => {
    // Rate-limit the auth endpoints specifically — generous but real per-IP limits.
    await instance.register(rateLimit, { max: 20, timeWindow: "1 minute" });
    await instance.register(authRoute);
  },
  { prefix: "/api/v1" }
);
await server.register(analyzeRoute, { prefix: "/api/v1" });
await server.register(chatRoute, { prefix: "/api/v1" });
await server.register(userRoute, { prefix: "/api/v1" });

// Global Error Handler
server.setErrorHandler((error: FastifyError, _request, reply) => {
  server.log.error(error);
  const statusCode = error.statusCode || 500;
  reply.code(statusCode).send({
    error: error.name || "InternalServerError",
    message: error.message || "An unexpected error occurred"
  });
});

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
    server.log.info(`📊 Environment: ${env.NODE_ENV} | Quota: 2 Free Scans / Day`);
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
