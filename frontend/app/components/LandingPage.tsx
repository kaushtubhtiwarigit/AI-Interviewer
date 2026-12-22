import Link from "next/link";
import { ArrowRight } from "lucide-react";
import InterviewIllustration from "./InterviewIllustration";
import Antigravity from "./Antigravity";
import { apiUrl } from "../api-client";

const highlights = ["Structured interviews", "Natural voice", "Take it anytime before the deadline", "Consistent evaluation"];

export default function LandingPage() {
  return (
    <div className="landing-root">
      <div className="landing-background" aria-hidden="true">
        <Antigravity
          colors={["#2C64ED", "#F84240", "#FFD200"]}
          colorMode="flow"
          count={1000}
          magnetRadius={18}
          ringRadius={6.5}
          particleSize={1.3}
          autoAnimate
          clickRipple
          colorSpeed={0.09}
          waveAmplitude={0.9}
          lightMode
          opacity={0.45}
        />
      </div>
      <div className="landing-container">
        <header className="landing-header">
          <Link href="/" className="landing-brand" aria-label="Elevate Walk home">
            <span className="landing-brand-mark" aria-hidden="true"><span /><span /><span /></span>
            <span>Elevate Walk</span>
          </Link>
          <div className="landing-navigation" role="navigation" aria-label="Main navigation">
            <a href="#how-it-works" className="landing-nav-link">How it works</a>
            <a href={`${apiUrl}/auth/google?role=candidate`} className="landing-nav-link">AI interview</a>
            <a href={`${apiUrl}/auth/google?role=candidate`} className="landing-btn-pill-outline">Candidate login</a>
            <a href={`${apiUrl}/auth/google?role=recruiter`} className="landing-btn-pill-dark">Recruiter login</a>
          </div>
        </header>
        <main>
          <section className="landing-hero" aria-labelledby="landing-title">
            <div className="landing-copy">
              <div className="landing-eyebrow"><span aria-hidden="true" />AI voice interviews, on your schedule</div>
              <h1 id="landing-title" className="landing-h1">Take the next<br />step. Hire the<br />next one.</h1>
              <p className="landing-lead">
                Elevate Walk removes the repetitive first-round technical assessments. Candidates take a structured AI interview whenever suits them before the deadline, and recruiters get an evaluation they can trust.
              </p>
              <div className="landing-hero-actions">
                <a href={`${apiUrl}/auth/google?role=candidate`} className="landing-cta-lime">I&apos;m a candidate <ArrowRight aria-hidden="true" /></a>
                <a href={`${apiUrl}/auth/google?role=recruiter`} className="landing-cta-dark">I&apos;m hiring <ArrowRight aria-hidden="true" /></a>
              </div>
            </div>
            <div className="landing-visual"><InterviewIllustration /></div>
          </section>
          <div className="landing-highlights" aria-label="Platform highlights">
            {highlights.map((item) => <span key={item}>{item}</span>)}
          </div>
          <section id="how-it-works" className="landing-how" aria-labelledby="how-title">
            <div className="landing-section-kicker">01 / HOW IT WORKS</div>
            <h2 id="how-title">One platform, three simple steps.</h2>
            <div className="landing-steps">
              <article className="landing-step-white"><span>01</span><h3>Open a role, set a deadline</h3><p>Recruiters post a role and choose a deadline. Every applicant gets an interview invite automatically.</p></article>
              <article className="landing-step-sage"><span>02</span><h3>Take the AI interview</h3><p>A structured, natural voice conversation. Candidates join anytime before the deadline, with no scheduling and no repeat tech round.</p></article>
              <article className="landing-step-dark"><span>03</span><h3>Review the evaluation</h3><p>Hiring managers get a consistent, measured scorecard and summary for every candidate, ready to compare.</p></article>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
