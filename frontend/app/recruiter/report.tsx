"use client";
import { Button } from "../button";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "../api-client";

type Evidence = {
  turn_id: string;
  question: string;
  answer: string;
  elapsed_seconds: number;
};
type Concept = {
  earned_marks?: number | null;
  name: string;
  marks: number;
  status: string;
  excerpt: string;
  explanation?: string;
  turn_id: string | null;
};
type Report = {
  status: string;
  role: string;
  candidate_email: string;
  candidate_name: string;
  actual_duration_seconds: number;
  interview_date: string | null;
  duration: number;
  type: string;
  decision: string | null;
  recommendation: string;
  development: boolean;
  score: {
    earned: number;
    assessed_marks: number;
    total_marks: number;
    coverage_percent: number;
    assessed_score_percent: number | null;
  };
  evidence: Evidence[];
  concepts: Concept[];
};
export default function ReportView() {
  const { id } = useParams<{ id: string }>();
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState("");
  const [decision, setDecision] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const controller = new AbortController();
    const load = async () => {
      try {
        const data = await api("/reports/" + id, "recruiter", {
          signal: controller.signal,
        });
        if (!active) return;
        setReport(data);
        setError("");
        if (data.status === "processing") timer = setTimeout(load, 3000);
      } catch (e) {
        if (active)
          setError(
            e instanceof Error ? e.message : "Could not load the report.",
          );
      }
    };
    void load();
    return () => {
      active = false;
      controller.abort();
      if (timer) clearTimeout(timer);
    };
  }, [id, refresh]);
  async function retryEvaluation() {
    setBusy(true);
    setError("");
    try {
      await api(`/reports/${id}/retry`, "recruiter", { method: "POST" });
      setReport(null);
      setRefresh((value) => value + 1);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Could not retry the evaluation.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function confirm() {
    if (!decision) return;
    setBusy(true);
    try {
      await api(`/reports/${id}/decision`, "recruiter", {
        method: "POST",
        body: JSON.stringify({ decision }),
      });
      setReport((old) => (old ? { ...old, decision } : old));
      setDecision(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save decision");
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="shell">
      <Link className="back" href="/recruiter/dashboard">
        ← Back to interviews
      </Link>
      <h1>Interview evaluation</h1>
      {error && (
        <div className="notice" role="alert">
          {error}
          <Button
            variant="secondary"
            onClick={() => {
              setError("");
              setRefresh((value) => value + 1);
            }}
          >
            Retry loading report
          </Button>
        </div>
      )}
      {report?.status === "failed" ? (
        <section className="panel">
          <h2>Evaluation could not be completed</h2>
          <p className="subtitle">
            Check the reasoning provider configuration, then retry.
          </p>
          <Button
            className="button primary"
            onClick={retryEvaluation}
            disabled={busy}
          >
            {busy ? "Retrying evaluation…" : "Retry evaluation"}
          </Button>
        </section>
      ) : !report || report.status !== "ready" ? (
        <section className="panel" role="status">
          The evaluation is being prepared. This page updates automatically.
        </section>
      ) : (
        <>
          <section className="panel">
            <h2>{report.role}</h2>
            <p>{report.candidate_name}</p>
            <p className="subtitle">
              {report.candidate_email} · {report.type} · {report.duration}{" "}
              minutes
            </p>
            <p className="subtitle">
              {report.interview_date &&
                new Date(report.interview_date).toLocaleString()}{" "}
              {Number.isFinite(report.actual_duration_seconds) && (
                <>
                  {" "}
                  · Active time{" "}
                  {Math.floor(report.actual_duration_seconds / 60)} minutes{" "}
                  {Math.floor(report.actual_duration_seconds % 60)} seconds
                </>
              )}
            </p>
            {report.development && (
              <div className="notice">
                Development report. Evidence extraction was skipped. Assessment
                coverage requires manual review.
              </div>
            )}
            <div className="score-summary">
              <div>
                <strong>
                  {report.score.assessed_score_percent === null
                    ? "—"
                    : report.score.assessed_score_percent + "%"}
                </strong>
                <p className="subtitle">Score on assessed criteria</p>
              </div>
              <div>
                <strong>{report.score.coverage_percent}%</strong>
                <p className="subtitle">Assessment coverage</p>
                <progress
                  value={report.score.coverage_percent}
                  max="100"
                  aria-label="Assessment coverage"
                />
              </div>
            </div>
            <p>{report.recommendation}</p>
            <p className="subtitle">
              {report.score.earned} marks earned from{" "}
              {report.score.assessed_marks} assessed marks. Full blueprint{" "}
              {report.score.total_marks} marks.
            </p>
          </section>
          <section className="panel">
            <h2>Performance summary</h2>
            <p className="subtitle">
              Demonstrated strengths ·{" "}
              {report.concepts
                .filter((c) => c.status === "demonstrated")
                .map((c) => c.name)
                .join(", ") || "Further evidence is needed."}
            </p>
            <p className="subtitle">
              Areas for improvement ·{" "}
              {report.concepts
                .filter((c) =>
                  ["partial", "incorrect", "not_demonstrated"].includes(
                    c.status,
                  ),
                )
                .map((c) => c.name)
                .join(", ") ||
                "Review the assessed concepts and supporting answers."}
            </p>
          </section>
          <section className="panel">
            <h2>Rubric and supporting evidence</h2>
            {report.concepts.map((concept, index) => (
              <article className="evidence" key={index}>
                <h3>
                  {concept.name}{" "}
                  <span className="subtitle">
                    · {concept.marks} marks available
                  </span>
                </h3>
                <p className="subtitle">
                  {concept.status.replaceAll("_", " ")}
                </p>
                {concept.earned_marks != null && (
                  <p className="subtitle">
                    {concept.earned_marks}/{concept.marks} marks awarded
                  </p>
                )}
                {concept.excerpt && <blockquote>{concept.excerpt}</blockquote>}
                {concept.explanation && (
                  <p className="subtitle">{concept.explanation}</p>
                )}
              </article>
            ))}
          </section>
          <section className="panel">
            <h2>Question-by-question responses</h2>
            {report.evidence.length === 0 && (
              <p className="subtitle">
                No candidate responses were confirmed before the interview
                ended.
              </p>
            )}
            {report.evidence.map((turn) => (
              <details className="evidence" key={turn.turn_id}>
                <summary>{turn.question}</summary>
                <p className="subtitle">{turn.answer}</p>
                <p className="subtitle">
                  Interview time {Math.floor(turn.elapsed_seconds / 60)}:
                  {String(Math.floor(turn.elapsed_seconds % 60)).padStart(
                    2,
                    "0",
                  )}
                </p>
              </details>
            ))}
          </section>
          <section className="panel">
            <h2>Recruiter decision</h2>
            <p className="subtitle">
              Review the evidence before confirming the final decision.
            </p>
            {report.decision ? (
              <p>
                Decision recorded ·{" "}
                {report.decision === "proceed"
                  ? "Proceed to Next Round"
                  : "Do Not Proceed"}
              </p>
            ) : (
              <div className="actions">
                <Button
                  className="button primary"
                  onClick={() => setDecision("proceed")}
                >
                  Proceed to Next Round
                </Button>
                <Button
                  className="button secondary"
                  onClick={() => setDecision("do_not_proceed")}
                >
                  Do Not Proceed
                </Button>
              </div>
            )}
          </section>
        </>
      )}
      {decision && (
        <div className="modal-backdrop">
          <div
            className="panel"
            role="dialog"
            aria-modal="true"
            aria-label="Confirm decision"
          >
            <h2>Confirm your decision</h2>
            <p className="subtitle">
              {decision === "proceed"
                ? "Proceed to Next Round"
                : "Do Not Proceed"}
            </p>
            <div className="actions">
              <Button
                className="button secondary"
                onClick={() => setDecision(null)}
                disabled={busy}
              >
                Keep reviewing
              </Button>
              <Button
                className="button primary"
                disabled={busy}
                onClick={confirm}
              >
                {busy ? "Saving decision…" : "Confirm decision"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
