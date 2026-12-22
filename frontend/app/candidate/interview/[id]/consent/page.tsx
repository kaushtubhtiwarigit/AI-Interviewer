// Authenticated candidate content is intentionally gated by the session guard.
export const instant = false;
import Preparation from "../../../preparation";
import { Suspense } from "react";
export default function Consent() {
  return (
    <Suspense fallback={<p>Loading interview…</p>}>
      <Preparation />
    </Suspense>
  );
}
