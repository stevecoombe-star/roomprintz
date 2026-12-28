import type { ReactNode } from "react";
import { SignOutButton } from "@/components/auth/SignOutButton";
import { VibodeWordmark } from "@/components/brand/VibodeWordmark";
import { vibodeButtonClassName } from "@/components/ui/VibodeButton";

type MyFurnitureHeaderProps = {
  onReturnToCanvas: () => void;
  onRefresh: () => void;
  isRefreshing: boolean;
  onAddItem: () => void;
  tokenBadge?: ReactNode;
};

export function MyFurnitureHeader({
  onReturnToCanvas,
  onRefresh,
  isRefreshing,
  onAddItem,
  tokenBadge,
}: MyFurnitureHeaderProps) {
  return (
    <header className="rounded-2xl border border-line bg-canvas-warm p-4">
      <VibodeWordmark className="mb-2 h-8 w-auto text-ink-secondary" />
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <button
            type="button"
            onClick={onReturnToCanvas}
            className={`${vibodeButtonClassName({ variant: "outline", size: "standard", className: "gap-1" })} type-button`}
          >
            <svg
              viewBox="0 0 20 20"
              fill="none"
              aria-hidden="true"
              className="h-3.5 w-3.5"
            >
              <path
                d="M11.75 4.5L6.25 10L11.75 15.5M6.5 10H16"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            Return to Canvas
          </button>
          <h1 className="type-page-heading mt-3 text-ink">My Furniture</h1>
          <p className="type-supporting mt-1 text-ink-secondary">Your saved items, ready to reuse instantly.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {tokenBadge}
          <button
            type="button"
            onClick={onAddItem}
            className={`${vibodeButtonClassName({ variant: "secondary", size: "standard" })} type-button`}
          >
            Add item
          </button>
          <button
            type="button"
            onClick={onRefresh}
            disabled={isRefreshing}
            className={`${vibodeButtonClassName({ variant: "outline", size: "standard" })} type-button`}
          >
            {isRefreshing ? "Refreshing..." : "Refresh"}
          </button>
          <SignOutButton className={`${vibodeButtonClassName({ variant: "outline", size: "standard" })} type-button`} />
        </div>
      </div>
    </header>
  );
}
