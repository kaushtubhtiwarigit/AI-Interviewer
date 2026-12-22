"use client";
import Link from "next/link";
import { Check, ChevronDown, LogOut, Maximize } from "lucide-react";
import { useWorkspaceSession } from "../workspace-access";
import { useEffect, useRef } from "react";
export const steps = ["About you", "Check your setup", "Before we begin"];
export function PolicyDialog({
  title,
  onClose,
}: {
  title: string;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  return (
    <dialog
      ref={dialog}
      className="cw-policy-dialog"
      onCancel={onClose}
      onClose={onClose}
    >
      <h2>{title}</h2>
      <p>
        This information is pending legal review. Contact the hiring team that
        invited you for the current policy, consent withdrawal, or a data
        deletion request.
      </p>
      <button className="cw-button" onClick={onClose} autoFocus>
        Close
      </button>
    </dialog>
  );
}
export function CandidateNav({ step }: { step?: number }) {
  const session = useWorkspaceSession();
  return (
    <nav className="cw-nav">
      <Link href="/candidate/dashboard" className="cw-brand">
        <b>e</b> elevateBox<span className="cw-brand-dot">®</span>
      </Link>
      {step !== undefined && (
        <ol className="cw-stepper" aria-label="Preparation progress">
          {steps.map((title, i) => (
            <li
              key={title}
              className={i === step ? "current" : i < step ? "done" : ""}
              aria-current={i === step ? "step" : undefined}
            >
              <span>{i < step ? <Check size={13} /> : i + 1}</span>
              {title}
            </li>
          ))}
        </ol>
      )}
      <details className="cw-account">
        <summary>
          <span className="cw-avatar">
            {(session?.name || "Candidate")
              .split(/\s+/)
              .slice(0, 2)
              .map((n) => n[0])
              .join("")}
          </span>
          <span>
            {session?.name || "Candidate"}
            <small>Candidate{session?.development && " · dev"}</small>
          </span>
          <ChevronDown size={14} />
        </summary>
        <div>
          <button
            disabled={session?.signingOut}
            onClick={() => void session?.logout()}
          >
            <LogOut size={14} />
            {session?.signingOut ? "Signing out…" : "Sign out"}
          </button>
        </div>
      </details>
    </nav>
  );
}
export function FullscreenOverlay({
  onReturn,
  error,
}: {
  onReturn: () => void;
  error?: string;
}) {
  const returnButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    returnButton.current?.focus();
    const keepFocus = (event: KeyboardEvent) => {
      if (event.key === "Tab") {
        event.preventDefault();
        returnButton.current?.focus();
      }
      if (event.key === "Escape") event.preventDefault();
    };
    document.addEventListener("keydown", keepFocus, true);
    return () => {
      document.removeEventListener("keydown", keepFocus, true);
      previous?.focus();
    };
  }, []);
  return (
    <div
      className="cw-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="fullscreen-heading"
    >
      <div className="cw-card">
        <Maximize size={30} />
        <h2 id="fullscreen-heading">
          Please return to full screen to continue
        </h2>
        <p>Your progress is safe. Return when you’re ready.</p>
        {error && <p role="alert">{error}</p>}
        <button ref={returnButton} className="cw-button" onClick={onReturn}>
          Return to full screen <Maximize size={15} />
        </button>
      </div>
    </div>
  );
}
