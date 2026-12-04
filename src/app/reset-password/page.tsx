import { cookies } from "next/headers";
import { RECOVERY_COOKIE } from "@/lib/server/recovery-cookie";
import { ResetPasswordForm } from "./ResetPasswordForm";

export const metadata = { title: "Set New Password | Sojar Solutions" };

// Only a browser that just opened a password-reset link may see the form: the same check
// updateUserPassword makes, so an expired link shows "request a new one" up front.
export default async function ResetPasswordPage() {
  const allowed = (await cookies()).get(RECOVERY_COOKIE)?.value === "1";
  return <ResetPasswordForm allowed={allowed} />;
}
