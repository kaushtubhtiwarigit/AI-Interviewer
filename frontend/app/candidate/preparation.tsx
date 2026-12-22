"use client";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Mic,
  Camera,
  Maximize,
  Volume2,
  Wifi,
  ShieldCheck,
  FileText,
  Upload,
  Sparkles,
  Headphones,
  Clock3,
  Trash2,
  FolderGit2,
  LockKeyhole,
} from "lucide-react";
import { api } from "../api-client";
import {
  CandidateNav,
  FullscreenOverlay,
  PolicyDialog,
  steps,
} from "./candidate-ui";
import { useSetup } from "./use-setup";
const PROFILE_STEP = 0,
  DEVICE_STEP = 1;
type Interview = {
  role: string;
  type: string;
  duration: number;
  deadline: string;
  github_required: boolean;
  profile_ready: boolean;
  github_url?: string;
  selected_projects?: string[];
  projects_ready?: boolean;
};
type Repository = {
  name: string;
  description: string | null;
  language: string | null;
};
type Resume = { name: string; size: number; pages?: number };
export default function Preparation() {
  const { id } = useParams<{ id: string }>(),
    router = useRouter();
  const { bindVideo, ...setup } = useSetup(id);
  const [step, setStep] = useState(0),
    [interview, setInterview] = useState<Interview | null>(null),
    [error, setError] = useState(""),
    [activity, setActivity] = useState(""),
    [reload, setReload] = useState(0);
  const [policy, setPolicy] = useState<string | null>(null);
  const [resume, setResume] = useState<Resume | null>(null),
    [removed, setRemoved] = useState(false),
    [drag, setDrag] = useState(false),
    [github, setGithub] = useState(""),
    [repos, setRepos] = useState<Repository[] | null>(null),
    [selected, setSelected] = useState<string[]>([]),
    [savedProjects, setSavedProjects] = useState(false);
  const [agreed, setAgreed] = useState(false),
    [ai, setAi] = useState(false),
    [retention, setRetention] = useState(30);
  const input = useRef<HTMLInputElement>(null),
    heading = useRef<HTMLHeadingElement>(null),
    busy = !!activity;
  useEffect(() => {
    api(`/interviews/${id}`, "candidate")
      .then((data: Interview) => {
        setInterview(data);
        setGithub(data.github_url || "");
        setSelected(data.selected_projects || []);
        setSavedProjects(!!data.projects_ready);
        try {
          const saved = sessionStorage.getItem(`resume:${id}`);
          setRemoved(sessionStorage.getItem(`resume-removed:${id}`) === "true");
          if (saved && data.profile_ready) setResume(JSON.parse(saved));
        } catch {}
      })
      .catch((e: Error) => setError(e.message));
    api("/auth/config", "candidate")
      .then((c) => setRetention(c.retention_days ?? 30))
      .catch(() => {});
  }, [id, reload]);
  // Device checks deliberately reset on refresh. Resume text and projects persist on the server.
  useEffect(() => {
    if (step) heading.current?.focus();
  }, [step]);
  function go(next: number) {
    setError("");
    setStep(next);
    sessionStorage.setItem(`preparation:${id}`, String(next));
    window.history.replaceState(null, "", `?step=${next + 1}`);
  }
  const resumeReady = !removed && !!(resume || interview?.profile_ready),
    projectsReady =
      !interview?.github_required ||
      (savedProjects && repos === null) ||
      (repos !== null && selected.length === Math.min(2, repos.length));
  async function upload(file: File) {
    setError("");
    setRemoved(true);
    sessionStorage.setItem(`resume-removed:${id}`, "true");
    setResume(null);
    if (
      !file.name.toLowerCase().endsWith(".pdf") ||
      (file.type && file.type !== "application/pdf")
    ) {
      setError("Please upload a PDF file.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("Your PDF must be 5 MB or smaller.");
      return;
    }
    setActivity("upload");
    try {
      const body = new FormData();
      body.append("file", file);
      const result = await api(`/interviews/${id}/resume`, "candidate", {
        method: "POST",
        body,
      });
      const info = { name: file.name, size: file.size, pages: result.pages };
      setResume(info);
      setRemoved(false);
      sessionStorage.removeItem(`resume-removed:${id}`);
      sessionStorage.setItem(`resume:${id}`, JSON.stringify(info));
    } catch (e) {
      const message =
        e instanceof Error ? e.message : "Could not read your resume.";
      setError(
        message.includes("selectable")
          ? "This PDF has no selectable text. Upload a text-based PDF instead of a scan."
          : message,
      );
    } finally {
      setActivity("");
    }
  }
  async function fetchRepos() {
    setActivity("repositories");
    setError("");
    setRepos(null);
    setSelected([]);
    setSavedProjects(false);
    try {
      const result = await api(
        `/interviews/${id}/repositories?url=${encodeURIComponent(github)}`,
        "candidate",
      );
      setRepos(result.repositories);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setActivity("");
    }
  }
  async function next() {
    if (step === DEVICE_STEP) {
      if (setup.ready) {
        go(2);
      }
      return;
    }
    if (step === PROFILE_STEP) {
      setActivity("projects");
      try {
        if (interview?.github_required && !(savedProjects && repos === null))
          await api(`/interviews/${id}/projects`, "candidate", {
            method: "PUT",
            timeoutMs: 60000,
            body: JSON.stringify({ github_url: github, projects: selected }),
          });
        setSavedProjects(true);
        go(DEVICE_STEP);
      } catch (e) {
        setError((e as Error).message);
      } finally {
        setActivity("");
      }
      return;
    }
    if (!ai || !agreed || !setup.ready) return;
    setActivity("consent");
    try {
      if (!document.fullscreenElement)
        await document.documentElement.requestFullscreen();
      await api(`/interviews/${id}/consent`, "candidate", {
        method: "POST",
        body: JSON.stringify({ agreed, ai_acknowledged: ai }),
      });
      router.push(`/candidate/interview/${id}/room`);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setActivity("");
    }
  }
  const icons = [Mic, Camera, Maximize, Volume2, Wifi],
    titles = [
      "Microphone",
      "Camera",
      "Full screen",
      "Speaker test",
      "Connection & noise",
    ];
  const helpers = [
    "We need your microphone so the AI interviewer can hear you.",
    "Your camera is a local preview, just for you.",
    "Interview mode runs in full screen to keep distractions away.",
    "Make sure you can hear your interviewer clearly.",
    "A quick check for a smooth conversation.",
  ];
  const passed = [
    setup.mic,
    setup.camera,
    setup.fullscreen,
    setup.heard,
    !!setup.noise && !!setup.connection,
  ];
  const keys = ["microphone", "camera", "fullscreen", "speaker", "connection"];
  const hint =
    step === DEVICE_STEP
      ? !setup.mic
        ? "Allow your microphone and say a few words to continue"
        : !setup.camera
          ? "Allow your camera to continue"
          : !setup.fullscreen
            ? "Enter full screen to continue"
            : !setup.heard
              ? "Test your speakers to continue"
              : "You’re all set. Review your consent to begin."
      : step === PROFILE_STEP
        ? !resumeReady
          ? "Upload a text-based resume to continue"
          : !projectsReady
            ? "Choose your GitHub projects to continue"
            : "Your profile is ready for the conversation."
        : "Your consent puts you in control.";
  return (
    <div className="cw-screen">
      <CandidateNav step={step} />
      <main className="cw-preparation">
        <header className="cw-prep-heading">
          <Link href="/candidate/dashboard" className="cw-back">
            <ArrowLeft size={13} /> Your interviews
          </Link>
          <div className="cw-heading-line">
            <div>
              <h1 tabIndex={-1} ref={heading}>
                {step === PROFILE_STEP ? "Tell us about yourself" : steps[step]}
              </h1>
              <p>
                {interview
                  ? `${interview.role} · ${interview.duration} minutes`
                  : "Preparing your interview…"}
              </p>
            </div>
            <span className="cw-private">
              <ShieldCheck size={15} /> A little preparation goes a long way
            </span>
          </div>
        </header>
        {error && (
          <div className="cw-error" role="alert">
            {error}
            {!interview && (
              <button
                onClick={() => {
                  setError("");
                  setReload((v) => v + 1);
                }}
              >
                Try again
              </button>
            )}
          </div>
        )}
        {!interview ? (
          <div className="cw-card cw-empty" role="status">
            Loading your interview…
          </div>
        ) : (
          <div className="cw-step-body" key={step}>
            {step === DEVICE_STEP && (
              <div className="cw-setup-grid">
                <section className="cw-preview-column">
                  <div className="cw-camera">
                    <video
                      ref={bindVideo}
                      autoPlay
                      muted
                      playsInline
                      aria-label="Your local camera preview"
                      onPlaying={setup.onVideoPlaying}
                    />
                    {!setup.cameraStream && (
                      <div className="cw-camera-placeholder">
                        <span>
                          <Camera size={30} strokeWidth={1.2} />
                        </span>
                        <h2>Your space to shine</h2>
                        <p>Allow your camera to see a preview here.</p>
                        <small>Take a breath. You’ve got this.</small>
                      </div>
                    )}
                    <span className="cw-preview-tag">
                      <span className={setup.camera ? "cw-live-dot" : ""} />
                      {setup.camera ? "Camera is on" : "Camera preview"}
                    </span>
                    <span className="cw-local">
                      <LockKeyhole size={11} /> Only visible to you
                    </span>
                  </div>
                  <div className="cw-preview-note">
                    <ShieldCheck size={21} />
                    <div>
                      <strong>A private preview. A confident start.</strong>
                      <p>Your camera footage is never recorded or analysed.</p>
                    </div>
                  </div>
                  <div className="cw-setup-tips">
                    <Headphones size={17} />
                    <p>
                      Headphones help keep your voice clear and your
                      conversation focused.
                    </p>
                  </div>
                </section>
                <section className="cw-checks" aria-label="Device checklist">
                  {titles.map((title, i) => {
                    const Icon = icons[i],
                      active = setup.active === i,
                      issue = setup.errors[keys[i]],
                      status = passed[i]
                        ? "Passed"
                        : issue
                          ? "Needs attention"
                          : setup.checking === keys[i] || (i === 4 && setup.mic)
                            ? "Checking"
                            : "Waiting";
                    return (
                      <article
                        key={title}
                        className={`cw-check ${active ? "active" : ""}`}
                      >
                        <div className="cw-check-heading">
                          <span
                            className={`cw-check-icon ${passed[i] ? "passed" : ""}`}
                          >
                            {passed[i] ? (
                              <Check size={16} />
                            ) : (
                              <Icon size={17} />
                            )}
                          </span>
                          <div>
                            <h2>{title}</h2>
                            <p>
                              {passed[i]
                                ? i === 0
                                  ? "Your voice is coming through clearly."
                                  : i === 1
                                    ? "Looking good. Your preview stays local."
                                    : i === 2
                                      ? "You’re in interview mode."
                                      : i === 3
                                        ? "You’re ready to hear your interviewer."
                                        : `${setup.connection} · ${setup.noise}`
                                : helpers[i]}
                            </p>
                          </div>
                          <span
                            className={`cw-check-status ${passed[i] ? "passed" : issue ? "attention" : ""}`}
                            role="status"
                          >
                            {status}
                          </span>
                        </div>
                        {active && (
                          <div className="cw-check-detail">
                            {issue && (
                              <p className="cw-device-error" role="alert">
                                {issue}
                              </p>
                            )}
                            {i === 0 && (
                              <>
                                {setup.checking === "microphone" && (
                                  <>
                                    <p>
                                      Say a few words. We’re listening for about
                                      one second.
                                    </p>
                                    <div
                                      className="cw-meter"
                                      role="meter"
                                      aria-label="Microphone level"
                                      aria-valuemin={0}
                                      aria-valuemax={100}
                                      aria-valuenow={Math.round(setup.level)}
                                    >
                                      <span
                                        style={{ width: `${setup.level}%` }}
                                      />
                                    </div>
                                  </>
                                )}
                                <button
                                  className="cw-button"
                                  disabled={
                                    setup.checking === "microphone" && !issue
                                  }
                                  onClick={() =>
                                    void setup.allow("microphone", setup.micId)
                                  }
                                >
                                  {issue ? "Try again" : "Allow microphone"}
                                  <Mic size={13} />
                                </button>
                              </>
                            )}
                            {i === 1 && (
                              <button
                                className="cw-button"
                                disabled={setup.checking === "camera"}
                                onClick={() =>
                                  void setup.allow("camera", setup.cameraId)
                                }
                              >
                                {issue ? "Try again" : "Allow camera"}
                                <Camera size={13} />
                              </button>
                            )}
                            {i === 2 && (
                              <button
                                className="cw-button"
                                onClick={() => void setup.enterFullscreen()}
                              >
                                Enter full screen
                                <Maximize size={13} />
                              </button>
                            )}
                            {i === 3 && (
                              <>
                                <button
                                  className="cw-button"
                                  disabled={setup.playing}
                                  onClick={() => void setup.playSample()}
                                >
                                  {setup.playing
                                    ? "Playing chime…"
                                    : "Play test sound"}
                                  <Volume2
                                    className={setup.playing ? "cw-sound" : ""}
                                    size={14}
                                  />
                                </button>
                                {setup.played && (
                                  <div className="cw-heard">
                                    <p>Did you hear it?</p>
                                    <button
                                      className="cw-button"
                                      onClick={() => setup.setHeard(true)}
                                    >
                                      Yes, I heard it
                                    </button>
                                    <button
                                      className="cw-text-button"
                                      onClick={() => {
                                        setup.setFailures((n) => n + 1);
                                        void setup.playSample();
                                      }}
                                    >
                                      No, play again
                                    </button>
                                  </div>
                                )}
                                {setup.failures >= 2 && (
                                  <>
                                    <p>
                                      Raise your volume, check the output
                                      device, or unplug and reconnect your
                                      headphones.
                                    </p>
                                    <label>
                                      Speaker output
                                      <select
                                        value={setup.sink}
                                        onChange={(e) =>
                                          setup.setSink(e.target.value)
                                        }
                                      >
                                        <option value="">System default</option>
                                        {setup.devices
                                          .filter(
                                            (d) => d.kind === "audiooutput",
                                          )
                                          .map((d) => (
                                            <option
                                              key={d.deviceId}
                                              value={d.deviceId}
                                            >
                                              {d.label || "Speaker"}
                                            </option>
                                          ))}
                                      </select>
                                    </label>
                                    <small>
                                      Output selection applies where supported;
                                      otherwise change your system output.
                                    </small>
                                  </>
                                )}
                              </>
                            )}
                            {i === 4 && (
                              <p
                                className={
                                  setup.noise !== "Quiet" ||
                                  !setup.connection.startsWith("Good")
                                    ? "cw-warning"
                                    : ""
                                }
                                role="status"
                              >
                                {setup.connection || "Measuring connection…"} ·{" "}
                                {setup.noise ||
                                  "Stay quiet for 3 seconds while we measure background noise."}
                              </p>
                            )}
                          </div>
                        )}
                        {(i === 0 || i === 1) &&
                          setup.devices.filter(
                            (d) =>
                              d.kind ===
                              (i === 0 ? "audioinput" : "videoinput"),
                          ).length > 1 &&
                          (active || passed[i]) && (
                            <label className="cw-device-select">
                              {i === 0 ? "Microphone input" : "Camera input"}
                              <select
                                value={i === 0 ? setup.micId : setup.cameraId}
                                onChange={(e) =>
                                  void setup.allow(
                                    i === 0 ? "microphone" : "camera",
                                    e.target.value,
                                  )
                                }
                              >
                                <option value="">System default</option>
                                {setup.devices
                                  .filter(
                                    (d) =>
                                      d.kind ===
                                      (i === 0 ? "audioinput" : "videoinput"),
                                  )
                                  .map((d) => (
                                    <option key={d.deviceId} value={d.deviceId}>
                                      {d.label || title}
                                    </option>
                                  ))}
                              </select>
                            </label>
                          )}
                      </article>
                    );
                  })}
                </section>
              </div>
            )}
            {step === PROFILE_STEP && (
              <div
                className={`cw-profile-grid ${interview.github_required ? "has-github" : ""}`}
              >
                <section className="cw-card cw-resume">
                  <div className="cw-card-heading">
                    <span className="cw-icon-tile">
                      <FileText size={21} />
                    </span>
                    <div>
                      <h2>Your experience, in your words</h2>
                      <p>Let’s give your interviewer a little context.</p>
                    </div>
                    <span className="cw-eyebrow">PDF RESUME</span>
                  </div>
                  <input
                    ref={input}
                    type="file"
                    accept=".pdf,application/pdf"
                    className="cw-sr-only"
                    tabIndex={-1}
                    aria-label="Upload resume PDF"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = "";
                      if (file) void upload(file);
                    }}
                  />
                  <button
                    disabled={busy}
                    className={`cw-drop ${drag ? "dragging" : ""}`}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDrag(true);
                    }}
                    onDragLeave={() => setDrag(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDrag(false);
                      const file = e.dataTransfer.files[0];
                      if (file && !busy) void upload(file);
                    }}
                    onClick={() => input.current?.click()}
                  >
                    <span className="cw-upload-icon">
                      <Upload size={27} />
                    </span>
                    <strong>
                      {activity === "upload"
                        ? "Reading your resume…"
                        : "Drop your resume here or browse"}
                    </strong>
                    <p>PDF only, up to 5 MB, with selectable text.</p>
                    <span className="cw-button">
                      {resumeReady ? "Replace resume" : "Browse files"}
                      <ArrowUpRightIcon />
                    </span>
                  </button>
                  {resumeReady && (
                    <div className="cw-file" role="status">
                      <FileText size={24} />
                      <div>
                        <strong>{resume?.name || "Your saved resume"}</strong>
                        <p>
                          {resume
                            ? `${(resume.size / 1024).toFixed(0)} KB${resume.pages ? ` · ${resume.pages} ${resume.pages === 1 ? "page" : "pages"}` : ""} · Ready for your interview`
                            : "Previously uploaded · Ready for your interview"}
                        </p>
                      </div>
                      <Check size={18} />
                      <button
                        onClick={() => input.current?.click()}
                        disabled={busy}
                      >
                        Replace
                      </button>
                      <button
                        aria-label="Remove resume from this preparation"
                        disabled={busy}
                        onClick={() => {
                          setRemoved(true);
                          setResume(null);
                          sessionStorage.removeItem(`resume:${id}`);
                          sessionStorage.setItem(
                            `resume-removed:${id}`,
                            "true",
                          );
                        }}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  )}
                  <p className="cw-resume-helper">
                    <LockKeyhole size={13} /> We use your resume to make the
                    conversation relevant to you.
                  </p>
                </section>
                {interview.github_required ? (
                  <section className="cw-card cw-github">
                    <h2>
                      <FolderGit2 size={20} /> Your GitHub projects
                    </h2>
                    <p>
                      Choose two public projects, or all available projects if
                      you have fewer than two.
                    </p>
                    <label>
                      GitHub profile URL
                      <input
                        type="url"
                        placeholder="https://github.com/username"
                        value={github}
                        disabled={busy}
                        onChange={(e) => {
                          setGithub(e.target.value);
                          setRepos(null);
                          setSelected([]);
                          setSavedProjects(false);
                        }}
                      />
                    </label>
                    <button
                      className="cw-button"
                      onClick={fetchRepos}
                      disabled={busy || !github}
                    >
                      {activity === "repositories"
                        ? "Finding repositories…"
                        : "Find repositories"}
                      <ArrowRight size={13} />
                    </button>
                    {savedProjects && repos === null && (
                      <p className="cw-success">
                        Your GitHub projects are saved.
                      </p>
                    )}
                    {repos && (
                      <div className="cw-repos">
                        <p>
                          {selected.length} of {Math.min(2, repos.length)}{" "}
                          projects selected
                        </p>
                        {repos.map((repo) => (
                          <label key={repo.name} className="cw-repo">
                            <input
                              type="checkbox"
                              checked={selected.includes(repo.name)}
                              disabled={
                                busy ||
                                (!selected.includes(repo.name) &&
                                  selected.length >= 2)
                              }
                              onChange={(e) =>
                                setSelected((old) =>
                                  e.target.checked
                                    ? [...old, repo.name]
                                    : old.filter((n) => n !== repo.name),
                                )
                              }
                            />
                            <span>
                              <strong>{repo.name}</strong>
                              <small>
                                {repo.description || "No description"} ·{" "}
                                {repo.language || "Language not specified"}
                              </small>
                            </span>
                          </label>
                        ))}
                      </div>
                    )}
                  </section>
                ) : (
                  <aside className="cw-profile-aside">
                    <Sparkles size={30} />
                    <h2>
                      A conversation
                      <br />
                      that starts with you.
                    </h2>
                    <p>
                      Your resume helps the AI interviewer ask questions about
                      your experience, skills and the work you’re proud of.
                    </p>
                    <span>BE YOURSELF. WE’LL TAKE IT FROM THERE.</span>
                  </aside>
                )}
              </div>
            )}
            {step === 2 && (
              <div className="cw-consent-grid">
                <section className="cw-card cw-expect">
                  <h2>What to expect</h2>
                  <p>A clear picture before the conversation starts.</p>
                  <ul>
                    {[
                      [Sparkles, "You will speak with an AI interviewer."],
                      [
                        Mic,
                        "Your microphone audio is processed live for transcription and is not saved as a recording.",
                      ],
                      [
                        FileText,
                        "Your confirmed answers and evaluation report are saved and shared with the hiring team.",
                      ],
                      [
                        Camera,
                        "Your camera stays a local preview. Its footage is not recorded or analysed.",
                      ],
                      [
                        Clock3,
                        `Interview data is retained for ${retention} days from creation.`,
                      ],
                    ].map(([Icon, text], i) => {
                      const RowIcon = Icon as typeof Mic;
                      return (
                        <li key={i}>
                          <RowIcon size={17} />
                          <span>{text as string}</span>
                        </li>
                      );
                    })}
                  </ul>
                  <div className="cw-details">
                    <strong>{interview.role}</strong>
                    <span>
                      {interview.duration} minutes · {interview.type}
                    </span>
                    <span>
                      Complete by{" "}
                      {new Date(interview.deadline).toLocaleString(undefined, {
                        dateStyle: "medium",
                        timeStyle: "long",
                      })}
                    </span>
                  </div>
                </section>
                <section className="cw-card cw-consent">
                  <span className="cw-icon-tile">
                    <ShieldCheck size={22} />
                  </span>
                  <h2>Your consent</h2>
                  <p>Please read and confirm both statements.</p>
                  <label className="cw-checkbox">
                    <input
                      type="checkbox"
                      checked={ai}
                      onChange={(e) => setAi(e.target.checked)}
                    />
                    <span>
                      I understand that I will be speaking with an AI
                      interviewer.
                    </span>
                  </label>
                  <label className="cw-checkbox">
                    <input
                      type="checkbox"
                      checked={agreed}
                      onChange={(e) => setAgreed(e.target.checked)}
                    />
                    <span>
                      I consent to live audio processing, transcription,
                      evaluation and sharing my confirmed answers and report
                      with the hiring team under this retention policy.
                    </span>
                  </label>
                  <div className="cw-policy">
                    <span>Policy version 3</span>
                    <p>
                      <a
                        href="#privacy-policy"
                        onClick={(event) => {
                          event.preventDefault();
                          setPolicy("Privacy Policy");
                        }}
                      >
                        Privacy Policy
                      </a>{" "}
                      ·{" "}
                      <a
                        href="#terms"
                        onClick={(event) => {
                          event.preventDefault();
                          setPolicy("Terms");
                        }}
                      >
                        Terms
                      </a>{" "}
                      <small>(links pending legal review)</small>
                    </p>
                    <p>
                      For data requests or consent withdrawal,{" "}
                      <a
                        href="#data-requests"
                        onClick={(event) => {
                          event.preventDefault();
                          setPolicy("Contact your hiring team");
                        }}
                      >
                        contact your hiring team
                      </a>
                      . Deletion and withdrawal instructions are pending legal
                      review.
                    </p>
                  </div>
                </section>
              </div>
            )}
          </div>
        )}
        <footer className="cw-bottom">
          <button
            className="cw-text-button"
            disabled={busy}
            onClick={() =>
              step ? go(step - 1) : router.push("/candidate/dashboard")
            }
          >
            <ArrowLeft size={14} /> Back
          </button>
          <div>
            <p id="continue-help" role="status">
              {hint}
            </p>
            <button
              className={`cw-button ${step === 2 ? "lime" : ""}`}
              aria-describedby="continue-help"
              disabled={
                !interview ||
                busy ||
                (step === DEVICE_STEP
                  ? !setup.ready
                  : step === PROFILE_STEP
                    ? !resumeReady || !projectsReady
                    : !agreed || !ai || !setup.ready)
              }
              onClick={() => void next()}
            >
              {busy
                ? activity === "upload"
                  ? "Reading your resume…"
                  : "Saving…"
                : step === 2
                  ? "Begin interview"
                  : "Continue"}
              <ArrowRight size={16} />
            </button>
          </div>
        </footer>
      </main>
      {policy && (
        <PolicyDialog title={policy} onClose={() => setPolicy(null)} />
      )}
      {setup.fullscreenRequired && !setup.fullscreen && (
        <FullscreenOverlay
          onReturn={() => void setup.enterFullscreen()}
          error={setup.errors.fullscreen}
        />
      )}
    </div>
  );
}
function ArrowUpRightIcon() {
  return <ArrowRight size={14} />;
}
