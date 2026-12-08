"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Mic, Send, Trash2, Loader2 } from "lucide-react";

const MAX_SECONDS = 300;
const BARS = 28;

function pickMime() {
  if (typeof MediaRecorder === "undefined") return "";
  for (const m of ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"]) {
    if (MediaRecorder.isTypeSupported?.(m)) return m;
  }
  return "";
}

function fmt(s) {
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

// Mic button that records a voice message. onSend(blob, seconds) is called when the user sends it.
export default function VoiceRecorder({ onSend, disabled, onStateChange }) {
  const [state, setState] = useState("idle"); // idle | recording | sending
  const [seconds, setSeconds] = useState(0);
  const [levels, setLevels] = useState(() => Array(BARS).fill(0.15));
  const [error, setError] = useState("");

  const recRef = useRef(null);
  const chunksRef = useRef([]);
  const streamRef = useRef(null);
  const timerRef = useRef(null);
  const rafRef = useRef(null);
  const ctxRef = useRef(null);
  const startRef = useRef(0);
  const cancelledRef = useRef(false);
  const peakRef = useRef(0);

  const cleanup = useCallback(() => {
    clearInterval(timerRef.current);
    cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    ctxRef.current?.close?.().catch(() => {});
    ctxRef.current = null;
  }, []);

  useEffect(() => () => cleanup(), [cleanup]);
  useEffect(() => {
    onStateChange?.(state);
  }, [state, onStateChange]);

  const start = async () => {
    setError("");
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError("Voice recording is not supported in this browser (it needs https or localhost).");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, sampleRate: 48000, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      streamRef.current = stream;
      const mime = pickMime();
      // 96 kbps Opus/AAC is clear for speech without making the file large
      const rec = new MediaRecorder(stream, { ...(mime ? { mimeType: mime } : {}), audioBitsPerSecond: 96000 });
      chunksRef.current = [];
      cancelledRef.current = false;
      peakRef.current = 0;
      rec.ondataavailable = (e) => e.data.size && chunksRef.current.push(e.data);
      rec.onstop = async () => {
        const took = Math.max(1, Math.round((Date.now() - startRef.current) / 1000));
        const blob = new Blob(chunksRef.current, { type: rec.mimeType || mime || "audio/webm" });
        cleanup();
        if (cancelledRef.current) {
          setState("idle");
          return;
        }
        if (took < 1 || blob.size < 1500) {
          setError("That was too short. Hold on a little longer and speak, then send.");
          setState("idle");
          return;
        }
        if (peakRef.current < 0.04) {
          setError("No sound was picked up. Check that your microphone is on and not muted, then record again.");
          setState("idle");
          return;
        }
        setState("sending");
        try {
          await onSend(blob, took);
        } catch (e) {
          setError(e?.message || "The voice message could not be sent.");
        } finally {
          setState("idle");
          setSeconds(0);
        }
      };
      rec.start(250);
      recRef.current = rec;
      startRef.current = Date.now();
      setSeconds(0);
      setState("recording");

      timerRef.current = setInterval(() => {
        const s = Math.round((Date.now() - startRef.current) / 1000);
        setSeconds(s);
        if (s >= MAX_SECONDS) stop(false);
      }, 250);

      // live level bars
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        const ctx = new AC();
        ctxRef.current = ctx;
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 128;
        ctx.createMediaStreamSource(stream).connect(analyser);
        const data = new Uint8Array(analyser.frequencyBinCount);
        const loop = () => {
          analyser.getByteFrequencyData(data);
          const avg = data.reduce((a, b) => a + b, 0) / data.length / 255;
          peakRef.current = Math.max(peakRef.current, avg);
          setLevels((prev) => [...prev.slice(1), Math.max(0.12, Math.min(1, avg * 2.6))]);
          rafRef.current = requestAnimationFrame(loop);
        };
        loop();
      } catch {
        peakRef.current = 1; // no level meter available: skip the silence check
      }
    } catch (e) {
      cleanup();
      setError(
        e?.name === "NotAllowedError"
          ? "Microphone permission is blocked. Allow it in the address bar and try again."
          : e?.name === "NotFoundError"
          ? "No microphone was found on this device."
          : "The microphone could not be started."
      );
    }
  };

  const stop = (cancel) => {
    cancelledRef.current = cancel;
    const rec = recRef.current;
    if (rec && rec.state !== "inactive") rec.stop();
    else cleanup();
    if (cancel) setState("idle");
  };

  if (state === "recording" || state === "sending") {
    return (
      <div className="flex flex-1 items-center gap-3 rounded-full border border-red-200 bg-red-50 px-3 py-1.5">
        <button
          type="button"
          onClick={() => stop(true)}
          disabled={state === "sending"}
          aria-label="Cancel recording"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-red-600 transition hover:bg-red-100"
        >
          <Trash2 className="h-4 w-4" />
        </button>
        <span className="flex items-center gap-2 text-sm font-semibold tabular-nums text-red-600">
          <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-red-500" />
          {fmt(seconds)}
        </span>
        <div className="flex h-8 flex-1 items-center gap-[3px] overflow-hidden" aria-hidden="true">
          {levels.map((l, i) => (
            <span key={i} className="w-[3px] shrink-0 rounded-full bg-red-400" style={{ height: `${Math.round(l * 100)}%`, transition: "height 80ms linear" }} />
          ))}
        </div>
        <button
          type="button"
          onClick={() => stop(false)}
          disabled={state === "sending"}
          aria-label="Send voice message"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#1c1914] text-white transition hover:bg-black disabled:opacity-60"
        >
          {state === "sending" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        </button>
      </div>
    );
  }

  return (
    <div className="relative flex shrink-0 items-center">
      <button
        type="button"
        onClick={start}
        disabled={disabled}
        aria-label="Record a voice message"
        title="Record a voice message"
        className="flex h-10 w-10 items-center justify-center rounded-full border border-[#c29b3a]/50 bg-[#c29b3a]/15 text-[#8a6a1f] transition hover:scale-105 hover:bg-[#c29b3a]/30 disabled:opacity-40"
      >
        <Mic className="h-4 w-4" />
      </button>
      {error && (
        <p role="alert" className="absolute bottom-12 end-0 z-20 w-64 rounded-xl bg-red-600 px-3 py-2 text-xs text-white shadow-lg">
          {error}
        </p>
      )}
    </div>
  );
}
