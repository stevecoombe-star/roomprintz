// app/page.tsx (Landing)
"use client";

import { useState } from "react";
import { AuthPanel } from "@/components/AuthPanel";
import { VibodeWordmark } from "@/components/brand/VibodeWordmark";
import { LatestFurnitureCollectionImportBanner } from "@/components/LatestFurnitureCollectionImportBanner";
import { VibodeButton } from "@/components/ui/VibodeButton";
import { vibodeTypographyVariables } from "@/lib/typography/fonts";

export default function LandingPage() {
  const [selectedPath, setSelectedPath] = useState<"upload" | "product" | "sample" | null>(null);

  const scrollToAuth = (path?: "upload" | "product" | "sample") => {
    if (path) setSelectedPath(path);
    const el = document.getElementById("auth-panel");
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const pathPrompt =
    selectedPath === "upload"
      ? "You picked Upload room. After sign-in, upload a photo of your room to get started."
      : selectedPath === "product"
        ? "You picked Paste product. After sign-in, paste a product link to see it in your room."
        : selectedPath === "sample"
          ? "You picked Try sample room. After sign-in, try a sample room first, then use your own."
          : null;

  return (
    <main className={`scheme-light min-h-screen bg-canvas text-ink flex flex-col ${vibodeTypographyVariables}`}>
      <div className="flex-1">
        <div className="max-w-5xl mx-auto px-4 py-10 md:py-14 space-y-8">
          <section className="space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <VibodeWordmark className="max-md:h-14 md:h-16 w-auto text-ink-secondary" />
              <div className="inline-flex items-center rounded-full border border-ink-secondary bg-canvas-warm px-3 py-1 type-technical-label text-ink-secondary">
                Closed Beta
              </div>
            </div>
            <h1 className="max-md:type-hero-mobile md:type-hero text-balance text-ink">
              See it in your room before you buy.
            </h1>
            <p className="max-md:type-body md:type-body-large text-ink-secondary max-w-2xl">
              Vibode helps you visualize furniture in real rooms in under a minute. Start from your
              own room, a product link, or a sample room to test the workflow.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 pt-1">
              <VibodeButton
                type="button"
                variant="primary"
                size="large"
                className="type-button"
                onClick={() => scrollToAuth()}
              >
                Log in / Create account
              </VibodeButton>
              <p className="type-supporting text-ink-secondary max-w-xs">
                Invite-only beta. Sign in to start designing your first room.
              </p>
            </div>
          </section>

          <LatestFurnitureCollectionImportBanner appearance="retail" typography="vibode" />

          <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <article className="rounded-2xl border border-line bg-canvas-warm p-4 space-y-3">
              <h2 className="type-card-title text-ink">1) Upload room</h2>
              <p className="type-supporting text-ink-secondary">
                Start with a photo of your room and place products where you want them.
              </p>
              <VibodeButton type="button" variant="primary" size="compact" className="type-button-compact" onClick={() => scrollToAuth("upload")}>
                Start with room photo
              </VibodeButton>
            </article>

            <article className="rounded-2xl border border-line bg-canvas-warm p-4 space-y-3">
              <h2 className="type-card-title text-ink">2) Paste a product</h2>
              <p className="type-supporting text-ink-secondary">
                Paste a product link or image to see it instantly in your room before buying.
              </p>
              <VibodeButton type="button" variant="primary" size="compact" className="type-button-compact" onClick={() => scrollToAuth("product")}>
                Start with a product link
              </VibodeButton>
            </article>

            <article className="rounded-2xl border border-line bg-canvas-warm p-4 space-y-3">
              <h2 className="type-card-title text-ink">3) Try sample room</h2>
              <p className="type-supporting text-ink-secondary">
                Run the full flow on a sample room first, then move to your own images.
              </p>
              <VibodeButton type="button" variant="primary" size="compact" className="type-button-compact" onClick={() => scrollToAuth("sample")}>
                Start with sample room
              </VibodeButton>
            </article>
          </section>
        </div>
      </div>

      <section
        id="auth-panel"
        className="border-t border-line bg-canvas-warm"
      >
        <div className="max-w-3xl mx-auto px-4 py-6">
          <h2 className="type-section-heading mb-1 text-ink">
            Log in or create your Vibode account
          </h2>
          <p className="type-supporting text-ink-secondary mb-3">
            Use your email and password to access Vibode. After sign-in, you&apos;ll be sent directly
            to the editor workspace.
          </p>
          {pathPrompt ? (
            <p className="type-supporting text-ink-secondary mb-3 rounded-md border border-line bg-canvas px-2 py-1.5">
              {pathPrompt}
            </p>
          ) : null}
          <AuthPanel redirectToAppOnAuth appearance="retail" typography="vibode" />
        </div>
      </section>

      <footer className="border-t border-line py-3 type-supporting text-ink-secondary bg-canvas">
        <div className="max-w-5xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>© {new Date().getFullYear()} Vibode. All rights reserved.</span>
          <span>Private beta.</span>
        </div>
      </footer>
    </main>
  );
}
