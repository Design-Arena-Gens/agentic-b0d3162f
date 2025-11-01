export type CommunicationMode = "sign" | "speech" | "text";

export interface TranslationMessage {
  id: string;
  userId: string;
  userName: string;
  sessionId: string;
  mode: CommunicationMode;
  originalText: string;
  detectedLanguage: string;
  translations: Record<string, string>;
  createdAt: number;
  confidence?: number;
}

export interface Participant {
  id: string;
  name: string;
  joinedAt: number;
}

export interface SessionSummary {
  id: string;
  hostId?: string;
  createdAt: number;
}
