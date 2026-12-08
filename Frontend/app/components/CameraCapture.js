"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, X, RefreshCw, Check, Loader2, AlertCircle, SwitchCamera } from "lucide-react";

// Full-screen camera for photographing a bar card. Returns a JPEG File through onCapture.
export default function CameraCapture({ title, onCapture, onClose }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [status, setStatus] = useState("starting"); // starting | live | error | review
  const [error, setError] = useState("");
  const [facing, setFacing] = useState("environment");
  const [shot, setShot] = useState(null); // { blob, url }

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  const start = useCallback(
    async (mode) => {
      stop();
      setStatus("starting");
      setError("");
      if (!navigator.mediaDevices?.getUserMedia) {
        setError("This browser cannot open the camera here. Use the Upload option instead (the camera needs https or localhost).");
        setStatus("error");
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: mode }, width: { ideal: 1920 }, height: { ideal: 1080 } },
          audio: false,
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        setStatus("live");
      } catch (e) {
        const denied = e?.name === "NotAllowedError" || e?.name === "SecurityError";
        const none = e?.name === "NotFoundError" || e?.name === "OverconstrainedError";
        setError(
          denied
            ? "Camera permission was blocked. Allow the camera in your browser's address bar, then try again."
            : none
            ? "No camera was found on this device. Use the Upload option instead."
            : "The camera could not be started. Close other apps that use it and try again."
        );
        setStatus("error");
      }
    },
    [stop]
  );

  useEffect(() => {
    start(facing);
    return stop;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => () => shot?.url && URL.revokeObjectURL(shot.url), [shot]);

  const flip = () => {
    const next = facing === "environment" ? "user" : "environment";
    setFacing(next);
    start(next);
  };

  const snap = () => {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return;
    const c = document.createElement("canvas");
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    c.getContext("2d").drawImage(v, 0, 0);
    c.toBlob(
      (blob) => {
        if (!blob) return;
        stop();
        setShot({ blob, url: URL.createObjectURL(blob) });
        setStatus("review");
      },
      "image/jpeg",
      0.92
    );
  };

  const retake = () => {
    setShot(null);
    start(facing);
  };

  const use = () => {
    if (!shot) return;
    const file = new File([shot.blob], `card-${Date.now()}.jpg`, { type: "image/jpeg" });
    onCapture(file);
  };

  return (
    <div className="fixed inset-0 z-[100] flex flex-col bg-black" role="dialog" aria-modal="true" aria-label={title}>
      <div className="flex items-center justify-between px-4 py-3 text-white">
        <p className="text-sm font-semibold">{title}</p>
        <button onClick={onClose} aria-label="Close camera" className="rounded-full bg-white/10 p-2 hover:bg-white/20">
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="relative flex flex-1 items-center justify-center overflow-hidden">
        <video ref={videoRef} playsInline muted className={`h-full w-full object-contain ${status === "live" ? "" : "hidden"}`} />
        {status === "review" && shot && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={shot.url} alt="Captured card" className="h-full w-full object-contain" />
        )}

        {status === "live" && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-6">
            <div className="aspect-[1.586/1] w-full max-w-xl rounded-2xl border-2 border-dashed border-[#ddc476] shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]" />
          </div>
        )}

        {status === "starting" && (
          <div className="flex items-center gap-2 text-sm text-white/80">
            <Loader2 className="h-5 w-5 animate-spin" /> Starting the camera... allow access if your browser asks.
          </div>
        )}

        {status === "error" && (
          <div className="mx-6 flex max-w-md flex-col items-center gap-4 text-center text-white">
            <AlertCircle className="h-9 w-9 text-red-300" />
            <p className="text-sm text-white/90">{error}</p>
            <div className="flex gap-3">
              <button onClick={() => start(facing)} className="rounded-full bg-white px-5 py-2 text-sm font-bold text-black">Try again</button>
              <button onClick={onClose} className="rounded-full border border-white/30 px-5 py-2 text-sm text-white">Close</button>
            </div>
          </div>
        )}
      </div>

      <div className="px-4 pb-6 pt-3 text-center text-white">
        {status === "live" && (
          <>
            <p className="mb-3 text-xs text-white/70">Place the whole card inside the frame, in good light, so the text is sharp. No glare.</p>
            <div className="flex items-center justify-center gap-6">
              <button onClick={flip} aria-label="Switch camera" className="rounded-full bg-white/10 p-3 hover:bg-white/20">
                <SwitchCamera className="h-5 w-5" />
              </button>
              <button
                onClick={snap}
                aria-label="Take photo"
                className="flex h-16 w-16 items-center justify-center rounded-full border-4 border-white bg-[#c29b3a] text-black shadow-lg transition-transform hover:scale-105 active:scale-95"
              >
                <Camera className="h-7 w-7" />
              </button>
              <span className="w-11" />
            </div>
          </>
        )}
        {status === "review" && (
          <div className="flex items-center justify-center gap-3">
            <button onClick={retake} className="flex items-center gap-2 rounded-full border border-white/30 px-6 py-2.5 text-sm font-medium hover:bg-white/10">
              <RefreshCw className="h-4 w-4" /> Retake
            </button>
            <button onClick={use} className="flex items-center gap-2 rounded-full bg-[#c29b3a] px-6 py-2.5 text-sm font-bold text-black hover:bg-[#d0ae52]">
              <Check className="h-4 w-4" /> Use this photo
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
