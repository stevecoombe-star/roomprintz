import Link from "next/link";
import { vibodeButtonClassName } from "@/components/ui/VibodeButton";

export function MyFurnitureEmptyState() {
  return (
    <section className="mt-4 rounded-2xl border border-dashed border-line bg-canvas-warm p-8 text-center">
      <h2 className="type-dialog-heading text-ink">No furniture saved yet</h2>
      <p className="type-supporting mt-2 text-ink-secondary">
        Save items from the editor to build a reusable furniture library.
      </p>
      <Link
        href="/editor"
        className={`${vibodeButtonClassName({ variant: "outline", size: "standard", className: "mt-5" })} type-button`}
      >
        Open Editor
      </Link>
    </section>
  );
}
