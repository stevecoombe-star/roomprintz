"use client";

import { useEffect, useLayoutEffect, useState } from "react";
import { createPortal } from "react-dom";

import { vibodeButtonClassName } from "@/components/ui/VibodeButton";
import type { CleanupReviewMode } from "@/lib/vibode-stage/remove-cleanup-generation-ui";
import { CLEANUP_HISTORY_LABEL, CLEANUP_HISTORY_NOTE } from "@/lib/vibode-stage/remove-cleanup-history-ui";
import {
  cleanupReviewSources,
  type CleanupCandidatePhase,
} from "@/lib/vibode-stage/remove-cleanup-review";

function reviewOutlineClass(selected = false, className?: string): string {
  return `${vibodeButtonClassName({ variant: "outline", size: "compact", selected, className })} type-button-compact`;
}

function reviewSecondaryClass(className?: string): string {
  return `${vibodeButtonClassName({ variant: "secondary", size: "compact", className })} type-button-compact`;
}

export function RemoveCleanupReviewViewer({
  open,
  mode,
  originalSrc,
  candidateUrl,
  candidatePhase,
  candidateError,
  onMode,
  onReload,
  onClose,
  accepted,
  confirming,
  accepting,
  onBeginAccept,
  onConfirmAccept,
  onCancelAccept,
}: {
  open: boolean;
  mode: CleanupReviewMode;
  originalSrc: string;
  candidateUrl: string | null;
  candidatePhase: CleanupCandidatePhase;
  candidateError: string | null;
  onMode: (mode: CleanupReviewMode) => void;
  onReload: () => void;
  onClose: () => void;
  accepted: boolean;
  confirming: boolean;
  accepting: boolean;
  onBeginAccept: () => void;
  onConfirmAccept: () => void;
  onCancelAccept: () => void;
}) {
  const [portalFonts, setPortalFonts] = useState("");
  useLayoutEffect(() => {
    let cancelled = false;
    void import("@/lib/typography/fonts")
      .then((fonts) => {
        if (!cancelled) setPortalFonts(fonts.vibodeTypographyVariables);
      })
      .catch(() => {
        if (!cancelled) setPortalFonts("");
      });
    return () => {
      cancelled = true;
    };
  }, []);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;
  const frames = cleanupReviewSources(mode);

  return createPortal(
    <div
      role="dialog"
      aria-label="Clean Up review"
      data-remove-cleanup-review="viewer"
      className={`${portalFonts} fixed left-4 top-16 z-[80] flex h-[min(760px,calc(100vh-8rem))] w-[min(980px,calc(100vw-22rem))] max-w-6xl flex-col overflow-hidden rounded-lg border border-line bg-canvas text-ink shadow-xl`}
    >
        <div className="flex items-center justify-between gap-3 border-b border-line bg-canvas px-4 py-3">
          <div className="flex gap-1" role="group" aria-label="Clean Up review mode">
            {(["original", "candidate", "compare"] as const).map((next) => (
              <button
                key={next}
                type="button"
                aria-pressed={mode === next}
                onClick={() => onMode(next)}
                className={reviewOutlineClass(mode === next)}
              >
                {next === "original" ? "Original" : next === "candidate" ? "Candidate" : "Compare"}
              </button>
            ))}
          </div>
          <button
            type="button"
            data-remove-cleanup-review="close"
            onClick={onClose}
            className={reviewOutlineClass()}
          >
            Close
          </button>
        </div>
        <div className={`grid h-full min-h-0 flex-1 grid-rows-1 gap-3 overflow-auto bg-canvas-warm p-4 ${frames.length > 1 ? "md:grid-cols-2" : "grid-cols-1"}`}>
          {frames.map((frame) => {
            const src = frame === "original" ? originalSrc : candidateUrl;
            return (
              <ReviewFrame
                key={`${frame}:${src ?? ""}`}
                label={frame === "original" ? "Original" : "Candidate"}
                src={src}
                phase={frame === "candidate" ? candidatePhase : "ready"}
                error={frame === "candidate" ? candidateError : null}
                onReload={onReload}
              />
            );
          })}
        </div>
        <div className="border-t border-line bg-canvas px-4 py-3">
          <AcceptHistoryControls
            accepted={accepted}
            confirming={confirming}
            accepting={accepting}
            onBeginAccept={onBeginAccept}
            onConfirmAccept={onConfirmAccept}
            onCancelAccept={onCancelAccept}
          />
          <p className="type-supporting mt-2 text-ink-secondary">This review leaves the room view unchanged.</p>
        </div>
    </div>,
    document.body,
  );
}

export function AcceptHistoryControls({
  accepted,
  confirming,
  accepting,
  onBeginAccept,
  onConfirmAccept,
  onCancelAccept,
}: {
  accepted: boolean;
  confirming: boolean;
  accepting: boolean;
  onBeginAccept: () => void;
  onConfirmAccept: () => void;
  onCancelAccept: () => void;
}) {
  if (accepted) {
    return <p className="type-supporting text-ink">Saved to Image History as {CLEANUP_HISTORY_LABEL}.</p>;
  }
  if (confirming) {
    return (
      <div data-remove-cleanup-generation="accept-confirm">
        <p className="type-supporting text-ink">{CLEANUP_HISTORY_NOTE}</p>
        <div className="mt-2 flex gap-1">
          <button type="button" data-remove-cleanup-generation="accept-submit" disabled={accepting} onClick={onConfirmAccept} className={reviewSecondaryClass()}>
            Save to History
          </button>
          <button type="button" disabled={accepting} onClick={onCancelAccept} className={reviewOutlineClass()}>
            Cancel
          </button>
        </div>
      </div>
    );
  }
  return (
    <button type="button" data-remove-cleanup-generation="accept" disabled={accepting} onClick={onBeginAccept} className={reviewSecondaryClass()}>
      Accept into History
    </button>
  );
}

function ReviewFrame({
  label,
  src,
  phase,
  error,
  onReload,
}: {
  label: string;
  src: string | null;
  phase: CleanupCandidatePhase;
  error: string | null;
  onReload: () => void;
}) {
  const [imageFailed, setImageFailed] = useState(false);
  const candidate = label !== "Original";
  const showImage = Boolean(src) && phase === "ready" && !imageFailed;
  return (
    <figure className="flex h-full min-h-0 min-w-0 flex-col" data-remove-cleanup-review={candidate ? "frame-candidate" : "frame-original"}>
      <figcaption className="type-supporting mb-2 text-ink">{label}</figcaption>
      <div className="flex min-h-0 flex-1 items-center justify-center overflow-hidden rounded-md bg-neutral-900">
        {showImage ? (
          // eslint-disable-next-line @next/next/no-img-element -- admin review bytes stay on their existing authenticated routes
          <img
            alt={candidate ? "Clean Up candidate" : "Original room"}
            src={src ?? undefined}
            onError={() => setImageFailed(true)}
            className="max-h-full max-w-full object-contain"
          />
        ) : (
          <div className="px-4 text-center text-xs leading-relaxed text-neutral-400">
            {phase === "error" || imageFailed ? (
              <>
                <p>{error ?? (candidate ? "Clean Up candidate could not be loaded." : "Original room could not be loaded.")}</p>
                {candidate ? (
                  <button type="button" onClick={onReload} className={reviewOutlineClass(false, "mt-3")}>
                    Load again
                  </button>
                ) : null}
              </>
            ) : (
              <p>{candidate ? "Loading candidate…" : "Loading original…"}</p>
            )}
          </div>
        )}
      </div>
    </figure>
  );
}
