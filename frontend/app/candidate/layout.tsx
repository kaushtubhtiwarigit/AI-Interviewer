import WorkspaceAccess from "../workspace-access";
import { Suspense } from "react";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/space-grotesk/500.css";
import "./candidate.css";
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense
      fallback={
        <main className="shell">
          <p role="status">Checking your session…</p>
        </main>
      }
    >
      <WorkspaceAccess role="candidate" chrome={false}>
        {children}
      </WorkspaceAccess>
    </Suspense>
  );
}
