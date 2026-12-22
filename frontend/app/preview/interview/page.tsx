"use client";
import { useEffect, useRef, useState } from "react";
import InterviewRoom from "../../components/InterviewRoom";
const questions = [
  "Walk me through how you would debug a slow API endpoint.",
  "Thanks. Which metrics would you check first, and why?",
  "How would you know that your changes solved the underlying problem?",
];
const sections = [
  "Introduction",
  "A project you are proud of",
  "Debugging performance",
  "System design",
  "Wrap-up",
];
export default function InterviewPreviewPage() {
  const [index, setIndex] = useState(0);
  const [playback, setPlayback] = useState(0);
  const [turn, setTurn] = useState<
    "ready" | "speaking" | "listening" | "finished"
  >("ready");
  const [revealed, setRevealed] = useState(0);
  const [elapsed, setElapsed] = useState(760);
  const [camera, setCamera] = useState(false);
  const [error, setError] = useState("");
  const [confirm, setConfirm] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const question = questions[index % questions.length];
  useEffect(() => {
    if (turn !== "speaking") return;
    const words = question.split(/\s+/);
    let cancelled = false;
    let count = 0;
    const utterance = new SpeechSynthesisUtterance(question);
    utterance.rate = 0.95;
    utterance.onboundary = (event) => {
      if (cancelled) return;
      if (event.name === "word")
        setRevealed(
          question.slice(0, event.charIndex).trim().split(/\s+/).filter(Boolean)
            .length + 1,
        );
    };
    utterance.onend = () => {
      if (cancelled) return;
      setRevealed(words.length);
      setTurn("listening");
    };
    utterance.onerror = () => {
      if (cancelled) return;
      setRevealed(words.length);
      setTurn("listening");
    };
    // A fallback envelope also works in browsers without word-boundary events.
    const timer = setInterval(() => {
      count++;
      setRevealed((old) => Math.max(old, Math.min(count, words.length)));
    }, 400);
    const end = setTimeout(
      () => {
        setRevealed(words.length);
        setTurn("listening");
      },
      words.length * 500 + 1500,
    );
    window.speechSynthesis?.speak(utterance);
    return () => {
      cancelled = true;
      clearInterval(timer);
      clearTimeout(end);
      window.speechSynthesis?.cancel();
    };
  }, [turn, question, playback]);
  useEffect(() => {
    if (turn === "ready" || turn === "finished") return;
    const tick = setInterval(() => setElapsed((t) => t + 1), 1000);
    return () => clearInterval(tick);
  }, [turn]);
  useEffect(
    () => () => stream.current?.getTracks().forEach((track) => track.stop()),
    [],
  );
  async function start() {
    setError("");
    setRevealed(1);
    setPlayback((p) => p + 1);
    setTurn("speaking");
    try {
      const media = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: false,
      });
      stream.current?.getTracks().forEach((track) => track.stop());
      stream.current = media;
      if (video.current) video.current.srcObject = media;
      setCamera(true);
    } catch {
      setError("Camera unavailable. You can still explore this preview.");
    }
  }
  return (
    <>
      <InterviewRoom
        role="Backend Engineer"
        question={
          turn === "finished"
            ? "Thank you. Your interview preview is complete."
            : question
        }
        revealed={revealed}
        speaking={turn === "speaking"}
        questionNumber={index + 3}
        totalQuestions={8}
        sections={sections}
        currentSection="Debugging performance"
        elapsed={elapsed}
        connected={turn !== "finished"}
        running={turn !== "ready"}
        cameraOn={camera}
        videoRef={video}
        preview
        status="Ready when you are"
        error={error}
        onStart={start}
        onRepeat={() => {
          setRevealed(1);
          setPlayback((p) => p + 1);
          setTurn("speaking");
        }}
        onFinish={() => {
          setIndex((i) => i + 1);
          setRevealed(1);
          setTurn("speaking");
        }}
        onEnd={() => setConfirm(true)}
      />
      {confirm && (
        <div className="modal-backdrop">
          <div
            className="panel"
            role="dialog"
            aria-modal="true"
            aria-label="End interview"
          >
            <h2>End this preview?</h2>
            <p className="subtitle">
              No answers or recordings are saved in this preview.
            </p>
            <div className="actions">
              <button
                className="button secondary"
                onClick={() => setConfirm(false)}
              >
                Continue interview
              </button>
              <button
                className="button primary"
                onClick={() => {
                  setConfirm(false);
                  setTurn("finished");
                  stream.current?.getTracks().forEach((track) => track.stop());
                  setCamera(false);
                }}
              >
                End interview
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
