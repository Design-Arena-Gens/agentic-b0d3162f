'use client';

import { useState } from 'react';

type Mode = 'create' | 'join';

export interface SessionSubmission {
  userName: string;
  sessionId?: string;
  mode: Mode;
}

interface SessionGateProps {
  onSubmit: (payload: SessionSubmission) => Promise<void> | void;
  busy?: boolean;
  error?: string | null;
}

const randomSessionId = () =>
  crypto.randomUUID().replace(/-/g, '').slice(0, 8).toUpperCase();

export function SessionGate({ onSubmit, busy = false, error }: SessionGateProps) {
  const [currentMode, setCurrentMode] = useState<Mode>('create');
  const [userName, setUserName] = useState('');
  const [sessionId, setSessionId] = useState('');

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;

    const trimmedName = userName.trim();
    if (!trimmedName) {
      return;
    }

    const payload: SessionSubmission = {
      userName: trimmedName,
      mode: currentMode,
      sessionId:
        currentMode === 'create'
          ? sessionId.trim() || randomSessionId()
          : sessionId.trim().toUpperCase(),
    };

    await onSubmit(payload);
  };

  const handleGenerate = () => {
    if (currentMode === 'create') {
      setSessionId(randomSessionId());
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 px-4 backdrop-blur-sm">
      <div className="w-full max-w-xl rounded-2xl border border-white/10 bg-slate-900/80 p-8 shadow-2xl">
        <div className="mb-6 flex gap-3">
          <button
            type="button"
            className={`flex-1 rounded-xl border px-4 py-3 text-base font-semibold transition ${
              currentMode === 'create'
                ? 'border-emerald-400/70 bg-emerald-400/10 text-emerald-100'
                : 'border-white/10 text-slate-200 hover:border-white/30'
            }`}
            onClick={() => setCurrentMode('create')}
            disabled={busy}
          >
            Start Session
          </button>
          <button
            type="button"
            className={`flex-1 rounded-xl border px-4 py-3 text-base font-semibold transition ${
              currentMode === 'join'
                ? 'border-sky-400/70 bg-sky-400/10 text-sky-100'
                : 'border-white/10 text-slate-200 hover:border-white/30'
            }`}
            onClick={() => setCurrentMode('join')}
            disabled={busy}
          >
            Join Session
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <label className="block">
            <span className="text-sm font-medium text-slate-200">
              Display name
            </span>
            <input
              className="mt-2 w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-slate-100 outline-none transition focus:border-white/40 focus:bg-white/10"
              placeholder="How should others see you?"
              value={userName}
              onChange={(event) => setUserName(event.target.value)}
              maxLength={50}
              disabled={busy}
              autoFocus
            />
          </label>

          <label className="block">
            <span className="text-sm font-medium text-slate-200">
              Session code
            </span>
            <div className="mt-2 flex gap-2">
              <input
                className="flex-1 rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-lg tracking-widest text-slate-100 outline-none uppercase transition focus:border-white/40 focus:bg-white/10"
                placeholder={
                  currentMode === 'create'
                    ? 'Pick a memorable code'
                    : 'Enter the shared code'
                }
                value={sessionId}
                onChange={(event) =>
                  setSessionId(event.target.value.toUpperCase())
                }
                maxLength={16}
                disabled={busy}
              />
              {currentMode === 'create' && (
                <button
                  type="button"
                  className="rounded-xl border border-white/10 px-4 py-3 text-sm font-semibold text-slate-100 transition hover:border-white/30 hover:bg-white/10"
                  onClick={handleGenerate}
                  disabled={busy}
                >
                  Generate
                </button>
              )}
            </div>
          </label>

          <div className="space-y-3 rounded-xl border border-white/10 bg-white/5 p-4 text-sm text-slate-200">
            <p className="font-semibold text-white">
              TriConnectAI is best when shared.
            </p>
            <p>
              {currentMode === 'create'
                ? 'Share the session code with collaborators so they can join instantly.'
                : 'Paste the code you received to connect with your group.'}
            </p>
          </div>

          {error ? (
            <p className="rounded-lg border border-rose-400/50 bg-rose-500/10 px-3 py-2 text-sm text-rose-100">
              {error}
            </p>
          ) : null}

          <button
            type="submit"
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-sky-500 py-3 text-base font-semibold text-white shadow-lg shadow-emerald-500/20 transition hover:from-emerald-400 hover:to-sky-400 disabled:cursor-not-allowed disabled:opacity-50"
            disabled={busy}
          >
            {busy ? 'Connecting…' : 'Enter Workspace'}
          </button>
        </form>
      </div>
    </div>
  );
}
