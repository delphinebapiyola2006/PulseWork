
import { io } from "socket.io-client";
import { API_URL } from "./api.js";

let socket;

export function connectWorkspaceSocket() {
  if (!localStorage.getItem("pulseworksLoggedIn")) {
    return null;
  }

  if (!socket) {
    socket = io(API_URL, {
      withCredentials: true,
      transports: ["polling", "websocket"],
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      timeout: 20000
    });

    socket.on("connect", () => {
      console.log("PulseWorks socket connected:", socket.id);
    });

    socket.on("connect_error", (error) => {
      console.error("PulseWorks socket connection error:", error.message);
    });

    socket.on("disconnect", (reason) => {
      console.warn("PulseWorks socket disconnected:", reason);
    });
  }

  return socket;
}

export function disconnectWorkspaceSocket() {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}
