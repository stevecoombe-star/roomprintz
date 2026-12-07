import { Suspense } from "react";
import { MyFurniturePageClient } from "@/components/my-furniture/MyFurniturePageClient";

export default function MyFurnitureRoutePage() {
  return (
    <Suspense
      fallback={
        <main className="scheme-light min-h-screen bg-canvas text-ink">
          <div className="mx-auto max-w-6xl px-4 py-10">
            <div className="type-supporting rounded-xl border border-line bg-canvas-warm p-4 text-ink-secondary">
              Loading My Furniture...
            </div>
          </div>
        </main>
      }
    >
      <MyFurniturePageClient />
    </Suspense>
  );
}
