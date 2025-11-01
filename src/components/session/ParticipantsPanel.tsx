'use client';

import type { Participant } from '@/types/realtime';
import { useMemo } from 'react';

interface ParticipantsPanelProps {
  participants: Participant[];
  sessionId: string;
  selfId?: string;
}

export function ParticipantsPanel({
  participants,
  sessionId,
  selfId,
}: ParticipantsPanelProps) {
  const sorted = useMemo(
    () =>
      [...participants].sort((a, b) => a.joinedAt - b.joinedAt).slice(0, 32),
    [participants]
  );

  return (
    <aside className="flex h-full flex-col rounded-2xl border border-white/10 bg-white/5 p-5 text-slate-200 shadow-lg">
      <div className="mb-4">
        <p className="text-xs uppercase tracking-widest text-slate-400">
          Session
        </p>
        <p className="mt-1 font-mono text-sm tracking-[0.3em] text-white">
          {sessionId}
        </p>
      </div>

      <div className="mb-3 flex items-center justify-between text-sm text-slate-300">
        <span className="font-semibold text-slate-100">Participants</span>
        <span className="rounded-full border border-white/10 px-2 py-0.5 text-xs">
          {participants.length}
        </span>
      </div>

      <ul className="flex flex-1 flex-col gap-3 overflow-y-auto pr-2">
        {sorted.map((participant) => (
          <li
            key={participant.id}
            className="flex items-center justify-between rounded-xl border border-white/5 bg-white/5 px-3 py-2 text-sm shadow-inner"
          >
            <span className="flex items-center gap-2 text-white">
              <span className="inline-flex h-2 w-2 rounded-full bg-emerald-400" />
              {participant.name}
            </span>
            {participant.id === selfId ? (
              <span className="text-xs uppercase tracking-wide text-emerald-300">
                You
              </span>
            ) : null}
          </li>
        ))}
        {sorted.length === 0 ? (
          <li className="rounded-xl border border-dashed border-white/10 px-3 py-6 text-center text-sm text-slate-400">
            Waiting for collaborators to join…
          </li>
        ) : null}
      </ul>
    </aside>
  );
}
