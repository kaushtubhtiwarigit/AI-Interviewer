import { Suspense } from "react";
import ReportView from "../../report";
export default function Report() {
  return (
    <Suspense fallback={<p>Loading evaluation…</p>}>
      <ReportView />
    </Suspense>
  );
}
