import { redirect } from "next/navigation";
import { getSessionActor } from "@/modules/auth/rbac";
import { LoginForm } from "@/components/auth/login-form";

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams?: { error?: string };
}) {
  const actor = await getSessionActor();
  if (actor) {
    redirect("/dashboard");
  }

  const googleEnabled = Boolean(
    process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
  );

  const initialError =
    searchParams?.error === "AccessDenied"
      ? "Google account is not provisioned as an active employee in Nexus HRMS."
      : searchParams?.error
      ? "Authentication failed. Please check your credentials."
      : undefined;

  return <LoginForm googleEnabled={googleEnabled} initialError={initialError} />;
}
