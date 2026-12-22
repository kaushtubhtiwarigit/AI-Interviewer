"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { api, ApiError } from "./api-client";
import { Button } from "./button";
import { loginDestination, returnKey, safeDestination } from "./return-to";
type WorkspaceSession = { name: string; email: string; development: boolean; signingOut: boolean; logout: () => Promise<void> };
const WorkspaceSessionContext = createContext<WorkspaceSession | null>(null);
export const useWorkspaceSession = () => useContext(WorkspaceSessionContext);
export default function WorkspaceAccess({
  role,
  children,
  chrome = true,
}: {
  role: "candidate" | "recruiter";
  children: React.ReactNode;
  chrome?: boolean;
}) {
  const [ready, setReady] = useState(false);
  const [verifiedPath, setVerifiedPath] = useState("");
  const [development, setDevelopment] = useState(false);
  const [testProviders, setTestProviders] = useState(false);
  const [error, setError] = useState("");
  const [signingOut, setSigningOut] = useState(false);
  const [account, setAccount] = useState({name: "", email: ""});
  const sessionRequest = useRef(0);
  const router = useRouter();
  const pathname = usePathname();
  const showWorkspace = ready && verifiedPath === pathname;
  const checkSession = useCallback(() => {
    const requestId = ++sessionRequest.current;
    return api("/auth/me", role, { timeoutMs: 10000 })
      .then(async (me) => {
        if (requestId !== sessionRequest.current) return;
        setError("");
        if (me.role !== role) {
          router.replace(loginDestination(role, window.location.pathname));
          return;
        }
        setDevelopment(me.development);
        setAccount({name: me.name || "", email: me.email || ""});
        setTestProviders(me.development_providers);
        const token = sessionStorage.getItem("invitation");
        if (role === "candidate" && token) {
          const result = await api("/invitations/redeem", role, {
            method: "POST",
            body: JSON.stringify({ token }),
          });
          if (requestId !== sessionRequest.current) return;
          sessionStorage.removeItem("invitation");
          sessionStorage.removeItem(returnKey(role));
          setReady(true);
          setVerifiedPath(pathname);
          router.replace(`/candidate/interview/${result.interview_id}/setup`);
          return;
        }
        const intended = sessionStorage.getItem(returnKey(role));
        sessionStorage.removeItem(returnKey(role));
        setReady(true);
        setVerifiedPath(pathname);
        if (intended) router.replace(safeDestination(intended, role));
      })
      .catch((e: Error) => {
        if (requestId !== sessionRequest.current) return;
        setError(e.message);
        if (e instanceof ApiError && (e.status === 401 || e.status === 403)) {
          router.replace(loginDestination(role, window.location.pathname));
        }
      });
  }, [role, router, pathname]);
  const invalidateSession = useCallback(() => {
    sessionRequest.current++;
  }, []);
  useEffect(() => {
    void checkSession();
    return invalidateSession;
  }, [checkSession, invalidateSession]);
  async function logout() {
    if (signingOut) return;
    setSigningOut(true);
    setError("");
    try {
      await api("/auth/logout", role, { method: "POST", timeoutMs: 10000 });
      router.replace("/");
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Could not sign out. Please try again.",
      );
    } finally {
      setSigningOut(false);
    }
  }
  return (
    <>
      {!showWorkspace && (
        <main className="shell">
          <p role={error ? "alert" : "status"}>
            {error || "Checking your session…"}
          </p>
          {error && (
            <div className="actions">
              <Button
                variant="primary"
                onClick={() => {
                  setError("");
                  void checkSession();
                }}
              >
                Retry connection
              </Button>
              <Button
                variant="secondary"
                onClick={logout}
                disabled={signingOut}
              >
                Sign out
              </Button>
            </div>
          )}
        </main>
      )}
      {showWorkspace && (
        <div>
          {error && (
            <p className="notice" role="alert">
              {error}
            </p>
          )}
          {chrome && development && !pathname?.endsWith("/room") && (
            <div className="development-bar">
              Development environment ·{" "}
              {testProviders
                ? "Test interview providers"
                : "Live interview providers"}{" "}
              <button type="button" onClick={logout} disabled={signingOut}>
                {signingOut ? "Signing out..." : "Sign out"}
              </button>
            </div>
          )}
          {chrome && !development && !pathname?.endsWith("/room") && (
            <div className="account-bar">
              <button
                type="button"
                className="logout"
                onClick={logout}
                disabled={signingOut}
              >
                {signingOut ? "Signing out..." : "Sign out"}
              </button>
            </div>
          )}
          <WorkspaceSessionContext.Provider value={{...account, development, signingOut, logout}}>
            {children}
          </WorkspaceSessionContext.Provider>
        </div>
      )}
    </>
  );
}
