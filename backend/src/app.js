import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import cookieParser from "cookie-parser";
import mongoose from "mongoose";
import logger from "./utils/logger.js";
import authRouter from "./routes/auth.js";
import tasksRouter from "./routes/tasks.js";
import usersRouter from "./routes/users.js";

export function configureApp(app, io) {
  const allowedOrigins = (process.env.CLIENT_URLS || process.env.CLIENT_URL || "http://localhost:5173").split(",").map((item) => item.trim());
  const corsOptions = { origin(origin, callback) { if (!origin || allowedOrigins.includes(origin) || allowedOrigins.includes("*")) return callback(null, true); callback(new Error("Origin not allowed by CORS")); }, credentials: true };
  app.set("io", io);
  app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
  app.use(cors(corsOptions));
  app.use((req, res, next) => {
    if (["POST", "PUT", "PATCH", "DELETE"].includes(req.method) && req.headers.origin && !allowedOrigins.includes(req.headers.origin)) {
      return res.status(403).json({ message: "Request origin is not allowed" });
    }
    next();
  });
  app.use(express.json({ limit: "1mb" }));
  app.use(cookieParser());
  app.use(morgan(process.env.NODE_ENV === "production" ? "combined" : "dev", { stream: { write: (message) => logger.info(message.trim()) } }));
  app.get("/api/health", (_req, res) => res.json({ application: "PulseWorks AI", status: "running", database: mongoose.connection.readyState === 1 ? "connected" : "disconnected", sockets: io.engine.clientsCount }));
  app.use("/api/auth", authRouter);
  app.use("/api/tasks", tasksRouter);
  app.use("/api/users", usersRouter);
  app.use((error, _req, res, _next) => {
    if (error instanceof Error && error.message.includes("Unsupported file type")) return res.status(400).json({ message: error.message });
    if (error?.code === "LIMIT_FILE_SIZE") return res.status(413).json({ message: "Each document must be 10 MB or smaller" });
    if (error?.code === "LIMIT_FILE_COUNT") return res.status(400).json({ message: "Upload up to 5 documents at a time" });
    logger.error("express_error", { message: error.message, stack: error.stack });
    res.status(500).json({ message: "Unexpected server error" });
  });
  return app;
}
