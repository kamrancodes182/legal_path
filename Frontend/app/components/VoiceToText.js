"use client";

import { useEffect, useRef, useState } from "react";
import { Mic, Square } from "lucide-react";

const LANGS = [
  { code: "en-US", label: "EN" },
  { code: "ur-PK", label: "اردو" },
];

// Speak your question: the words are typed into the box as you talk (browser speech recognition).
export default function VoiceToText({ value, onChange, disabled, className = "absolute right-12 flex items-center gap-1.5" }) {
  const [listening, setListening] = useState(false);
  const [langIdx, setLangIdx] = useState(0);
  const [error, setError] = useState("");
  const recRef = useRef(null);
  const baseRef = useRef("");

  const Supported = typeof window !== "undefined" && (window.SpeechRecognition || window.webkitSpeechRecognition);

  useEffect(() => () => recRef.current?.abort?.(), []);

  const start = () => {
    setError("");
    if (!Supported) {
      setError("Voice input works in Chrome and Edge. Please type your question in this browser.");
      return;
    }
    const rec = new Supported();
    rec.lang = LANGS[langIdx].code;
    rec.interimResults = true;
    rec.continuous = true;
    baseRef.current = value ? value.replace(/\s+$/, "") + " " : "";
    rec.onresult = (e) => {
      let text = "";
      for (let i = 0; i < e.results.length; i++) text += e.results[i][0].transcript;
      onChange(baseRef.current + text);
    };
    rec.onerror = (e) => {
      setListening(false);
      if (e.error === "not-allowed" || e.error === "service-not-allowed") setError("Microphone permission is blocked. Allow it in the address bar and try again.");
      else if (e.error === "no-speech") setError("I did not hear anything. Try again, closer to the microphone.");
      else if (e.error === "network") setError("Voice input needs an internet connection.");
      else if (e.error !== "aborted") setError("Voice input stopped. Please try again.");
    };
    rec.onend = () => setListening(false);
    try {
      rec.start();
      recRef.current = rec;
      setListening(true);
    } catch {
      setError("Voice input could not start. Please try again.");
    }
  };

  const stop = () => {
    recRef.current?.stop?.();
    setListening(false);
  };

  return (
    <div className={className}>
      {!listening && (
        <button
          type="button"
          onClick={() => setLangIdx((i) => (i + 1) % LANGS.length)}
          title="Speaking language"
          aria-label="Change speaking language"
          className="rounded-md border border-gray-200 bg-white px-1.5 py-0.5 text-[10px] font-bold text-gray-500 transition hover:border-[#c29b3a] hover:text-[#8a6a1f]"
        >
          {LANGS[langIdx].label}
        </button>
      )}
      <button
        type="button"
        onClick={listening ? stop : start}
        disabled={disabled}
        aria-label={listening ? "Stop voice input" : "Ask by voice"}
        title={listening ? "Stop" : "Ask by voice"}
        className={`relative flex h-9 w-9 items-center justify-center rounded-lg transition ${
          listening ? "bg-red-500 text-white" : "bg-[#c29b3a]/20 text-[#8a6a1f] hover:bg-[#c29b3a]/35"
        } disabled:opacity-40`}
      >
        {listening && <span className="absolute inset-0 animate-ping rounded-lg bg-red-400/50" />}
        {listening ? <Square className="relative h-3.5 w-3.5" /> : <Mic className="relative h-4 w-4" />}
      </button>
      {error && (
        <p role="alert" className="absolute bottom-12 end-0 z-20 w-64 rounded-xl bg-red-600 px-3 py-2 text-xs text-white shadow-lg">
          {error}
        </p>
      )}
    </div>
  );
}
