"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowUpRight,
  ArrowRight,
  Clock3,
  Headphones,
  Wifi,
  Volume2,
  CalendarDays,
  Sparkles,
} from "lucide-react";
import { api } from "../../api-client";
import { useWorkspaceSession } from "../../workspace-access";
import { CandidateNav } from "../candidate-ui";
type Interview = {
  id: string;
  role: string;
  company: string;
  recruiter_name?: string;
  type: string;
  duration: number;
  deadline: string;
  status: string;
  finished_at?: string;
  decision?: string;
  report_ready?: boolean;
  candidate_status?: string;
};
const date = (value: string) =>
  new Date(value).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "long",
  });
const target = (i: Interview) =>
  `/candidate/interview/${i.id}/${i.status === "in_progress" ? "room" : "setup"}`;
const team = (i: Interview) =>
  i.company ||
  (i.recruiter_name ? `${i.recruiter_name}’s hiring team` : "Your hiring team");
export default function CandidateDashboard() {
  const session = useWorkspaceSession();
  const [items, setItems] = useState<Interview[]>([]),
    [loading, setLoading] = useState(true),
    [error, setError] = useState("");
  const [now, setNow] = useState(() => Date.now());
  function load() {
    setLoading(true);
    setError("");
    api("/interviews", "candidate")
      .then(setItems)
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }
  useEffect(() => {
    api("/interviews", "candidate")
      .then(setItems)
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const upcoming = items
    .filter((i) => i.status !== "completed" && Date.parse(i.deadline) > now)
    .sort((a, b) => Date.parse(a.deadline) - Date.parse(b.deadline));
  const completed = items.filter(
    (i) => i.status === "completed" || Date.parse(i.deadline) <= now,
  );
  const next = upcoming[0],
    hours = next ? Math.max(0, (Date.parse(next.deadline) - now) / 3600000) : 0;
  const countdown =
    hours >= 24
      ? `${Math.floor(hours / 24)} days ${Math.floor(hours % 24)} hours left`
      : hours >= 1
        ? `${Math.floor(hours)} hours ${Math.floor((hours % 1) * 60)} minutes left`
        : `${Math.floor(hours * 60)} minutes left`;
  const groups: [string, Interview[]][] = [
    ["Upcoming interviews", upcoming],
    ["Completed interviews", completed],
  ];
  return (
    <div className="cw-screen">
      <CandidateNav />
      <main className="cw-dashboard">
        <header className="cw-heading">
          <div className="cw-eyebrow">YOUR NEXT CHAPTER STARTS HERE</div>
          <h1>
            Hi {session?.name?.split(" ")[0] || "there"}, your interviews
            <span className="cw-heading-dot">.</span>
          </h1>
          <p>
            A little preparation. A great conversation. Your next opportunity.
          </p>
        </header>
        {error && (
          <div className="cw-error" role="alert">
            {error} <button onClick={load}>Try again</button>
          </div>
        )}
        <section className="cw-feature">
          <div className="cw-feature-copy">
            <span className="cw-eyebrow">
              <span className="cw-live-dot" />{" "}
              {loading
                ? "GETTING THINGS READY"
                : next
                  ? "NEXT UP"
                  : "ROOM FOR YOUR NEXT OPPORTUNITY"}
            </span>
            <h2>
              {loading
                ? "Loading your interviews…"
                : next?.role || "Your next conversation awaits"}
            </h2>
            <p>
              {next
                ? team(next)
                : "Your invitations will appear here when a hiring team reaches out."}
            </p>
            <div className="cw-feature-meta">
              {next && (
                <>
                  <span>
                    {next.type === "technical" ? "Technical" : "Non-technical"}
                  </span>
                  <span>
                    <Clock3 size={14} /> {next.duration} minutes
                  </span>
                  <span
                    className={
                      hours < 2 ? "urgent" : hours < 24 ? "warning" : ""
                    }
                  >
                    <CalendarDays size={14} />
                    {countdown}
                  </span>
                </>
              )}
            </div>
          </div>
          <div className="cw-feature-action">
            <div className="cw-orbit" aria-hidden="true">
              <Sparkles size={38} />
            </div>
            {next && (
              <Link href={target(next)} className="cw-button lime">
                {next.status === "in_progress"
                  ? "Resume interview"
                  : "Start interview"}
                <ArrowUpRight size={18} />
              </Link>
            )}
            <small>
              {next
                ? "Take a moment to make yourself comfortable."
                : "We’re looking forward to meeting you."}
            </small>
          </div>
        </section>
        <div className="cw-lists">
          {groups.map(([title, rows], index) => (
            <section className="cw-card cw-list" key={title}>
              <header>
                <h2>
                  {title}
                  <span className="cw-count">{rows.length}</span>
                </h2>
                <span className="cw-eyebrow">
                  {index ? "YOUR JOURNEY SO FAR" : "ON THE HORIZON"}
                </span>
              </header>
              <div className="cw-list-scroll">
                {loading ? (
                  <p role="status" className="cw-empty">
                    Finding your conversations…
                  </p>
                ) : !rows.length ? (
                  <p className="cw-empty">
                    {index
                      ? "Your submitted interviews will appear here."
                      : "You’re all caught up. New invitations will appear here."}
                  </p>
                ) : (
                  rows.map((i) => {
                    const expired =
                      i.status !== "completed" && Date.parse(i.deadline) <= now;
                    return (
                      <article className="cw-interview" key={i.id}>
                        <div className="cw-role-icon">
                          {i.role.slice(0, 1).toUpperCase()}
                        </div>
                        <div className="cw-row-copy">
                          <h3>{i.role}</h3>
                          <p>{team(i)}</p>
                          <div className="cw-chips">
                            {!index && (
                              <>
                                <span>
                                  {i.type === "technical"
                                    ? "Technical"
                                    : "Non-technical"}
                                </span>
                                <span>
                                  <Clock3 size={11} />
                                  {i.duration} min
                                </span>
                              </>
                            )}
                            <span className={expired ? "expired" : "status"}>
                              {expired
                                ? "Expired"
                                : index
                                  ? i.candidate_status ||
                                    (i.decision
                                      ? "Closed"
                                      : i.report_ready
                                        ? "Under review"
                                        : "Submitted")
                                  : i.status === "in_progress"
                                    ? "In progress"
                                    : "Invited"}
                            </span>
                          </div>
                          <small>
                            {index && !expired
                              ? i.finished_at
                                ? `Completed ${date(i.finished_at)}`
                                : "Interview submitted"
                              : `Due ${date(i.deadline)}`}
                          </small>
                        </div>
                        {!index && (
                          <Link className="cw-start" href={target(i)}>
                            {i.status === "in_progress" ? "Resume" : "Start"}
                            <ArrowRight size={13} />
                          </Link>
                        )}
                      </article>
                    );
                  })
                )}
              </div>
            </section>
          ))}
        </div>
        <aside className="cw-tips">
          <strong>Before you start</strong>
          <span>
            <Volume2 size={14} /> A quiet room
          </span>
          <span>
            <Wifi size={14} /> Stable internet
          </span>
          <span>
            <Headphones size={14} /> Headphones recommended
          </span>
          <span>
            <Clock3 size={14} /> About {next?.duration || 15} minutes
          </span>
        </aside>
        <footer className="cw-footer">
          <span>GOOD CONVERSATIONS OPEN DOORS.</span>
          <span>Made for your next step ↗</span>
        </footer>
      </main>
    </div>
  );
}
