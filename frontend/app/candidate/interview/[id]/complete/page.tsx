// Authenticated candidate content is intentionally gated by the session guard.
export const instant = false;
import { redirect } from "next/navigation";

export default function Complete() {
  redirect("/candidate/dashboard");
}
