// Authenticated candidate content is intentionally gated by the session guard.
export const instant = false;
import { Suspense } from "react";
import VoiceRoom from "../../../voice-room";
export default function Room() {
  return (
    <Suspense fallback={<p>Preparing interview room…</p>}>
      <VoiceRoom />
    </Suspense>
  );
}
