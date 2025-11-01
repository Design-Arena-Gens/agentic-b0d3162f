'use client';

import {
  startTransition,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import type {
  GestureRecognizer,
  GestureRecognizerResult,
} from '@mediapipe/tasks-vision';
import {
  FilesetResolver,
  GestureRecognizer as GestureRecognizerFactory,
} from '@mediapipe/tasks-vision';

const WASM_URL =
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm';
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task';

const GESTURE_TO_PHRASE: Record<string, string> = {
  Thumb_Up: 'Yes',
  Thumb_Down: 'No',
  Open_Palm: 'Hello',
  Closed_Fist: 'Stop',
  Victory: 'Peace',
  Pointing_Up: 'Attention',
};

export interface SignTranscription {
  text: string;
  confidence?: number;
  rawGesture: string;
}

interface SignInputProps {
  onTranscription: (transcription: SignTranscription) => void;
  disabled?: boolean;
  active?: boolean;
}

export function SignInput({
  onTranscription,
  disabled = false,
  active = true,
}: SignInputProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentGesture, setCurrentGesture] = useState<{
    phrase: string;
    label: string;
    confidence: number;
    seenAt: number;
  } | null>(null);

  const recognizerRef = useRef<GestureRecognizer | null>(null);
  const animationRef = useRef<number | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const lastBroadcastRef = useRef<{ label: string; time: number }>({
    label: '',
    time: 0,
  });

  const stopMedia = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  }, []);

  const processGesture = useCallback(
    (result: GestureRecognizerResult | undefined, timestamp: number) => {
      if (!result || !result.gestures || result.gestures.length === 0) {
        setCurrentGesture(null);
        return;
      }

      const [topGesture] = result.gestures[0];
      const phrase = GESTURE_TO_PHRASE[topGesture.categoryName];

      if (!phrase) {
        setCurrentGesture(null);
        return;
      }

      setCurrentGesture({
        phrase,
        label: topGesture.categoryName,
        confidence: topGesture.score,
        seenAt: timestamp,
      });

      const { label, time } = lastBroadcastRef.current;
      const timeSinceLast = timestamp - time;
      const changedGesture = label !== topGesture.categoryName;
      const confidentEnough = topGesture.score >= 0.7;
      const stale = timeSinceLast > 2_500;

      if (confidentEnough && (changedGesture || stale)) {
        lastBroadcastRef.current = {
          label: topGesture.categoryName,
          time: timestamp,
        };
        onTranscription({
          text: phrase,
          confidence: topGesture.score,
          rawGesture: topGesture.categoryName,
        });
      }
    },
    [onTranscription]
  );

  useEffect(() => {
    if (!active || disabled) {
      stopMedia();
      recognizerRef.current?.close();
      recognizerRef.current = null;
      startTransition(() => setLoading(false));
      return;
    }

    let cancelled = false;

    async function setupRecognizer() {
      try {
        startTransition(() => {
          setLoading(true);
          setError(null);
        });

        const fileset = await FilesetResolver.forVisionTasks(WASM_URL);

        if (cancelled) return;

        const recognizerInstance =
          await GestureRecognizerFactory.createFromOptions(fileset, {
            baseOptions: {
              modelAssetPath: MODEL_URL,
            },
            runningMode: 'VIDEO',
            numHands: 2,
          });

        if (cancelled) {
          recognizerInstance.close();
          return;
        }

        recognizerRef.current = recognizerInstance;

        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            width: 640,
            height: 480,
            facingMode: 'user',
          },
        });

        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        streamRef.current = stream;

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }

        const loop = async () => {
          if (!recognizerRef.current || !videoRef.current) return;
          if (videoRef.current.readyState < 2) {
            animationRef.current = requestAnimationFrame(loop);
            return;
          }

          const timestamp = performance.now();
          const result = recognizerRef.current.recognizeForVideo(
            videoRef.current,
            timestamp
          );
          processGesture(result, timestamp);

          animationRef.current = requestAnimationFrame(loop);
        };

        animationRef.current = requestAnimationFrame(loop);
        startTransition(() => setLoading(false));
      } catch (err) {
        console.error('Sign recognizer failed to initialize', err);
        startTransition(() =>
          setError(
            err instanceof Error
              ? err.message
              : 'Unable to access the camera.'
          )
        );
        startTransition(() => setLoading(false));
        stopMedia();
      }
    }

    setupRecognizer();

    return () => {
      cancelled = true;
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
      recognizerRef.current?.close();
      recognizerRef.current = null;
      stopMedia();
    };
  }, [active, disabled, onTranscription, processGesture, stopMedia]);

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-3xl border border-white/10 bg-white/5">
      <header className="flex items-center justify-between border-b border-white/10 px-6 py-4">
        <div>
          <p className="text-sm font-semibold text-white">Sign Language</p>
          <p className="text-xs text-slate-300">
            Automatically maps gestures to quick phrases.
          </p>
        </div>
        <span className="rounded-full border border-white/10 px-3 py-1 text-xs text-slate-200">
          {loading ? 'Calibrating…' : error ? 'Camera error' : 'Live'}
        </span>
      </header>

      <div className="relative flex flex-1 flex-col">
        <video
          ref={videoRef}
          muted
          autoPlay
          playsInline
          className="h-72 w-full flex-1 object-cover"
        />
        {currentGesture ? (
          <div className="absolute bottom-4 left-1/2 w-[90%] -translate-x-1/2 rounded-2xl border border-purple-400/40 bg-purple-500/20 px-5 py-3 text-sm text-white backdrop-blur-sm">
            <p className="text-xs uppercase tracking-[0.4em] text-purple-200">
              {currentGesture.label}
            </p>
            <p className="mt-2 text-lg font-semibold">
              {currentGesture.phrase}
            </p>
            <p className="mt-1 text-xs text-purple-100/80">
              Confidence {(currentGesture.confidence * 100).toFixed(1)}%
            </p>
          </div>
        ) : null}
        {error ? (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-950/70 px-6 text-center text-sm text-rose-200 backdrop-blur-sm">
            {error}
          </div>
        ) : null}
      </div>
    </div>
  );
}
