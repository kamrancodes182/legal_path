"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Play, Pause, Loader2, Mic } from "lucide-react";
import { fetchVoiceMessageUrl } from "@/lib/api";

const BARS = 26;

// deterministic pseudo-random bar heights so each message looks the same every time
function heights(seed) {
  let x = (seed * 9301 + 49297) % 233280;
  return Array.from({ length: BARS }, () => {
    x = (x * 9301 + 49297) % 233280;
    return 0.25 + (x / 233280) * 0.75;
  });
}

function fmt(s) {
  s = Math.max(0, Math.round(s || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

// Plays a voice message. The audio is fetched (with the login token) the first time it is played.
export default function VoiceBubble({ convId, messageId, seconds, isMe }) {
  const audioRef = useRef(null);
  const urlRef = useRef(null);
  const [loading, setLoading] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const bars = useMemo(() => heights(messageId), [messageId]);

  useEffect(
    () => () => {
      audioRef.current?.pause();
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    },
    []
  );

  const toggle = async () => {
    setError("");
    if (!audioRef.current) {
      setLoading(true);
      try {
        const url = await fetchVoiceMessageUrl(convId, messageId);
        urlRef.current = url;
        const a = new Audio(url);
        a.onended = () => {
          setPlaying(false);
          setProgress(0);
        };
        a.ontimeupdate = () => {
          const d = a.duration && isFinite(a.duration) ? a.duration : seconds || 1;
          setProgress(Math.min(1, a.currentTime / d));
        };
        audioRef.current = a;
      } catch (e) {
        setError("Could not load the voice message.");
        setLoading(false);
        return;
      }
      setLoading(false);
    }
    const a = audioRef.current;
    if (a.paused) {
      try {
        await a.play();
        setPlaying(true);
      } catch {
        setError("Your browser blocked playback.");
      }
    } else {
      a.pause();
      setPlaying(false);
    }
  };

  const active = isMe ? "bg-gold-300" : "bg-[#c29b3a]";
  const idle = isMe ? "bg-white/30" : "bg-gray-300";

  return (
    <div className="flex min-w-[210px] items-center gap-3">
      <button
        type="button"
        onClick={toggle}
        aria-label={playing ? "Pause voice message" : "Play voice message"}
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition hover:scale-105 ${isMe ? "bg-gold-400 text-ink-900" : "bg-[#1c1914] text-white"}`}
      >
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 translate-x-px" />}
      </button>
      <div className="min-w-0 flex-1">
        <div className="flex h-7 items-center gap-[2px]" aria-hidden="true">
          {bars.map((h, i) => (
            <span key={i} className={`w-[3px] shrink-0 rounded-full ${i / BARS <= progress ? active : idle}`} style={{ height: `${Math.round(h * 100)}%` }} />
          ))}
        </div>
        <div className={`mt-0.5 flex items-center gap-1 text-[10px] ${isMe ? "text-gold-200" : "text-gray-400"}`}>
          <Mic className="h-3 w-3" /> {fmt(seconds)}
          {error && <span className="ms-2 text-red-400">{error}</span>}
        </div>
      </div>
    </div>
  );
}
