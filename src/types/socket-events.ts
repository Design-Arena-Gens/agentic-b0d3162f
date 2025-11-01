import type { Participant, TranslationMessage } from "@/types/realtime";

export interface ServerToClientEvents {
  "session-update": (payload: {
    sessionId: string;
    participants: Participant[];
  }) => void;
  translation: (payload: TranslationMessage) => void;
  "session-closed": (payload: { sessionId: string; reason: string }) => void;
}

export interface ClientToServerEvents {
  "join-session": (
    payload: { sessionId: string; userName: string },
    callback: (response: { ok: true } | { ok: false; error: string }) => void
  ) => void;
  "leave-session": (payload?: { sessionId?: string }) => void;
  translation: (
    payload: {
      id: string;
      mode: TranslationMessage["mode"];
      originalText: string;
      detectedLanguage: string;
      translations: TranslationMessage["translations"];
      confidence?: number;
    },
    callback: (response: { ok: true } | { ok: false; error: string }) => void
  ) => void;
}
