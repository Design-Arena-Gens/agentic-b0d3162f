'use client';

import {
  startTransition,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';

interface SpeechInputProps {
  onTranscription: (payload: {
    text: string;
    confidence?: number;
    isFinal: boolean;
  }) => void;
  disabled?: boolean;
}

interface RecognitionAlternative {
  transcript: string;
  confidence: number;
}

interface RecognitionResult {
  length: number;
  isFinal: boolean;
  [index: number]: RecognitionAlternative | undefined;
}

interface RecognitionEvent {
  resultIndex: number;
  results: ArrayLike<RecognitionResult>;
}

interface RecognitionErrorEvent {
  error: string;
}

interface RecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((event: RecognitionEvent) => void) | null;
  onerror: ((event: RecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
}

type RecognitionConstructor = new () => RecognitionInstance;

declare global {
  interface Window {
    SpeechRecognition?: RecognitionConstructor;
    webkitSpeechRecognition?: RecognitionConstructor;
  }
}

export function SpeechInput({
  onTranscription,
  disabled = false,
}: SpeechInputProps) {
  const recognitionRef = useRef<RecognitionInstance | null>(null);
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const ctor =
      typeof window === 'undefined'
        ? undefined
        : window.SpeechRecognition ?? window.webkitSpeechRecognition;

    if (!ctor) {
      startTransition(() => setSupported(false));
      return;
    }

    const recognition = new ctor();
    recognition.lang = 'en-US';
    recognition.continuous = true;
    recognition.interimResults = true;

    recognition.onresult = (event) => {
      const results = Array.from(event.results).slice(event.resultIndex);
      let combined = '';

      results.forEach((result) => {
        const alternative = result[0];
        if (!alternative) {
          return;
        }
        combined += alternative.transcript;
        const trimmed = combined.trim();

        if (result.isFinal) {
          onTranscription({
            text: trimmed,
            confidence: alternative.confidence,
            isFinal: true,
          });
          startTransition(() => setInterimText(''));
          combined = '';
        } else {
          startTransition(() => setInterimText(trimmed));
          onTranscription({
            text: trimmed,
            confidence: alternative.confidence,
            isFinal: false,
          });
        }
      });
    };

    recognition.onerror = (event) => {
      startTransition(() => setError(event.error));
      startTransition(() => setListening(false));
    };

    recognition.onend = () => {
      startTransition(() => setListening(false));
    };

    recognitionRef.current = recognition;
    startTransition(() => setSupported(true));

    return () => {
      recognition.onresult = null;
      recognition.onerror = null;
      recognition.onend = null;
      try {
        recognition.stop();
      } catch {
        // no-op
      }
      recognitionRef.current = null;
    };
  }, [onTranscription]);

  const start = useCallback(() => {
    if (!recognitionRef.current || listening || disabled) {
      return;
    }
    try {
      recognitionRef.current.start();
      startTransition(() => {
        setError(null);
        setListening(true);
      });
    } catch (err) {
      console.error('Speech recognition start failed', err);
      startTransition(() =>
        setError('Unable to access microphone for speech recognition.')
      );
    }
  }, [disabled, listening]);

  const stop = useCallback(() => {
    if (!recognitionRef.current) {
      return;
    }
    recognitionRef.current.stop();
    startTransition(() => setListening(false));
  }, []);

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-3xl border border-white/10 bg-white/5">
      <header className="flex items-center justify-between border-b border-white/10 px-6 py-4">
        <div>
          <p className="text-sm font-semibold text-white">Speech</p>
          <p className="text-xs text-slate-300">
            Streamed speech-to-text via the Web Speech API.
          </p>
        </div>
        <span className="rounded-full border border-white/10 px-3 py-1 text-xs text-slate-200">
          {supported ? (listening ? 'Listening' : 'Idle') : 'Unsupported'}
        </span>
      </header>

      <div className="flex flex-1 flex-col gap-4 px-6 py-5">
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            className={`rounded-xl px-4 py-2 text-sm font-semibold text-white transition ${
              listening
                ? 'bg-rose-500/80 hover:bg-rose-500'
                : 'bg-sky-500/80 hover:bg-sky-500'
            } disabled:cursor-not-allowed disabled:opacity-50`}
            onClick={listening ? stop : start}
            disabled={!supported || disabled}
          >
            {listening ? 'Stop Listening' : 'Start Listening'}
          </button>
          <button
            type="button"
            className="rounded-xl border border-white/10 px-4 py-2 text-sm text-slate-200 transition hover:border-white/30 hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-50"
            onClick={() => startTransition(() => setInterimText(''))}
            disabled={!interimText}
          >
            Clear
          </button>
        </div>

        <div className="flex-1 rounded-2xl border border-dashed border-white/10 bg-black/20 p-4 text-sm text-slate-200">
          {supported ? (
            <>
              <p className="text-xs uppercase tracking-[0.35em] text-slate-400">
                Live transcription
              </p>
              <p className="mt-3 min-h-[6rem] whitespace-pre-wrap text-base text-white">
                {interimText || 'Tap “Start Listening” to capture speech.'}
              </p>
            </>
          ) : (
            <p>
              Speech recognition is not supported in this browser. Try using the
              latest version of Chrome or Edge.
            </p>
          )}
        </div>

        {error ? (
          <p className="rounded-xl border border-rose-400/50 bg-rose-500/10 px-3 py-2 text-xs text-rose-100">
            {error}
          </p>
        ) : null}
      </div>
    </div>
  );
}
