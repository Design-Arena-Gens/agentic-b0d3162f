'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { initSocket, getSocket, disconnectSocket } from '@/lib/socket';
import type {
  CommunicationMode,
  Participant,
  TranslationMessage,
} from '@/types/realtime';
import {
  SessionGate,
  type SessionSubmission,
} from '@/components/session/SessionGate';
import { ParticipantsPanel } from '@/components/session/ParticipantsPanel';
import { TranslationFeed } from '@/components/feed/TranslationFeed';
import { SignInput } from '@/components/inputs/SignInput';
import { SpeechInput } from '@/components/inputs/SpeechInput';
import { TextInput } from '@/components/inputs/TextInput';

type SessionInfo = {
  sessionId: string;
  userName: string;
};

const STORAGE_KEY = 'tric-session';

const FALLBACK_LANGUAGES = ['en', 'es', 'fr'] as const;

export default function Home() {
  const [socketReady, setSocketReady] = useState(false);
  const [session, setSession] = useState<SessionInfo | null>(null);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [messages, setMessages] = useState<TranslationMessage[]>([]);
  const [selfId, setSelfId] = useState<string>();
  const [joinBusy, setJoinBusy] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(
    'Initializing realtime connection…'
  );

  const messageIds = useRef(new Set<string>());
  const rehydrateAttempted = useRef(false);
  const sessionRef = useRef<SessionInfo | null>(null);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const socket = await initSocket();
        if (cancelled) return;
        setSocketReady(true);
        setStatusMessage(null);
        setSelfId(socket.id);

        const handleConnect = () => {
          setSelfId(socket.id);
          setStatusMessage(null);
        };

        const handleDisconnect = () => {
          setStatusMessage('Realtime connection lost. Reconnecting…');
        };

        const handleReconnect = () => {
          setStatusMessage(null);
        };

        socket.on('connect', handleConnect);
        socket.on('disconnect', handleDisconnect);
        socket.io.on('reconnect', handleReconnect);

        socket.on('session-update', (payload) => {
          setParticipants(payload.participants);
        });

        socket.on('translation', (message) => {
          if (messageIds.current.has(message.id)) {
            return;
          }
          messageIds.current.add(message.id);
          setMessages((prev) => [...prev, message].slice(-250));
        });

        socket.on('session-closed', (payload) => {
          if (sessionRef.current?.sessionId === payload.sessionId) {
            setSession(null);
            setParticipants([]);
            setMessages([]);
            messageIds.current.clear();
            setStatusMessage('Session closed. Start a new one to continue.');
          }
        });

        return () => {
          socket.off('connect', handleConnect);
          socket.off('disconnect', handleDisconnect);
          socket.io.off('reconnect', handleReconnect);
          socket.off('session-update');
          socket.off('translation');
          socket.off('session-closed');
        };
      } catch (error) {
        console.error('Socket initialization failed', error);
        if (!cancelled) {
          setStatusMessage(
            'Realtime service unavailable. Reload to try again shortly.'
          );
        }
      }
    })();

    return () => {
      cancelled = true;
      disconnectSocket();
    };
  }, []);

  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  useEffect(() => {
    if (!session) {
      messageIds.current.clear();
    }
  }, [session]);

  useEffect(() => {
    if (session) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
  }, [session]);

  useEffect(() => {
    if (!socketReady || session || rehydrateAttempted.current) {
      return;
    }
    rehydrateAttempted.current = true;

    const cached = localStorage.getItem(STORAGE_KEY);
    if (!cached) return;

    try {
      const parsed = JSON.parse(cached) as SessionInfo;
      if (!parsed.sessionId || !parsed.userName) {
        return;
      }

      void handleSessionSubmit({
        userName: parsed.userName,
        sessionId: parsed.sessionId,
        mode: 'join',
      });
    } catch (error) {
      console.warn('Failed to restore previous session', error);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [socketReady, session]);

  const handleSessionSubmit = useCallback(
    async (submission: SessionSubmission) => {
      const socket = getSocket();
      if (!socket) {
        setJoinError('Realtime connection is still starting. Try again.');
        return;
      }

      const finalSessionId = (submission.sessionId || '')
        .replace(/[^A-Z0-9]/gi, '')
        .slice(0, 16)
        .toUpperCase();

      if (!finalSessionId) {
        setJoinError('Please provide a valid session code.');
        return;
      }

      setJoinBusy(true);
      setJoinError(null);

      await new Promise<void>((resolve) => {
        socket.emit(
          'join-session',
          {
            sessionId: finalSessionId,
            userName: submission.userName,
          },
          (response) => {
            if (response.ok) {
              setSession({
                sessionId: finalSessionId,
                userName: submission.userName,
              });
              setStatusMessage(
                submission.mode === 'create'
                  ? 'Session ready. Share your code!'
                  : 'Connected to session.'
              );
            } else {
              setJoinError(response.error || 'Unable to join the session.');
            }
            setJoinBusy(false);
            resolve();
          }
        );
      });
    },
    []
  );

  const handleLeaveSession = useCallback(() => {
    if (!session) return;
    const socket = getSocket();
    socket?.emit('leave-session', { sessionId: session.sessionId });
    setSession(null);
    setParticipants([]);
    setMessages([]);
    messageIds.current.clear();
    setStatusMessage('You left the session.');
  }, [session]);

  const performTranslation = useCallback(
    async (
      mode: CommunicationMode,
      payload: { text: string; confidence?: number }
    ) => {
      const socket = getSocket();
      if (!session || !socket) {
        setStatusMessage('Connect to a session before translating.');
        return;
      }

      const cleanText = payload.text.trim();
      if (!cleanText) {
        return;
      }

      const messageId = crypto.randomUUID();
      setStatusMessage('Processing translation…');

      try {
        const response = await fetch('/api/translate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: cleanText }),
        });

        if (!response.ok) {
          throw new Error(`Translation failed: ${response.status}`);
        }

        const result = (await response.json()) as {
          detectedLanguage: string;
          translations: Record<string, string>;
        };

        socket.emit(
          'translation',
          {
            id: messageId,
            mode,
            originalText: cleanText,
            detectedLanguage: result.detectedLanguage || 'auto',
            translations:
              Object.keys(result.translations).length > 0
                ? result.translations
                : Object.fromEntries(
                    FALLBACK_LANGUAGES.map((lang) => [lang, cleanText])
                  ),
            confidence: payload.confidence,
          },
          (ack) => {
            if (!ack.ok) {
              setStatusMessage(
                ack.error || 'Failed to broadcast translation.'
              );
              messageIds.current.delete(messageId);
            } else {
              setStatusMessage(null);
            }
          }
        );
      } catch (error) {
        console.error('Translation request failed', error);
        socket.emit(
          'translation',
          {
            id: messageId,
            mode,
            originalText: cleanText,
            detectedLanguage: 'auto',
            translations: Object.fromEntries(
              FALLBACK_LANGUAGES.map((lang) => [lang, cleanText])
            ),
            confidence: payload.confidence,
          },
          () => {
            setStatusMessage(
              'Translation service unavailable. Broadcasted original text.'
            );
          }
        );
      }
    },
    [session]
  );

  const inSession = session != null;

  const gridClasses = useMemo(
    () =>
      'grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(280px,1fr)]',
    []
  );

  return (
    <div className="min-h-screen bg-slate-950 from-slate-950 via-slate-950 to-slate-900 text-slate-100">
      <main className="mx-auto flex min-h-screen w-full max-w-7xl flex-col gap-6 px-5 pb-16 pt-10 sm:px-8">
        <header className="flex flex-col gap-3 rounded-3xl border border-white/10 bg-gradient-to-r from-slate-900/90 via-slate-900/50 to-slate-900/90 px-6 py-6 shadow-xl shadow-black/30 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
          <div>
            <h1 className="text-3xl font-semibold text-white">
              TriConnectAI
            </h1>
            <p className="text-sm text-slate-300">
              Real-time translation across sign, speech, and text — built for
              inclusive collaboration.
            </p>
          </div>
          <div className="flex items-center gap-3">
            {inSession ? (
              <>
                <div className="rounded-xl border border-emerald-400/30 bg-emerald-400/10 px-4 py-2 text-sm text-emerald-100">
                  Session {session.sessionId}
                </div>
                <button
                  type="button"
                  onClick={handleLeaveSession}
                  className="rounded-xl border border-white/10 px-4 py-2 text-sm text-slate-200 transition hover:border-white/40 hover:bg-white/10"
                >
                  Leave Session
                </button>
              </>
            ) : (
              <div className="rounded-xl border border-white/10 px-4 py-2 text-sm text-slate-200">
                Waiting for session…
              </div>
            )}
          </div>
        </header>

        {statusMessage ? (
          <div className="rounded-2xl border border-sky-400/20 bg-sky-500/10 px-5 py-3 text-sm text-sky-100">
            {statusMessage}
          </div>
        ) : null}

        <div className={gridClasses}>
          <section className="flex flex-col gap-6">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              <SignInput
                onTranscription={(data) =>
                  performTranslation('sign', {
                    text: data.text,
                    confidence: data.confidence,
                  })
                }
                disabled={!inSession}
                active={inSession}
              />
              <SpeechInput
                onTranscription={(data) => {
                  if (data.isFinal) {
                    performTranslation('speech', {
                      text: data.text,
                      confidence: data.confidence,
                    });
                  }
                }}
                disabled={!inSession}
              />
              <TextInput
                onSubmit={(text) =>
                  performTranslation('text', {
                    text,
                  })
                }
                disabled={!inSession}
              />
            </div>

            <TranslationFeed messages={messages} selfId={selfId} />
          </section>

          <ParticipantsPanel
            participants={participants}
            sessionId={session?.sessionId ?? '—'}
            selfId={selfId}
          />
        </div>
      </main>

      {!inSession ? (
        <SessionGate
          busy={joinBusy || !socketReady}
          error={joinError}
          onSubmit={handleSessionSubmit}
        />
      ) : null}
    </div>
  );
}
