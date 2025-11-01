'use client';

import type { TranslationMessage } from '@/types/realtime';
import { format } from 'date-fns';
import { useMemo } from 'react';

const MODE_LABEL: Record<TranslationMessage['mode'], string> = {
  sign: 'Sign',
  speech: 'Speech',
  text: 'Text',
};

const MODE_COLOR: Record<TranslationMessage['mode'], string> = {
  sign: 'from-purple-500/40 to-indigo-500/40',
  speech: 'from-sky-500/40 to-teal-500/40',
  text: 'from-emerald-500/40 to-lime-500/40',
};

interface TranslationFeedProps {
  messages: TranslationMessage[];
  selfId?: string;
}

export function TranslationFeed({ messages, selfId }: TranslationFeedProps) {
  const sorted = useMemo(
    () => [...messages].sort((a, b) => a.createdAt - b.createdAt).slice(-200),
    [messages]
  );

  return (
    <section className="flex h-full min-h-[18rem] flex-col overflow-hidden rounded-3xl border border-white/10 bg-white/5">
      <header className="flex items-center justify-between border-b border-white/5 px-6 py-4">
        <div>
          <h2 className="text-lg font-semibold text-white">
            Live Translation Stream
          </h2>
          <p className="text-xs text-slate-300">
            Every modality arrives here in real time.
          </p>
        </div>
        <span className="rounded-full border border-white/10 px-3 py-1 text-xs text-slate-200">
          {sorted.length} entries
        </span>
      </header>

      <ul className="flex flex-1 flex-col gap-4 overflow-y-auto px-6 py-5">
        {sorted.map((message) => (
          <li
            key={message.id}
            className="rounded-2xl border border-white/5 bg-gradient-to-r from-white/5 to-white/0 p-5 text-sm text-slate-200 shadow-lg shadow-black/20"
          >
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span
                  className={`inline-flex items-center gap-2 rounded-full bg-gradient-to-r ${MODE_COLOR[message.mode]} px-3 py-1 text-xs font-semibold text-white`}
                >
                  {MODE_LABEL[message.mode]}
                </span>
                <span className="text-sm text-slate-200">
                  {message.userName}
                  {message.userId === selfId ? (
                    <span className="ml-2 rounded-full border border-emerald-300/40 bg-emerald-400/10 px-2 py-0.5 text-xs text-emerald-100">
                      You
                    </span>
                  ) : null}
                </span>
              </div>
              <time className="font-mono text-xs uppercase tracking-widest text-slate-400">
                {format(message.createdAt, 'HH:mm:ss')}
              </time>
            </div>

            <div className="space-y-3">
              <div className="rounded-xl border border-white/10 bg-white/5 px-4 py-3">
                <p className="text-xs uppercase tracking-[0.35em] text-slate-400">
                  Original ({message.detectedLanguage.toUpperCase()})
                </p>
                <p className="mt-2 text-base text-white">
                  {message.originalText}
                </p>
              </div>

              <div className="grid gap-3 md:grid-cols-3">
                {Object.entries(message.translations).map(([lang, text]) => (
                  <div
                    key={`${message.id}-${lang}`}
                    className="rounded-xl border border-white/10 bg-black/20 px-4 py-3"
                  >
                    <p className="text-xs font-semibold uppercase tracking-[0.35em] text-slate-400">
                      {lang.toUpperCase()}
                    </p>
                    <p className="mt-2 text-sm text-slate-100">{text}</p>
                  </div>
                ))}
              </div>

              {message.confidence != null ? (
                <div className="text-xs text-slate-400">
                  Confidence: {(message.confidence * 100).toFixed(1)}%
                </div>
              ) : null}
            </div>
          </li>
        ))}

        {sorted.length === 0 ? (
          <li className="flex h-full min-h-[12rem] items-center justify-center rounded-2xl border border-dashed border-white/10 text-sm text-slate-400">
            Waiting for your first translation…
          </li>
        ) : null}
      </ul>
    </section>
  );
}
