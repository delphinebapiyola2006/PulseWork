import "dotenv/config";
import http from "node:http";
import express from "express";
import mongoose from "mongoose";
import { Server } from "socket.io";
import jwt from "jsonwebtoken";
import { randomUUID } from "node:crypto";
import User from "./models/User.js";
import logger from "./utils/logger.js";
import { configureApp } from "./app.js";
import { readCookie } from "./utils/cookies.js";

const app = express();
const server = http.createServer(app);
const allowedOrigins = (process.env.CLIENT_URLS || process.env.CLIENT_URL || "http://localhost:5173").split(",").map((item) => item.trim());
const corsOptions = { origin(origin, callback) { if (!origin || allowedOrigins.includes(origin) || allowedOrigins.includes("*")) return callback(null, true); callback(new Error("Origin not allowed by CORS")); }, credentials: true };
const io = new Server(server, { cors: corsOptions });
configureApp(app, io);

io.use(async (socket, next) => {
  try {
    const token = readCookie(socket.handshake.headers.cookie, "pulseworksToken") || socket.handshake.auth?.token;
    if (!token) return next(new Error("Authentication required"));
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(payload.sub).select("name email role");
    if (!user) return next(new Error("User not found"));
    socket.user = { id: user.id, name: user.name, role: user.role };
    next();
  } catch { next(new Error("Invalid socket session")); }
});

const chatHistory = [];
io.on("connection", (socket) => {
  socket.join("workspace");
  socket.emit("workspace:connected", { message: "Live workspace connected", user: socket.user.name });
  socket.emit("chat:history", chatHistory);
  logger.info("socket_connected", { userId: socket.user.id, name: socket.user.name });
  socket.on("chat:send", (payload, acknowledge) => {
    const message = String(payload?.message || "").trim().slice(0, 500);
    if (!message) return acknowledge?.({ ok: false, message: "Message cannot be empty" });
    const item = { id: randomUUID(), userId: socket.user.id, name: socket.user.name, role: socket.user.role, message, createdAt: new Date().toISOString() };
    chatHistory.push(item);
    if (chatHistory.length > 50) chatHistory.shift();
    io.to("workspace").emit("chat:message", item);
    logger.info("workspace_chat_message", { userId: socket.user.id, messageLength: message.length });
    acknowledge?.({ ok: true });
  });
  socket.on("disconnect", (reason) => logger.info("socket_disconnected", { userId: socket.user.id, reason }));
});

const port = Number(process.env.PORT || 3000);
const mongoUri = process.env.MONGODB_URI;
if (!process.env.JWT_SECRET) { console.error("JWT_SECRET is required. Copy .env.example to .env and configure it."); process.exit(1); }
if (!mongoUri) { console.error("MONGODB_URI is required."); process.exit(1); }
try {
  await mongoose.connect(mongoUri);
  logger.info("mongodb_connected");
  server.listen(port, () => logger.info(`PulseWorks AI API running on port ${port}`));
} catch (error) {
  logger.error("mongodb_connection_failed", { message: error.message });
  process.exit(1);
}
process.on("SIGTERM", async () => { await mongoose.disconnect(); server.close(() => process.exit(0)); });
