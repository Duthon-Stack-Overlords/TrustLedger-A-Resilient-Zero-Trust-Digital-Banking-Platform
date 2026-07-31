"use client";

import { signIn } from "next-auth/react";

export function SignInButton() {
  return (
    <button className="primary-btn" onClick={() => signIn("keycloak")}>
      Verify &amp; Sign In
    </button>
  );
}
