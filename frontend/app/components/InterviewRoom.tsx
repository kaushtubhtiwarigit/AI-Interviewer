"use client";
import { useReducedMotion } from "framer-motion";
import { useEffect, useRef, type RefObject, type CSSProperties } from "react";
import { Captions, Check, Clock3, RotateCcw, ArrowUpRight } from "lucide-react";
import Orb from "./Orb";
import Link from "next/link";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/space-grotesk/500.css";
import "@fontsource/space-grotesk/600.css";
import "./InterviewRoom.css";

type Props = {
  role: string;
  question: string;
  revealed: number;
  speaking: boolean;
  questionNumber: number;
  totalQuestions?: number;
  canAnswer?: boolean;
  sections: string[];
  currentSection: string;
  elapsed: number;
  remaining?: number | null;
  topicProgress?: number;
  ready?: boolean;
  connected: boolean;
  running: boolean;
  cameraOn: boolean;
  videoRef: RefObject<HTMLVideoElement | null>;
  status?: string;
  error?: string;
  notice?: string;
  onStart: () => void;
  onRepeat: () => void;
  onFinish: () => void;
  onEnd: () => void;
  ending?: boolean;
  preview?: boolean;
};
export default function InterviewRoom({
  role,
  question,
  revealed,
  speaking,
  questionNumber,
  totalQuestions,
  canAnswer,
  sections,
  currentSection,
  elapsed,
  remaining,
  topicProgress,
  ready = true,
  connected,
  running,
  cameraOn,
  videoRef,
  status,
  error,
  notice,
  onStart,
  onRepeat,
  onFinish,
  onEnd,
  ending,
  preview,
}: Props) {
  const reduced = useReducedMotion();
  const words = question.trim().split(/\s+/);
  const caption = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const container = caption.current;
    if (!container) return;
    if (!speaking || revealed <= 1) {
      container.scrollTop = 0;
      return;
    }
    const current = container.querySelector<HTMLElement>(".current");
    if (current) {
      const bounds = container.getBoundingClientRect();
      const word = current.getBoundingClientRect();
      if (word.bottom > bounds.bottom || word.top < bounds.top)
        container.scrollTop += word.top - bounds.top - container.clientHeight / 2;
    }
  }, [question, revealed, speaking]);
  const activeSection = Math.max(0, sections.indexOf(currentSection));
  const progress =
    topicProgress === undefined
      ? words.length
        ? Math.min(1, revealed / words.length)
        : 0
      : Math.max(0, Math.min(1, topicProgress));
  const shownTime = remaining ?? elapsed;
  return (
    <main className={`ew-room ${speaking ? "ew-speaking" : "ew-listening"}`}>
      <header className="ew-topbar ew-enter">
        <div className="ew-identity">
          <Link className="ew-logo" href="/" aria-label="Elevate Walk home">
            <span className="ew-logo-mark" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            <span>Elevate Walk</span>
          </Link>
          <span className="ew-divider" />
          <div className="ew-role">
            <strong>{role || "Backend Engineer"}</strong>
            <span>First-round AI interview</span>
          </div>
        </div>
        <div
          className="ew-question-progress"
          aria-label={questionNumber ? `Question ${questionNumber}${totalQuestions ? ` of ${totalQuestions}` : ""}` : "Introduction"}
        >
          <span>
            {questionNumber ? <>Question <b>{questionNumber}</b></> : "Introduction"}
            {totalQuestions && <> of {totalQuestions}</>}
          </span>
          {totalQuestions ? <div className="ew-segments">
            {Array.from({ length: totalQuestions }, (_, i) => (
              <span
                key={i}
                className={
                  i < questionNumber - 1
                    ? "done"
                    : i === questionNumber - 1
                      ? "active"
                      : ""
                }
              >
                <i
                  style={{
                    width: `${i < questionNumber - 1 ? 100 : i === questionNumber - 1 ? progress * 100 : 0}%`,
                  }}
                />
              </span>
            ))}
          </div> : <div className="ew-segments" role="progressbar" aria-label="Interview time elapsed" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(100 * elapsed / Math.max(1, elapsed + (remaining ?? 0)))}>
            <span><i style={{width: `${Math.min(100, 100 * elapsed / Math.max(1, elapsed + (remaining ?? 0)))}%`}} /></span>
          </div>}
        </div>
        <div className="ew-session">
          <span className="ew-live">
            <i className={connected ? "ew-pulse" : ""} />
            {preview ? "Preview" : connected ? "Live" : "Connecting"}
          </span>
          <span
            className={`ew-time ${remaining !== undefined && remaining !== null && remaining <= 120 ? "is-urgent" : ""}`}
          >
            <Clock3 size={13} />
            {Math.floor(shownTime / 60)
              .toString()
              .padStart(2, "0")}
            :
            {Math.floor(shownTime % 60)
              .toString()
              .padStart(2, "0")}
          </span>
        </div>
      </header>
      {(error || notice) && (
        <div className="ew-message" role={error ? "alert" : "status"}>
          {error || notice}
          {error && running && (
            <button onClick={onStart}>
              Retry connection <ArrowUpRight size={14} />
            </button>
          )}
        </div>
      )}
      <div className="ew-main">
        <section className="ew-stage ew-enter" aria-label="AI interviewer">
          <div className="ew-status">
            <strong>AI interviewer</strong>
            <span className={speaking ? "is-speaking" : ""}>
              {speaking ? (
                <span className="ew-voice-bars" aria-hidden="true">
                  {[0, 1, 2, 3, 4].map((i) => (
                    <i key={i} style={{ "--bar": i } as CSSProperties} />
                  ))}
                </span>
              ) : (
                <i className="ew-status-dot" />
              )}
              {speaking
                ? "Speaking"
                : status && !["Listening", "Ready to connect"].includes(status)
                  ? status
                  : connected
                    ? "Listening to you"
                    : status || "Ready when you are"}
            </span>
          </div>
          <div className="ew-orb-space">
            <div className="ew-orb-wrap">
              <Orb
                colors={["#CDF564", "#7BD389", "#17301F"]}
                backgroundColor="#0F1411"
                size={0.72}
                glow={speaking ? 3.5 : 2.6}
                bleed={3}
                highlight={1.85}
                speed={speaking ? 3.1 : 2.05}
                hoverIntensity={2.5}
                trail={1}
                rotateOnHover
                followCursor
                clickPulse
                intro
                speaking={speaking}
                paused={!!reduced}
              />
              <div className="ew-echo" aria-hidden="true" />
            </div>
          </div>
          <div className="ew-captions">
            <div className="ew-caption-label">
              <Captions size={17} /> LIVE CAPTIONS
            </div>
            <h1 ref={caption} tabIndex={0} aria-label={question || "Your interviewer is ready."}>
              {question
                ? words.map((word, i) => (
                    <span
                      key={`${question}-${i}`}
                      className={
                        !speaking || i < revealed - 1
                          ? "spoken"
                          : i === revealed - 1
                            ? "current"
                            : "upcoming"
                      }
                    >
                      {word}{" "}
                    </span>
                  ))
                : "A thoughtful conversation starts here."}
            </h1>
            {!running && (
              <button
                className="ew-connect"
                onClick={onStart}
                disabled={!ready}
              >
                {ready
                  ? preview
                    ? "Enter interview"
                    : "Start interview"
                  : "Preparing interview…"}{" "}
                <ArrowUpRight size={16} />
              </button>
            )}
          </div>
        </section>
        <aside className="ew-sidebar">
          <section
            className="ew-camera ew-enter"
            aria-label="Your camera preview"
          >
            <div className="ew-camera-badge">
              <i className={cameraOn ? "ew-pulse" : ""} />
              You · {cameraOn ? "Camera on" : "Camera preview"}
            </div>
            <div className="ew-silhouette" aria-hidden="true">
              <i />
              <span />
            </div>
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              aria-label="Your live camera"
              className={cameraOn ? "visible" : ""}
            />
            <span className="ew-camera-note">
              Only you can see this preview
            </span>
          </section>
          <section className="ew-outline ew-enter">
            <div className="ew-outline-heading">
              <h2>Interview outline</h2>
              <span>
                {String(activeSection + 1).padStart(2, "0")} /{" "}
                {String(sections.length).padStart(2, "0")}
              </span>
            </div>
            <ol>
              {sections.map((name, i) => (
                <li
                  key={`${name}-${i}`}
                  className={
                    i < activeSection
                      ? "done"
                      : i === activeSection
                        ? "current"
                        : "upcoming"
                  }
                >
                  <span
                    className={`ew-outline-dot ${i === activeSection ? "ew-pulse" : ""}`}
                  >
                    {i < activeSection && <Check size={9} />}
                  </span>
                  <span>{name}</span>
                  {i === activeSection && <span className="ew-now">NOW</span>}
                </li>
              ))}
            </ol>
            <div className="ew-outline-footer">
              <span className="ew-small-mark">✦</span>
              <p>
                Take your time.
                <br />
                <span>We’re here to hear how you think.</span>
              </p>
            </div>
          </section>
        </aside>
      </div>
      <footer className="ew-bottom ew-enter">
        <button
          className="ew-repeat"
          onClick={onRepeat}
          disabled={!connected || !questionNumber || !question || ending}
        >
          <RotateCcw size={15} />
          Repeat question
        </button>
        <button
          className="ew-finish"
          onClick={onFinish}
          disabled={!connected || speaking || ending || canAnswer === false}
        >
          Finish answer <ArrowUpRight size={16} />
        </button>
        <button
          className="ew-end"
          onClick={onEnd}
          disabled={!running || ending}
        >
          {ending ? "Finishing…" : "End interview"}
        </button>
      </footer>
    </main>
  );
}
