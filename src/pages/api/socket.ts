import type { NextApiRequest } from "next";
import type { NextApiResponse } from "next";
import { Server as IOServer } from "socket.io";
import type { Server as HTTPServer } from "http";
import type { Socket as NetSocket } from "net";
import { randomUUID } from "crypto";
import type {
  ClientToServerEvents,
  ServerToClientEvents,
} from "@/types/socket-events";
import type { Participant, TranslationMessage } from "@/types/realtime";

type ServerSideEvents = Record<string, never>;

interface SocketData {
  sessionId?: string;
  userName?: string;
}

type TypedServer = IOServer<
  ClientToServerEvents,
  ServerToClientEvents,
  ServerSideEvents,
  SocketData
>;

type NextApiResponseWithSocket = NextApiResponse & {
  socket: NetSocket & {
    server: HTTPServer & {
      io?: TypedServer;
    };
  };
};

interface Session {
  id: string;
  participants: Map<string, Participant>;
  createdAt: number;
  hostId?: string;
}

const globalAny = globalThis as unknown as {
  __triconnect_sessions?: Map<string, Session>;
};

const sessions =
  globalAny.__triconnect_sessions ??
  (globalAny.__triconnect_sessions = new Map<string, Session>());

function emitParticipantsUpdate(
  io: TypedServer,
  session: Session
) {
  io.to(session.id).emit("session-update", {
    sessionId: session.id,
    participants: Array.from(session.participants.values()),
  });
}

const handler = (req: NextApiRequest, res: NextApiResponseWithSocket) => {
  if (!res.socket.server.io) {
    const io = new IOServer<
      ClientToServerEvents,
      ServerToClientEvents,
      ServerSideEvents,
      SocketData
    >(
      res.socket.server,
      {
        path: "/api/socket",
        cors: {
          origin: "*",
        },
      }
    );

    res.socket.server.io = io;

    io.on("connection", (socket) => {
      socket.on("join-session", ({ sessionId, userName }, callback) => {
        try {
          const cleanName =
            userName?.trim().slice(0, 50) || `User-${socket.id.slice(-4)}`;

          if (!sessionId) {
            callback({ ok: false, error: "Session ID is required." });
            return;
          }

          let session = sessions.get(sessionId);
          if (!session) {
            session = {
              id: sessionId,
              participants: new Map<string, Participant>(),
              createdAt: Date.now(),
              hostId: socket.id,
            };
            sessions.set(sessionId, session);
          }

          const participant: Participant = {
            id: socket.id,
            name: cleanName,
            joinedAt: Date.now(),
          };

          socket.data.sessionId = sessionId;
          socket.data.userName = cleanName;

          session.participants.set(socket.id, participant);

          socket.join(sessionId);

          emitParticipantsUpdate(io, session);

          callback({ ok: true });
        } catch (error) {
          console.error("Join session failed", error);
          callback({
            ok: false,
            error:
              error instanceof Error
                ? error.message
                : "Failed to join the session.",
          });
        }
      });

      const leaveSession = () => {
        const sessionId = socket.data.sessionId;
        if (!sessionId) {
          return;
        }

        const session = sessions.get(sessionId);
        if (!session) {
          return;
        }

        session.participants.delete(socket.id);
        socket.leave(sessionId);

        if (session.participants.size === 0) {
          sessions.delete(sessionId);
          return;
        }

        if (session.hostId === socket.id) {
          const [nextHost] = session.participants.keys();
          session.hostId = nextHost;
        }

        emitParticipantsUpdate(io, session);
      };

      socket.on("leave-session", () => {
        leaveSession();
      });

      socket.on("disconnect", () => {
        leaveSession();
      });

      socket.on("translation", (payload, callback) => {
        try {
          const sessionId = socket.data.sessionId;
          if (!sessionId) {
            callback({ ok: false, error: "Join a session before sending." });
            return;
          }

          const session = sessions.get(sessionId);
          if (!session) {
            callback({ ok: false, error: "Session not available." });
            return;
          }

          const message: TranslationMessage = {
            id: payload.id || randomUUID(),
            userId: socket.id,
            userName: socket.data.userName ?? "Participant",
            sessionId,
            mode: payload.mode,
            originalText: payload.originalText,
            detectedLanguage: payload.detectedLanguage,
            translations: payload.translations,
            confidence: payload.confidence,
            createdAt: Date.now(),
          };

          io.to(sessionId).emit("translation", message);

          callback({ ok: true });
        } catch (error) {
          console.error("Broadcast translation error", error);
          callback({
            ok: false,
            error:
              error instanceof Error
                ? error.message
                : "Failed to broadcast message.",
          });
        }
      });
    });
  }

  res.end();
};

export const config = {
  api: {
    bodyParser: false,
  },
};

export default handler;
