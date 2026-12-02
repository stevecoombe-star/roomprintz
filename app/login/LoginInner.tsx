"use client";

import { AuthPanel } from "@/components/AuthPanel";
import { VibodeWordmark } from "@/components/brand/VibodeWordmark";
import { useSupabaseUser } from "@/lib/useSupabaseUser";
import { vibodeTypographyVariables } from "@/lib/typography/fonts";
import { useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";

const DEFAULT_LOGIN_REDIRECT = "/editor";

function sanitizeNextPath(rawNext: string | null): string {
  if (!rawNext) return DEFAULT_LOGIN_REDIRECT;
  const candidate = rawNext.trim();
  if (!candidate.startsWith("/")) return DEFAULT_LOGIN_REDIRECT;
  if (candidate.startsWith("//")) return DEFAULT_LOGIN_REDIRECT;

  try {
    const parsed = new URL(candidate, "http://localhost");
    if (parsed.origin !== "http://localhost") return DEFAULT_LOGIN_REDIRECT;
    if (!parsed.pathname.startsWith("/")) return DEFAULT_LOGIN_REDIRECT;
    return `${parsed.pathname}${parsed.search}`;
  } catch {
    return DEFAULT_LOGIN_REDIRECT;
  }
}

export default function LoginInner() {
  const { user, loading } = useSupabaseUser();
  const router = useRouter();
  const sp = useSearchParams();

  // Optional: allow redirect back to where user came from
  const next = sanitizeNextPath(sp.get("next"));

  useEffect(() => {
    if (loading) return;
    if (user) router.replace(next);
  }, [loading, user, router, next]);

  return (
    <main className={`scheme-light min-h-screen bg-canvas text-ink flex items-center justify-center px-4 ${vibodeTypographyVariables}`}>
      <div className="w-full max-w-2xl">
        <VibodeWordmark className="mb-4 max-md:h-14 md:h-16 w-auto text-ink-secondary" />
        <h1 className="type-page-heading mb-2 text-ink">Log in to Vibode</h1>
        <p className="type-supporting text-ink-secondary mb-3">
          Use your Vibode account email and password. After login, you&apos;ll be sent to your
          workspace.
        </p>

        <AuthPanel appearance="retail" typography="vibode" />

        <p className="type-supporting text-ink-secondary mt-2">
          Redirect after login: <span className="text-ink">{next}</span>
        </p>
      </div>
    </main>
  );
}
