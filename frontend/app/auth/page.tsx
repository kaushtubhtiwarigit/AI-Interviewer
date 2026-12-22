"use client";
import { Button } from "../button";
import Link from "next/link";
import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { api, apiUrl } from "../api-client";
import { safeDestination, returnKey } from "../return-to";

function SignIn() {
  const params = useSearchParams();
  const router = useRouter();
  const role = params.get("role") === "recruiter" ? "recruiter" : "candidate";
  const token = params.get("invitation");
  const destination = params.get("next");
  const manual = params.get("mode") === "development";
  const redirecting = useRef(false);
  const [development, setDevelopment] = useState(false);
  const [testProviders, setTestProviders] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [googleAvailable, setGoogleAvailable] = useState<boolean | null>(null);
  useEffect(() => {
    if (token) sessionStorage.setItem("invitation", token);
    if (destination)
      sessionStorage.setItem(
        returnKey(role),
        safeDestination(destination, role),
      );
    if (!manual) {
      if (!redirecting.current) {
        redirecting.current = true;
        window.location.replace(apiUrl + "/auth/google?role=" + role);
      }
      return;
    }
    api("/auth/config", role, { timeoutMs: 10000 })
      .then((config) => {
        setDevelopment(config.development);
        setTestProviders(config.development_providers);
        setGoogleAvailable(config.google_sign_in_available);
      })
      .catch((e: Error) => setError(e.message));
  }, [role, token, destination, manual]);
  async function login() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await api("/auth/development", role, {
        method: "POST",
        body: JSON.stringify({ role }),
      });
      const target = safeDestination(
        destination || sessionStorage.getItem(returnKey(role)),
        role,
      );
      sessionStorage.removeItem(returnKey(role));
      router.replace(token ? `/${role}/dashboard` : target);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Sign-in failed");
    } finally {
      setBusy(false);
    }
  }
  if (!manual) {
    return (
      <main className="shell signin">
        <p role="status">Connecting to Google…</p>
        <a href={apiUrl + "/auth/google?role=" + role}>
          Continue to Google
        </a>
      </main>
    );
  }
  return (
    <main className="shell signin">
      <Link className="brand" href="/">
        <b>e</b> elevateBox
      </Link>
      <section className="panel">
        <h1>Welcome to elevateBox</h1>
        <p className="subtitle">Sign in as a {role} to continue.</p>
        {googleAvailable ? (
          <a
            className="button primary"
            href={apiUrl + "/auth/google?role=" + role}
            onClick={(event) => {
              if (busy) event.preventDefault();
            }}
            aria-disabled={busy}
          >
            Continue with Google
          </a>
        ) : (
          <>
            <Button className="button primary" disabled>
              Continue with Google
            </Button>
            <p className="subtitle">
              {googleAvailable === null
                ? "Checking sign-in availability…"
                : "Google sign-in has not been configured for this environment."}
            </p>
          </>
        )}
        {development && (
          <div className="notice">
            <p>
              Development sign-in uses a test account.{" "}
              {testProviders
                ? "Interview providers are test fixtures."
                : "Interview providers are live."}
            </p>
            <Button
              className="button secondary"
              onClick={login}
              disabled={busy}
            >
              {busy ? "Signing in…" : `Use development ${role}`}
            </Button>
          </div>
        )}
        {error && (
          <p role="alert" className="notice">
            {error}
          </p>
        )}
      </section>
    </main>
  );
}
export default function Auth() {
  return (
    <Suspense fallback={<p>Loading sign-in…</p>}>
      <SignIn />
    </Suspense>
  );
}
