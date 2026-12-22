import WorkspaceAccess from "../workspace-access";
import { Suspense } from "react";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/space-grotesk/500.css";
import "@fontsource/space-grotesk/600.css";
import "./recruiter.css";
import { RecruiterRouteChrome } from "./recruiter-ui";
export const metadata = {title: "Elevate Walk | Recruiter workspace"};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense
      fallback={
        <main className="shell">
          <p role="status">Checking your session…</p>
        </main>
      }
    >
      <WorkspaceAccess role="recruiter" chrome={false}><RecruiterRouteChrome>{children}</RecruiterRouteChrome></WorkspaceAccess>
    </Suspense>
  );
}
