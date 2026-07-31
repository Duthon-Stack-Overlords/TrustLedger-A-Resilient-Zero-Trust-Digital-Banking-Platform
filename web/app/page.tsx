import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { SignInButton } from "./sign-in-button";

export default async function Home() {
  const session = await getServerSession(authOptions);

  if (session) {
    redirect("/dashboard");
  }

  return (
    <main className="signin">
      <div className="card">
        <span className="badge">TrustLedger</span>
        <h1>Every request re-verified.</h1>
        <p className="subtitle">No single key.</p>
        <p className="body">
          Sign in with your password and a one-time code from your
          authenticator app. There is no master key that unlocks everything
          &mdash; every request, from every device, is checked on its own.
        </p>
        <SignInButton />
      </div>
    </main>
  );
}
