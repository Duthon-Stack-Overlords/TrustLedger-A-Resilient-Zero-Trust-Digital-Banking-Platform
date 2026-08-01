"use client";

import { signIn } from "next-auth/react";
import type { ReactNode } from "react";

export function SignInButton({
  className,
  children,
}: {
  className?: string;
  children?: ReactNode;
}) {
  return (
    <button
      className={
        className ??
        "w-full rounded-lg bg-brand-500 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-brand-600"
      }
      onClick={() => signIn("keycloak")}
    >
      {children ?? "Verify & Sign In"}
    </button>
  );
}
