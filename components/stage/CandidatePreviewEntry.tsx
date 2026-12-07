"use client";

import { useEffect, useState } from "react";

import { vibodeButtonClassName } from "@/components/ui/VibodeButton";
import {
  candidatePreviewVisible,
  requestCandidatePreview,
} from "@/lib/vibode-furniture/generator/candidate-preview";
import type { GlbPreviewRequest } from "@/lib/vibode-furniture/generator/preview";

const FIELD =
  "type-input mt-1 w-full min-w-0 rounded-md border border-line bg-canvas px-2 py-1.5 text-ink outline-none focus:border-ink-secondary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:cursor-not-allowed disabled:opacity-50";

export function CandidatePreviewEntry({
  onOpenPreview,
}: {
  onOpenPreview: (request: GlbPreviewRequest) => void;
}) {
  const [admin, setAdmin] = useState<boolean | null>(null);
  const [jobId, setJobId] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const response = await fetch("/api/auth/admin-access", { method: "POST" });
        const payload = await response.json().catch(() => null) as { isAdmin?: unknown } | null;
        if (!cancelled) setAdmin(payload?.isAdmin === true);
      } catch {
        if (!cancelled) setAdmin(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (!candidatePreviewVisible(admin)) return null;

  async function openOwnedCandidate() {
    setPending(true);
    setMessage(null);
    try {
      const token = await readOwnerAccessToken();
      if (!token) {
        setMessage("Sign in again to preview this model.");
        return;
      }
      const result = await requestCandidatePreview({ jobId, token });
      if (!result.ok) {
        setMessage(result.message);
        return;
      }
      onOpenPreview({
        kind: "candidate",
        label: "Generated model",
        url: result.previewUrl,
        jobId: jobId.trim(),
      });
    } finally {
      setPending(false);
    }
  }

  return (
    <form
      className="mt-3 border-t border-line pt-3"
      data-candidate-preview="job"
      onSubmit={(event) => {
        event.preventDefault();
        void openOwnedCandidate();
      }}
    >
      <div className="type-supporting font-medium text-ink-secondary">
        Preview a generated model
      </div>
      <p className="type-supporting mt-1 text-ink-secondary">
        Opens a private model you own. It does not save the model, change it, or start a new generation.
      </p>
      <label className="type-input-label mt-2 block text-ink-secondary">
        Job ID
        <input
          value={jobId}
          onChange={(event) => setJobId(event.target.value)}
          autoComplete="off"
          spellCheck={false}
          inputMode="text"
          className={FIELD}
        />
      </label>
      <button
        type="submit"
        disabled={pending}
        className={`${vibodeButtonClassName({ variant: "outline", size: "compact", className: "mt-2" })} type-button-compact`}
      >
        {pending ? "Opening…" : "Preview"}
      </button>
      {message ? (
        <p role="alert" className="type-supporting mt-2 text-amber-800">{message}</p>
      ) : null}
    </form>
  );
}

async function readOwnerAccessToken(): Promise<string | null> {
  const browser = await import("@/src/lib/supabaseBrowser");
  return browser.getSupabaseBrowserAccessToken();
}
