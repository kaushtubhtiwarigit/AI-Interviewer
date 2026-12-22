import CandidateDashboard from "./dashboard";

// The session guard intentionally waits for client authentication.
export const instant = false;
export default function Page() {
  return <CandidateDashboard />;
}
