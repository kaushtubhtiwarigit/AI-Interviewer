"use client";
import Link from "next/link";
import { ChevronDown, LogOut } from "lucide-react";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useWorkspaceSession } from "../workspace-access";

export function useRecruiterClock() {
  const [now,setNow] = useState(() => Date.now());
  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(interval);
  }, []);
  return now;
}

export function WalkBrand({home = "/recruiter/dashboard"}: {home?: string}) {
  return <Link href={home} className="rw-brand" aria-label="Elevate Walk home">
    <span className="rw-brand-mark" aria-hidden="true"><i/><i/><i/></span>
    <span>Elevate Walk</span>
  </Link>;
}

export function RecruiterAccount({sidebar = false}: {sidebar?: boolean}) {
  const session = useWorkspaceSession();
  return <details className={`rw-account ${sidebar ? "rw-account-sidebar" : ""}`}>
    <summary>
      <span className="rw-avatar rw-avatar-lime">{(session?.name || "Recruiter").slice(0, 1).toUpperCase()}</span>
      <span className="rw-account-copy"><strong>{session?.name && !session.name.startsWith("Development") ? session.name : "Recruiter"}</strong><small>Hiring team</small></span>
      {session?.development && process.env.NODE_ENV !== "production" && <span className="rw-dev-badge">DEV</span>}
      <ChevronDown size={14}/>
    </summary>
    <div className="rw-account-menu">
      {session?.email && <span>{session.email}</span>}
      <button type="button" onClick={() => void session?.logout()} disabled={session?.signingOut}><LogOut size={15}/>{session?.signingOut ? "Signing out…" : "Sign out"}</button>
    </div>
  </details>;
}

export function RecruiterTopbar() {
  return <header className="rw-topbar"><WalkBrand/><span className="rw-workspace-label">Recruiter workspace</span><RecruiterAccount/></header>;
}

export function RecruiterRouteChrome({children}: {children: React.ReactNode}) {
  const path = usePathname();
  return path.startsWith("/recruiter/reports/") ? <div className="rw-report-chrome"><RecruiterTopbar/>{children}</div> : children;
}
