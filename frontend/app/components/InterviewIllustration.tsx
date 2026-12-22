import "./InterviewIllustration.css";

export default function InterviewIllustration() {
  return (
    <div className="reference-art" role="img" aria-label="Five ascending bars, a completed Backend Engineer interview, and an AI voice waveform">
      <div className="reference-result" aria-hidden="true">
        <span className="reference-avatar">A</span>
        <span><strong>Backend Engineer</strong><small>Interview completed</small></span>
      </div>
      <div className="reference-bars" aria-hidden="true">
        {[0, 1, 2, 3, 4].map((i) => <span key={i} className={`reference-bar bar-${i}`} />)}
        <i className="reference-dot" />
      </div>
      <div className="reference-voice" aria-hidden="true">
        <span>AI voice interview</span>
        <div className="reference-wave">{Array.from({ length: 16 }, (_, i) => (
          <i key={i} style={{ animationDelay: `${i * -0.13}s`, animationDuration: `${0.7 + (i % 5) * 0.13}s` }} />
        ))}</div>
      </div>
    </div>
  );
}
