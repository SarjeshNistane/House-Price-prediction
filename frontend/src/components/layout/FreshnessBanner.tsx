import { Info } from "lucide-react";

interface FreshnessBannerProps {
  modelVersion?: string | null;
}

export function FreshnessBanner({ modelVersion }: FreshnessBannerProps) {
  return (
    <div
      className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 border-b border-[var(--border-subtle)] bg-[var(--surface-cream)] px-4 py-2 text-center text-[11.5px] leading-snug text-[var(--ink-secondary)]"
      role="note"
    >
      <Info className="h-3.5 w-3.5 shrink-0 text-[var(--semantic-warn)]" aria-hidden="true" />
      <span>
        Historical asking-price model{" "}
        <span className="font-medium text-[var(--ink-primary)]">
          ({modelVersion ?? "v1.0.0-conformal"})
        </span>{" "}
        · No verified listing dates · Not current 2026 market prices or registered transactions.
      </span>
    </div>
  );
}
