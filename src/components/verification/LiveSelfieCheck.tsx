"use client";

import { Check, Loader2, RotateCcw, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { FaceLandmarker, FaceLandmarkerResult } from "@mediapipe/tasks-vision";

/**
 * Live selfie check for KYC: MediaPipe Face Landmarker runs in the browser and walks the user through
 * centring their face, blinking and turning their head, then takes the photo itself. It keeps a photo
 * or a screen held up to the camera from passing, and gives the reviewer a clear, front-facing selfie.
 * It runs on the user's device, so it is a helper for the admin's review, not proof on its own.
 */

// Served from our own domain: the Wasm runtime is copied in by scripts/copy-mediapipe.mjs.
const WASM_PATH = "/mediapipe";
const MODEL_PATH = "/models/face_landmarker.task";

/** Give up on an attempt after this long, so nobody is stuck on a step. */
const ATTEMPT_MS = 45_000;
/** The face must stay centred this long before the check starts, and before the photo is taken. */
const HOLD_MS = 600;

// Face mesh points used for the head turn: the nose tip and the two sides of the face.
const NOSE_TIP = 1;
const FACE_SIDE_A = 234;
const FACE_SIDE_B = 454;

type Step = "center" | "blink" | "turn" | "front";
const STEPS: { key: Step; label: string }[] = [
  { key: "center", label: "Centre your face" },
  { key: "blink", label: "Blink" },
  { key: "turn", label: "Turn your head" },
  { key: "front", label: "Look straight" },
];

const STEP_PROMPT: Record<Step, string> = {
  center: "Fit your face inside the oval",
  blink: "Now blink your eyes",
  turn: "Slowly turn your head a little to one side",
  front: "Look straight at the camera and hold still",
};

type Phase = "loading" | "running" | "timeout" | "error";

// One landmarker for the whole visit: reopening the camera doesn't load the model again.
let landmarkerPromise: Promise<FaceLandmarker> | null = null;

function loadLandmarker() {
  landmarkerPromise ??= (async () => {
    const { FaceLandmarker, FilesetResolver } = await import("@mediapipe/tasks-vision");
    const fileset = await FilesetResolver.forVisionTasks(WASM_PATH);
    const options = (delegate: "GPU" | "CPU") => ({
      baseOptions: { modelAssetPath: MODEL_PATH, delegate },
      runningMode: "VIDEO" as const,
      numFaces: 2, // so a second person in the frame can be noticed
      outputFaceBlendshapes: true,
    });
    try {
      return await FaceLandmarker.createFromOptions(fileset, options("GPU"));
    } catch {
      return await FaceLandmarker.createFromOptions(fileset, options("CPU"));
    }
  })().catch((error) => {
    landmarkerPromise = null; // let a later attempt try again
    throw error;
  });
  return landmarkerPromise;
}

/** What one video frame shows, in the terms the steps need. */
function readFrame(result: FaceLandmarkerResult) {
  const faces = result.faceLandmarks.length;
  if (faces !== 1) return { faces, face: null };
  const points = result.faceLandmarks[0];
  let minX = 1, maxX = 0, minY = 1, maxY = 0;
  for (const point of points) {
    minX = Math.min(minX, point.x);
    maxX = Math.max(maxX, point.x);
    minY = Math.min(minY, point.y);
    maxY = Math.max(maxY, point.y);
  }
  const width = maxX - minX;
  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;
  const sideA = points[FACE_SIDE_A].x;
  const sideB = points[FACE_SIDE_B].x;
  // 0.5 when facing the camera; nearer 0 or 1 as the head turns.
  const yaw = Math.abs(sideB - sideA) > 0.001 ? (points[NOSE_TIP].x - sideA) / (sideB - sideA) : 0.5;
  const shapes = result.faceBlendshapes[0]?.categories ?? [];
  const score = (name: string) => shapes.find((shape) => shape.categoryName === name)?.score ?? 0;
  const blink = Math.min(score("eyeBlinkLeft"), score("eyeBlinkRight"));
  const eyesOpen = Math.max(score("eyeBlinkLeft"), score("eyeBlinkRight")) < 0.35;

  let position: string | null = null;
  if (width < 0.22) position = "Move a little closer";
  else if (width > 0.7) position = "Move back a little";
  else if (Math.abs(centerX - 0.5) > 0.16 || Math.abs(centerY - 0.5) > 0.18) position = "Move your face to the middle";
  return { faces, face: { position, yaw, blink, eyesOpen } };
}

export default function LiveSelfieCheck({
  onCaptured,
  onCancel,
  onUnavailable,
}: {
  /** The photo, taken once every step passed. */
  onCaptured: (file: File) => void;
  onCancel: () => void;
  /** Camera or face model couldn't start: the caller offers the plain way instead. */
  onUnavailable: (message: string) => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [phase, setPhase] = useState<Phase>("loading");
  const [step, setStep] = useState<Step>("center");
  const [hint, setHint] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [errorText, setErrorText] = useState("");

  // Latest callbacks, so the camera effect doesn't restart when the parent re-renders.
  const callbacks = useRef({ onCaptured, onUnavailable });
  useEffect(() => {
    callbacks.current = { onCaptured, onUnavailable };
  });

  const capture = useCallback((video: HTMLVideoElement) => {
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext("2d")?.drawImage(video, 0, 0);
    canvas.toBlob(
      (blob) => {
        if (blob) callbacks.current.onCaptured(new File([blob], "live-selfie.jpg", { type: "image/jpeg" }));
      },
      "image/jpeg",
      0.92
    );
  }, []);

  useEffect(() => {
    let stopped = false;
    let stream: MediaStream | null = null;
    let frame = 0;
    let timeout = 0;

    async function start() {
      if (!navigator.mediaDevices?.getUserMedia) {
        callbacks.current.onUnavailable("This browser can't open the camera here.");
        return;
      }
      try {
        [stream] = await Promise.all([
          navigator.mediaDevices.getUserMedia({
            video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 960 } },
            audio: false,
          }),
          loadLandmarker(),
        ]);
      } catch (error) {
        if (stopped) return;
        const denied = error instanceof DOMException && (error.name === "NotAllowedError" || error.name === "SecurityError");
        const missing = error instanceof DOMException && error.name === "NotFoundError";
        callbacks.current.onUnavailable(
          denied
            ? "Camera access was blocked. Allow the camera in your browser settings, or use the option below."
            : missing
              ? "No camera was found on this device."
              : "The face check couldn't start on this device."
        );
        return;
      }
      if (stopped) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      const video = videoRef.current!;
      video.srcObject = stream;
      await video.play().catch(() => undefined);
      const landmarker = await loadLandmarker();
      if (stopped) return;

      setPhase("running");
      setStep("center");
      timeout = window.setTimeout(() => {
        stopped = true;
        cancelAnimationFrame(frame);
        setPhase("timeout");
      }, ATTEMPT_MS);

      let current: Step = "center";
      let heldSince = 0;
      let eyesWereOpen = false;
      let lastVideoTime = -1;
      const goTo = (next: Step) => {
        current = next;
        heldSince = 0;
        setStep(next);
      };

      const tick = () => {
        if (stopped) return;
        frame = requestAnimationFrame(tick);
        if (video.readyState < 2 || video.currentTime === lastVideoTime) return;
        lastVideoTime = video.currentTime;

        let result: FaceLandmarkerResult;
        try {
          result = landmarker.detectForVideo(video, performance.now());
        } catch {
          return; // a dropped frame; the next one will do
        }
        const { faces, face: seen } = readFrame(result);
        if (faces === 0 || !seen) {
          heldSince = 0;
          setHint(faces > 1 ? "Only you should be in the frame" : "We can't see a face");
          return;
        }

        // The turn step moves the face by design; elsewhere it must stay framed.
        if (seen.position && current !== "turn") {
          heldSince = 0;
          setHint(seen.position);
          return;
        }
        setHint(null);
        const now = performance.now();

        if (current === "center") {
          if (!heldSince) heldSince = now;
          if (now - heldSince > HOLD_MS) {
            eyesWereOpen = false;
            goTo("blink");
          }
        } else if (current === "blink") {
          if (seen.eyesOpen) eyesWereOpen = true;
          else if (eyesWereOpen && seen.blink > 0.5) goTo("turn");
        } else if (current === "turn") {
          if (seen.yaw < 0.3 || seen.yaw > 0.7) goTo("front");
        } else if (current === "front") {
          const facing = seen.yaw > 0.4 && seen.yaw < 0.6 && seen.eyesOpen;
          if (!facing) {
            heldSince = 0;
            return;
          }
          if (!heldSince) heldSince = now;
          if (now - heldSince > HOLD_MS) {
            stopped = true;
            cancelAnimationFrame(frame);
            window.clearTimeout(timeout);
            capture(video);
          }
        }
      };
      frame = requestAnimationFrame(tick);
    }

    // State is set by the async camera start above, not synchronously here.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPhase("loading");
    setHint(null);
    start().catch(() => {
      if (!stopped) {
        setErrorText("Something went wrong with the camera.");
        setPhase("error");
      }
    });

    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
      window.clearTimeout(timeout);
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, [attempt, capture]);

  const stepIndex = STEPS.findIndex((entry) => entry.key === step);

  return (
    <div className="relative flex min-h-[320px] w-full flex-col overflow-hidden rounded-lg bg-black">
      {/* Mirrored so it feels like a mirror; the photo itself is taken unmirrored. */}
      <video ref={videoRef} playsInline muted className="absolute inset-0 size-full -scale-x-100 object-cover" />

      <div
        className={`pointer-events-none absolute left-1/2 top-1/2 h-[72%] w-[48%] -translate-x-1/2 -translate-y-1/2 rounded-[50%] border-[3px] transition-colors ${
          phase === "running" && !hint ? "border-emerald-400" : "border-white/70"
        }`}
        aria-hidden="true"
      />

      <button
        type="button"
        onClick={onCancel}
        aria-label="Close camera"
        className="absolute right-2 top-2 z-20 flex size-8 items-center justify-center rounded-full bg-black/50 text-white hover:bg-black/70"
      >
        <X size={16} />
      </button>

      {phase === "running" && (
        <ol className="pointer-events-none absolute inset-x-0 top-2 z-10 flex justify-center gap-1.5 px-12" aria-label="Steps">
          {STEPS.map((entry, index) => (
            <li
              key={entry.key}
              className={`flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                index < stepIndex ? "bg-emerald-500 text-white" : index === stepIndex ? "bg-white text-black" : "bg-black/50 text-white/70"
              }`}
            >
              {index < stepIndex && <Check size={10} />}
              <span className={index === stepIndex ? "" : "hidden sm:inline"}>{entry.label}</span>
              {index !== stepIndex && <span className="sm:hidden">{index + 1}</span>}
            </li>
          ))}
        </ol>
      )}

      <div className="relative z-10 mt-auto bg-gradient-to-t from-black/85 to-transparent px-4 pb-4 pt-10 text-center text-white" aria-live="polite">
        {phase === "loading" && (
          <p className="flex items-center justify-center gap-2 text-sm">
            <Loader2 size={16} className="animate-spin" /> Starting the camera...
          </p>
        )}
        {phase === "running" && (
          <>
            <p className="text-sm font-semibold">{STEP_PROMPT[step]}</p>
            {hint && <p className="mt-1 text-xs text-[#ffd0d6]">{hint}</p>}
          </>
        )}
        {(phase === "timeout" || phase === "error") && (
          <>
            <p className="text-sm font-semibold">
              {phase === "timeout" ? "That took too long. Let's try again." : errorText}
            </p>
            <p className="mt-1 text-xs text-white/75">Use good light and keep your whole face in the oval.</p>
            <button
              type="button"
              onClick={() => setAttempt((count) => count + 1)}
              className="mx-auto mt-3 flex h-9 items-center gap-2 rounded-full bg-white px-4 text-xs font-semibold text-black hover:bg-white/90"
            >
              <RotateCcw size={14} /> Try again
            </button>
          </>
        )}
      </div>
    </div>
  );
}
