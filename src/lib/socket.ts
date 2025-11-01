"use client";

import { io, type Socket } from "socket.io-client";
import type {
  ClientToServerEvents,
  ServerToClientEvents,
} from "@/types/socket-events";

let socketInstance:
  | Socket<ServerToClientEvents, ClientToServerEvents>
  | null = null;
let initializingPromise:
  | Promise<Socket<ServerToClientEvents, ClientToServerEvents>>
  | null = null;

async function ensureServerWarm() {
  try {
    await fetch("/api/socket");
  } catch (error) {
    console.error("Failed to reach socket bootstrap endpoint", error);
  }
}

export async function initSocket() {
  if (socketInstance) {
    return socketInstance;
  }

  if (initializingPromise) {
    return initializingPromise;
  }

  initializingPromise = (async () => {
    await ensureServerWarm();
    const socket = io({
      path: "/api/socket",
      transports: ["websocket", "polling"],
    });
    socketInstance = socket;
    return socket;
  })();

  try {
    const socket = await initializingPromise;
    return socket;
  } finally {
    initializingPromise = null;
  }
}

export function getSocket() {
  return socketInstance;
}

export function disconnectSocket() {
  socketInstance?.disconnect();
  socketInstance = null;
}
