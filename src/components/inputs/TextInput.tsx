'use client';

import { FormEvent, useState } from 'react';

interface TextInputProps {
  onSubmit: (text: string) => void;
  disabled?: boolean;
}

export function TextInput({ onSubmit, disabled = false }: TextInputProps) {
  const [value, setValue] = useState('');

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = value.trim();
    if (!text || disabled) return;
    onSubmit(text);
    setValue('');
  };

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-3xl border border-white/10 bg-white/5">
      <header className="flex items-center justify-between border-b border-white/10 px-6 py-4">
        <div>
          <p className="text-sm font-semibold text-white">Typed Text</p>
          <p className="text-xs text-slate-300">
            Compose quick updates or paste transcripts manually.
          </p>
        </div>
        <span className="rounded-full border border-white/10 px-3 py-1 text-xs text-slate-200">
          Live
        </span>
      </header>
      <form onSubmit={handleSubmit} className="flex flex-1 flex-col gap-4 px-6 py-5">
        <textarea
          className="min-h-[8rem] flex-1 rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-white outline-none transition focus:border-white/40 focus:bg-black/40 disabled:cursor-not-allowed disabled:opacity-60"
          placeholder="Type a message to translate…"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          disabled={disabled}
        />
        <button
          type="submit"
          className="self-end rounded-xl bg-gradient-to-r from-emerald-500/90 to-sky-500/90 px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-emerald-500/20 transition hover:from-emerald-500 hover:to-sky-500 disabled:cursor-not-allowed disabled:opacity-50"
          disabled={disabled || value.trim().length === 0}
        >
          Translate & Broadcast
        </button>
      </form>
    </div>
  );
}
