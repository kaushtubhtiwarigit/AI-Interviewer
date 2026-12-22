"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { api } from "./api-client";
import Count from "./count";

type Interview = {
  id: string;
  role: string;
  type: string;
  duration: number;
  deadline: string;
  status: string;
  candidate_email: string | null;
  report_ready: boolean;
  decision: string | null;
  company: string;
  candidate_name?: string;
  github_required: boolean;
  recommendation?: string;
  score?: { assessed_score_percent: number | null; coverage_percent: number };
};
export default function InterviewList({
  role,
}: {
  role: "candidate" | "recruiter";
}) {
  const [items, setItems] = useState<Interview[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    api("/interviews", role)
      .then(setItems)
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }, [role]);
  const groups =
    role === "candidate"
      ? ([
          [
            "Upcoming interviews",
            items.filter((i) => i.status !== "completed"),
          ],
          [
            "Completed interviews",
            items.filter((i) => i.status === "completed"),
          ],
        ] as const)
      : ([
          ["Pending interviews", items.filter((i) => i.status !== "completed")],
          [
            "Completed interviews",
            items.filter((i) => i.status === "completed"),
          ],
          [
            "Awaiting review",
            items.filter((i) => i.report_ready && !i.decision),
          ],
        ] as const);
  if (loading)
    return (
      <div className="panel" role="status">
        <p className="subtitle">Loading interviews…</p>
        <div className="skeleton" aria-hidden="true" />
        <div className="skeleton" aria-hidden="true" />
      </div>
    );
  if (error)
    return (
      <div className="notice" role="alert">
        {error}
      </div>
    );
  return (
    <>
      {groups.map(([title, interviews]) => (
        <section className="panel" key={title}>
          <h2>
            {title} <Count value={interviews.length} />
          </h2>
          {interviews.length === 0 ? (
            <div className="empty">
              {role === "candidate" && title === "Upcoming interviews"
                ? "No recruiter has assigned you an interview yet. Once you receive an invitation, your interview will appear here."
                : "No interviews to show yet."}
            </div>
          ) : (
            interviews.map((interview) => (
              <div className="interview-row" key={interview.id}>
                <div>
                  <strong>{interview.role}</strong>
                  {role === "recruiter" && interview.candidate_name && (
                    <p className="subtitle">{interview.candidate_name}</p>
                  )}
                  <p className="subtitle">
                    {interview.company} ·{" "}
                    {interview.candidate_email && (
                      <>{interview.candidate_email} · </>
                    )}
                    {interview.type} · {interview.duration} minutes
                    {interview.github_required && " · GitHub required"}
                  </p>
                  {role === "recruiter" && interview.recommendation && (
                    <p className="subtitle">
                      {interview.recommendation}
                      {interview.score?.assessed_score_percent !== null &&
                        interview.score?.assessed_score_percent !== undefined &&
                        ` · ${interview.score.assessed_score_percent}%`}
                    </p>
                  )}
                </div>
                <div className="subtitle">
                  Deadline {new Date(interview.deadline).toLocaleString()}
                  <br />
                  {interview.status !== "completed" &&
                  new Date(interview.deadline) < new Date()
                    ? "Expired"
                    : interview.status}
                  {role === "candidate" &&
                    interview.status !== "completed" &&
                    new Date(interview.deadline) >= new Date() && (
                      <p>
                        <Link
                          className="button primary"
                          href={`/candidate/interview/${interview.id}/${interview.status === "in_progress" ? "room" : "setup"}`}
                        >
                          {interview.status === "in_progress"
                            ? "Resume interview"
                            : "Start interview"}
                        </Link>
                      </p>
                    )}
                  {role === "recruiter" && interview.report_ready && (
                    <p>
                      <Link
                        className="button secondary"
                        href={`/recruiter/reports/${interview.id}`}
                      >
                        View report
                      </Link>
                    </p>
                  )}
                </div>
              </div>
            ))
          )}
        </section>
      ))}
    </>
  );
}
