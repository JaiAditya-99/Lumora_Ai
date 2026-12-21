"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, Upload, X } from "lucide-react";

const TASK_TITLES: Record<"object-recognition" | "ocr" | "currency" | "medicine", string> = {
  "object-recognition": "Object Detection",
  ocr: "Read Text (OCR)",
  currency: "Identify Currency",
  medicine: "Read Medicine Packaging",
};

export function VoiceCameraModal({
  task,
  onCapture,
  onCancel,
}: {
  task: "object-recognition" | "ocr" | "currency" | "medicine";
  onCapture: (file: File) => void;
  onCancel: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function startCamera() {
      if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
        setCameraError("Camera preview is not available in this browser. Please upload an image instead.");
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
          setCameraReady(true);
        }
      } catch (err) {
        const name = err instanceof Error ? err.name : "";
        setCameraError(
          name === "NotAllowedError"
            ? "Camera permission was denied. You can allow camera access in browser settings or upload an image below."
            : "Could not access the camera. Please upload or choose an image below.",
        );
      }
    }
    void startCamera();

    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, []);

  function captureFrame() {
    const video = videoRef.current;
    if (!video || !cameraReady) return;
    const width = video.videoWidth || 1280;
    const height = video.videoHeight || 720;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, width, height);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const file = new File([blob], `lumora-${task}.jpg`, { type: "image/jpeg" });
        onCapture(file);
      },
      "image/jpeg",
      0.9,
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="voice-camera-title"
      className="fixed inset-0 z-[90] flex items-center justify-center bg-navy-900/70 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-lg rounded-2xl border border-line bg-white p-6 shadow-soft">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="eyebrow mb-1">Camera Input</p>
            <h2 id="voice-camera-title" className="text-xl font-bold text-navy-900">
              {TASK_TITLES[task]}
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="grid h-11 w-11 place-items-center rounded-lg border border-line text-navy-900 hover:bg-slate-100"
            aria-label="Close camera"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        {task === "medicine" && (
          <p className="mt-3 rounded-lg bg-amber-100 p-3 text-sm font-semibold text-amber-800">
            Safety note: Lumora reads visible medicine packaging text only and never provides dosage or treatment advice.
          </p>
        )}

        <div className="mt-4 overflow-hidden rounded-xl border border-line bg-navy-900">
          {cameraError ? (
            <div className="p-6 text-center text-sm font-semibold text-white">{cameraError}</div>
          ) : (
            <video
              ref={videoRef}
              playsInline
              muted
              className="aspect-video w-full object-cover"
              aria-label="Live camera preview"
            />
          )}
        </div>

        <div className="mt-5 flex flex-wrap gap-3">
          {!cameraError && (
            <button
              type="button"
              onClick={captureFrame}
              disabled={!cameraReady}
              className="button-primary flex-1"
            >
              <Camera size={18} aria-hidden="true" />
              {cameraReady ? "Capture & analyze" : "Starting camera…"}
            </button>
          )}
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="button-secondary flex-1"
          >
            <Upload size={18} aria-hidden="true" />
            Upload image
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) onCapture(file);
            }}
          />
        </div>

        <button
          type="button"
          onClick={onCancel}
          className="mt-3 w-full rounded-lg border border-line px-4 py-2.5 text-sm font-bold text-muted hover:bg-slate-50"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
