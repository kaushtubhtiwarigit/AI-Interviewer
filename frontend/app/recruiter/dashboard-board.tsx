"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowUpRight, BriefcaseBusiness, Check, Clock3, LayoutGrid, Plus, RefreshCw, Search, Users, X } from "lucide-react";
import { api } from "../api-client";
import { RecruiterAccount, WalkBrand, useRecruiterClock } from "./recruiter-ui";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/space-grotesk/500.css";
import "@fontsource/space-grotesk/600.css";
import "./recruiter.css";

export type RecruiterInterview = {
  id: string; candidate_email: string; candidate_name?: string; role: string;
  type: string; duration: number; deadline: string; status: string; company?: string;
  report_ready: boolean; report_status?: string; decision: string | null;
  reviewed_at?: string; finished_at?: string; created_at?: string;
};
type Detail = RecruiterInterview & {description: string; experience: string; github_required: boolean; delivery?: string; sections: {name: string; minutes: number; marks: number}[]};
type View = "Interviews" | "Candidates" | "Roles";

export function candidateName(item: RecruiterInterview) {
  if (item.candidate_name?.trim()) return item.candidate_name;
  return item.candidate_email?.split("@")[0].replace(/[._-]+/g, " ").replace(/\b\w/g, letter => letter.toUpperCase()) || "Candidate";
}
function initials(name: string) { return name.split(/\s+/).filter(Boolean).map(word => word[0]).slice(0,2).join("").toUpperCase(); }
function dayText(value: string | undefined, prefix: string) {
  if (!value) return prefix === "Reviewed" ? "Decision recorded" : "Interview finished";
  const elapsed = Math.floor((new Date().setHours(0,0,0,0) - new Date(value).setHours(0,0,0,0)) / 86400000);
  return `${prefix} ${elapsed <= 0 ? "today" : elapsed === 1 ? "yesterday" : elapsed < 7 ? `${elapsed} days ago` : "last week"}`;
}
function due(value: string) {
  const days = Math.ceil((Date.parse(value) - Date.now()) / 86400000);
  return days <= 0 ? "Deadline passed" : days === 1 ? "Due in 1 day" : `Due in ${days} days`;
}
function outcome(decision: string | null) {
  return decision === "proceed" ? "Shortlisted" : decision === "do_not_proceed" ? "Rejected" : decision === "on_hold" ? "On hold" : "Reviewed";
}

export default function RecruiterBoard({fixtures}: {fixtures?: RecruiterInterview[]}) {
  const now = useRecruiterClock();
  const [items, setItems] = useState<RecruiterInterview[]>(fixtures || []);
  const [loading, setLoading] = useState(!fixtures);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [view, setView] = useState<View>("Interviews");
  const [selected, setSelected] = useState<RecruiterInterview | null>(null);
  const [showExpired, setShowExpired] = useState(false);
  const inflight = useRef(false);
  const refresh = useCallback(async (signal?: AbortSignal) => {
    if (fixtures || inflight.current) return;
    inflight.current = true;
    try {
      const data = await api("/interviews", "recruiter", {signal, timeoutMs:10000});
      if (!signal?.aborted) { setItems(data); setError(""); }
    } catch (error) { if (!signal?.aborted) setError(error instanceof Error ? error.message : "Could not load interviews."); }
    finally { inflight.current = false; if (!signal?.aborted) setLoading(false); }
  }, [fixtures]);
  useEffect(() => {
    const controller = new AbortController();
    const update = () => { if (!document.hidden) void refresh(controller.signal); };
    const initial = setTimeout(update,0);
    const interval = setInterval(update, 15000);
    window.addEventListener("focus", update);
    document.addEventListener("visibilitychange", update);
    return () => {controller.abort();clearTimeout(initial);clearInterval(interval);window.removeEventListener("focus", update);document.removeEventListener("visibilitychange", update);};
  }, [refresh]);
  const filtered = items.filter(item => `${candidateName(item)} ${item.candidate_email} ${item.role}`.toLowerCase().includes(search.toLowerCase().trim()));
  const pending = filtered.filter(item => item.status !== "completed" && !item.decision && Date.parse(item.deadline) > now);
  const expired = filtered.filter(item => item.status !== "completed" && !item.decision && Date.parse(item.deadline) <= now);
  const completed = filtered.filter(item => !!item.decision);
  const review = filtered.filter(item => item.status === "completed" && !item.decision);
  const columns = [
    {title:"Pending interviews", key:"pending", items:showExpired ? expired : pending, empty:showExpired ? "No expired invitations." : "Create an interview to invite your first candidate."},
    {title:"Completed interviews", key:"completed", items:completed, empty:"Reviewed interviews will appear here."},
    {title:"Awaiting review", key:"review", items:review, empty:"Finished interviews will appear here for review."},
  ];
  function card(item: RecruiterInterview, index: number, column: string) {
    const name = candidateName(item);
    const ready = column === "review" && item.report_ready;
    const status = column === "completed" ? outcome(item.decision) : item.status === "in_progress" ? "In progress" : item.status === "invited" ? "Invited" : "Not started";
    return <article className={`rw-interview-card rw-tone-${index % 3}`} key={item.id}>
      <button type="button" className="rw-card-target" aria-label={`Open interview for ${name}, ${item.role}`} onClick={() => setSelected(item)}/>
      <span className="rw-avatar">{initials(name)}</span>
      <div className="rw-card-copy"><strong title={name}>{name}</strong><span title={item.role}>{item.role}</span><small>{column === "pending" ? due(item.deadline) : column === "completed" ? dayText(item.reviewed_at, "Reviewed") : dayText(item.finished_at, "Interview finished")}</small></div>
      {ready ? <Link className="rw-review-button" href={`/recruiter/reports/${item.id}`}>Review</Link> : column === "review" ? <span className="rw-chip rw-chip-processing" title={item.report_status === "failed" ? "Open the interview to retry the report" : "The scorecard is being prepared"}>{item.report_status === "failed" ? "Retry report" : "Preparing"}</span> : <span className={`rw-chip ${status === "Shortlisted" ? "rw-chip-green" : ["On hold","In progress"].includes(status) ? "rw-chip-amber" : ""}`}>{status}</span>}
    </article>;
  }
  return <div className="rw-dashboard rw-screen">
    <aside className="rw-sidebar">
      <WalkBrand/>
      <nav className="rw-side-nav" aria-label="Recruiter navigation">{([ ["Interviews", LayoutGrid], ["Candidates", Users], ["Roles", BriefcaseBusiness] ] as const).map(([label,Icon]) => <button type="button" key={label} className={view === label ? "is-active" : ""} aria-current={view === label ? "page" : undefined} onClick={() => setView(label)}><Icon size={16}/>{label}</button>)}</nav>
      <div className="rw-sidebar-bottom"><RecruiterAccount sidebar/></div>
    </aside>
    <main className="rw-board-main">
      <header className="rw-board-header rw-animate"><div><h1>{view}</h1><p>{view === "Interviews" ? "Create interviews, track who has taken them and review the results." : view === "Candidates" ? "All your candidates, and where they are in the hiring process." : "The roles you’re hiring for, all in one place."}</p></div><div className="rw-header-actions"><label className="rw-search"><Search size={15}/><input aria-label="Search candidates or roles" placeholder="Search candidates or roles" value={search} onChange={event => setSearch(event.target.value)}/>{search && <button type="button" aria-label="Clear search" onClick={() => setSearch("")}><X size={13}/></button>}</label><Link className="rw-button rw-button-dark" href="/recruiter/interviews/create"><Plus size={15} className="rw-plus-circle"/>Create interview</Link></div></header>
      {fixtures && <div className="rw-preview-badge">Design preview · sample data</div>}
      {error && <div className="rw-inline-error" role="alert">{error}<button type="button" onClick={() => void refresh()}><RefreshCw size={14}/>Retry</button></div>}
      {view === "Interviews" ? <div className="rw-board-columns">{columns.map((column,index) => <section aria-label={column.title} key={column.key} className={`rw-board-column rw-animate rw-column-${column.key}`} style={{animationDelay:`${(index + 1) * 100}ms`}}><div className="rw-column-heading"><h2><i className="rw-status-dot"/>{column.title}</h2><span className="rw-count" aria-label={`${column.items.length} ${column.title.toLowerCase()}`}>{column.items.length}</span></div><div className="rw-card-stack">{loading ? Array.from({length:3},(_,i) => <div className="rw-card-skeleton" key={i} aria-hidden="true"/>) : column.items.length ? column.items.map((item,i) => card(item,i,column.key)) : <div className="rw-column-empty"><span>{search ? "No matching interviews." : column.empty}</span>{!search && column.key === "pending" && <Link href="/recruiter/interviews/create">Create interview <ArrowUpRight size={14}/></Link>}</div>}</div>{column.key === "pending" && (expired.length > 0 || showExpired) && <button className="rw-archive-link" type="button" onClick={() => setShowExpired(value => !value)}>{showExpired ? <><ArrowLeft size={13}/>Back to pending</> : <><Clock3 size={13}/>{expired.length} expired invitation{expired.length === 1 ? "" : "s"}</>}</button>}</section>)}</div> : <section className="rw-directory rw-animate"><div className="rw-directory-heading"><span>{view === "Candidates" ? "Candidate" : "Role"}</span><span>Interviews</span><span>Completed</span><span>Actions</span></div><div className="rw-directory-list">{Array.from(new Set(filtered.map(item => view === "Candidates" ? item.candidate_email : item.role))).map(key => {const group = filtered.filter(item => (view === "Candidates" ? item.candidate_email : item.role) === key); return <div className="rw-directory-row" key={key}><div><strong>{view === "Candidates" ? candidateName(group[0]) : key}</strong><small>{view === "Candidates" ? key : `${group[0].type} · ${group[0].duration} minutes`}</small></div><span>{group.length}</span><span>{group.filter(item => !!item.decision).length}</span><button type="button" className="rw-text-button" onClick={() => {setSearch(key);setView("Interviews");}}>View interviews <ArrowUpRight size={14}/></button></div>;})}{!filtered.length && <p className="rw-column-empty">{loading ? "Loading interviews…" : `No ${view.toLowerCase()} to show yet.`}</p>}</div></section>}
    </main>
    {selected && <InterviewDetails item={selected} preview={!!fixtures} close={() => setSelected(null)}/>}
  </div>;
}

function InterviewDetails({item, close, preview}: {item: RecruiterInterview; close: () => void; preview: boolean}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [detail,setDetail] = useState<Detail | null>(null);
  const [error,setError] = useState("");
  useEffect(() => {
    dialog.current?.showModal();
    const controller = new AbortController();
    if (!preview) api(`/recruiter/interviews/${item.id}`,"recruiter",{signal:controller.signal}).then(setDetail).catch(error => {if(!controller.signal.aborted)setError(error.message);});
    return () => controller.abort();
  },[item.id,preview]);
  return <dialog ref={dialog} className="rw-detail-dialog" aria-label={`Interview details for ${candidateName(item)}`} onClose={close} onClick={event => {if(event.target === event.currentTarget)close();}}><div className="rw-detail-content"><button className="rw-icon-button rw-dialog-close" aria-label="Close interview detail" onClick={close}><X size={20}/></button><span className="rw-eyebrow">INTERVIEW DETAILS</span><h2>{candidateName(item)}</h2><p className="rw-muted">{item.role}</p><dl className="rw-detail-facts"><div><dt>Candidate email</dt><dd>{item.candidate_email}</dd></div><div><dt>Duration</dt><dd>{item.duration} minutes</dd></div><div><dt>Deadline</dt><dd>{new Date(item.deadline).toLocaleString()}</dd></div><div><dt>Status</dt><dd>{item.decision ? outcome(item.decision) : item.status.replaceAll("_"," ")}</dd></div>{detail && <><div><dt>Experience</dt><dd>{detail.experience}</dd></div><div><dt>Invitation</dt><dd>{detail.delivery || "Not sent"}</dd></div></>}</dl>{error && <p className="rw-inline-error" role="alert">{error}</p>}{detail && <><h3>Interview blueprint</h3><ol className="rw-detail-sections">{detail.sections.map((section,index) => <li key={index}><span>{section.name}</span><small>{section.minutes} min · {section.marks} marks</small></li>)}</ol><h3>Job description</h3><p className="rw-detail-description">{detail.description}</p></>}{item.status === "completed" && <Link className="rw-button rw-button-lime" href={`/recruiter/reports/${item.id}`}>{item.report_ready ? "Review scorecard" : "View report status"}<ArrowUpRight size={16}/></Link>}{!detail && !preview && !error && <p role="status" className="rw-muted">Loading interview details…</p>}{item.decision && <p className="rw-detail-reviewed"><Check size={15}/>Decision recorded</p>}</div></dialog>;
}
