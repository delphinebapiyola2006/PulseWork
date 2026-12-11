import { io } from "socket.io-client";
import { API_URL } from "./api.js";

let socket;
export function connectWorkspaceSocket() {
  if (!localStorage.getItem("pulseworksLoggedIn")) return null;
  if (!socket) socket = io(API_URL, { withCredentials: true, transports: ["websocket", "polling"] });
  return socket;
}
export function disconnectWorkspaceSocket() {
  if (socket) { socket.disconnect(); socket = null; }
}
