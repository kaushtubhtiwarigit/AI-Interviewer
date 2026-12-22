"use client";

import { useEffect, useState } from "react";
import { Mic, Pause, Play, Sparkles } from "lucide-react";
import "./InterviewPreview.css";

const QUESTIONS = [
  "Tell me about a project you're proud of. What was your contribution?",
  "What trade-offs did you consider, and how did you know your approach worked?",
];

export default function InterviewPreview() {
  const [elapsed, setElapsed] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(preference.matches);
    update();
    preference.addEventListener("change", update);
    return () => preference.removeEventListener("change", update);
  }, []);
  useEffect(() => {
    if (paused || reduced) return;
    let previous = performance.now();
    const timer = window.setInterval(() => {
      const now = performance.now();
      if (!document.hidden) setElapsed(value => value + Math.min(now - previous, 250));
      previous = now;
    }, 120);
    return () => window.clearInterval(timer);
  }, [paused, reduced]);
  const beat = elapsed % 14000;
  const phase = reduced ? "speaking" : beat < 7000 ? "speaking" : beat < 11500 ? "listening" : "thinking";
  const question = QUESTIONS[Math.floor(elapsed / 14000) % QUESTIONS.length];
  const words = question.split(" ");
  const visible = reduced ? words.length : Math.min(words.length, Math.floor(beat / 210) + 1);
  const status = phase === "speaking" ? "Asking a question" : phase === "listening" ? "Listening to you" : "Preparing a follow-up";
  return (
    <section className="interview-preview" data-phase={phase} data-paused={paused || reduced} aria-label="Animated sample AI interview">
      <header className="ip-header">
        <span className="ip-brand"><Sparkles size={15} aria-hidden="true" /> AI interviewer</span>
        <span className="ip-label">SAMPLE INTERVIEW</span>
      </header>
      <div className="ip-stage" aria-hidden="true">
        <span className="ip-corner">VOICE SESSION / 01</span>
        <span className="ip-status"><i />{status}</span>
        <div className="ip-portrait">
          <div className="ip-halo" />
          <svg className="ip-avatar" viewBox="0 0 200 190" fill="none">
            <path d="M43 94V83a57 57 0 0 1 114 0v11" stroke="#818d71" strokeWidth="4" />
            <rect x="47" y="48" width="106" height="99" rx="34" fill="#242c20" stroke="#9cae83" strokeWidth="1.5" />
            <path d="M66 59c11-8 41-12 62-2" stroke="#b8cba0" strokeOpacity=".35" strokeLinecap="round" />
            <g className="ip-eyes"><rect x="72" y="82" width="13" height="19" rx="6.5" fill="#c8f051" /><rect x="115" y="82" width="13" height="19" rx="6.5" fill="#c8f051" /></g>
            <path d="M87 119q13 8 26 0" stroke="#b7c69c" strokeWidth="3" strokeLinecap="round" />
            <rect x="33" y="84" width="15" height="35" rx="7.5" fill="#c8f051" /><rect x="152" y="84" width="15" height="35" rx="7.5" fill="#c8f051" />
            <path d="M159 119v9c0 8-7 15-15 15h-24" stroke="#9cae83" strokeWidth="3" strokeLinecap="round" />
            <rect x="109" y="139" width="19" height="8" rx="4" fill="#c8f051" />
            <path d="M64 174c6-16 20-23 36-23s30 7 36 23" fill="#242c20" stroke="#818d71" strokeWidth="1.5" />
          </svg>
        </div>
        <div className="ip-wave">{Array.from({ length: 25 }, (_, i) => <i key={i} style={{height: `${8 + ((i * 17 + 9) % 31)}px`, animationDelay: `${i * -0.09}s`}} />)}</div>
      </div>
      <div className="ip-dialogue">
        <span className="ip-kicker">A THOUGHTFUL FIRST QUESTION</span>
        <p className="ip-question"><span>{words.slice(0, visible).join(" ")}</span><span className="ip-unspoken" aria-hidden="true">{visible < words.length ? " " + words.slice(visible).join(" ") : ""}</span></p>
        <div className="ip-footer">
          <span className="ip-candidate"><Mic size={14} aria-hidden="true" />Your turn<span className="ip-mic" aria-hidden="true"><i /><i /><i /><i /></span></span>
          <button className="ip-toggle" onClick={() => setPaused(!paused)} disabled={reduced} aria-label={paused ? "Play interview animation" : "Pause interview animation"}>{paused ? <Play size={13} aria-hidden="true" /> : <Pause size={13} aria-hidden="true" />}</button>
        </div>
      </div>
      <div className="ip-note">Personalised questions. Space to think. Meaningful follow-ups.</div>
    </section>
  );
}
