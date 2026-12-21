import { Info } from "lucide-react";

interface FreshnessBannerProps {
  modelVersion?: string | null;
}

export function FreshnessBanner({ modelVersion }: FreshnessBannerProps) {
  return (
    <div
      className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 border-b border-white/15 bg-[#14110d]/70 px-4 py-2 text-center text-[12px] leading-snug text-[#f4f1ec]/90 backdrop-blur-md"
      role="note"
      title={modelVersion ? `Model version: ${modelVersion}` : undefined}
    >
      <Info className="h-3.5 w-3.5 shrink-0 text-[var(--accent-peach)]" aria-hidden="true" />
      <span>
        Based on historical asking prices · No verified listing dates · Not current 2026 market prices or registered sales.
      </span>
    </div>
  );
}
