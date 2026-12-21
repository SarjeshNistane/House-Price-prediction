import { AlertCircle, AlertTriangle, Info, ShieldAlert } from "lucide-react";
import type { SupportedCity, WarningSummary } from "../../types/api";

interface WarningPanelProps {
  city: SupportedCity;
  warnings: WarningSummary;
}

const BUCKET_META = [
  { key: "invalid_input" as const, title: "Invalid Input", icon: AlertCircle, tone: "border-[var(--semantic-err)]/40 bg-[#FDF2F2] text-[#7A201D]" },
  { key: "unsupported_category" as const, title: "Unsupported / Unseen Category", icon: ShieldAlert, tone: "border-[var(--semantic-warn)]/40 bg-[#FDF4EA] text-[#7C4711]" },
  { key: "unseen_combination" as const, title: "Unseen Feature Combination", icon: AlertTriangle, tone: "border-[var(--semantic-warn)]/40 bg-[#FDF4EA] text-[#7C4711]" },
  { key: "out_of_range_numeric" as const, title: "Out-of-Training-Range Value", icon: AlertTriangle, tone: "border-[var(--semantic-warn)]/40 bg-[#FDF4EA] text-[#7C4711]" },
  { key: "high_uncertainty_warning" as const, title: "High-Uncertainty Warning", icon: Info, tone: "border-[var(--border-subtle)] bg-[var(--surface-cream)] text-[var(--ink-secondary)]" },
];

export function WarningPanel({ city, warnings }: WarningPanelProps) {
  const isMumbai = city === "Mumbai";
  const isNagpur = city === "Nagpur";

  return (
    <div className="space-y-2.5" aria-live="polite">
      {/* City-specific disclosure (always shown honestly!) */}
      <div
        className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-[12.5px] leading-snug ${
          isMumbai || isNagpur
            ? "border-[var(--semantic-warn)]/45 bg-[#FDF4EA] text-[#743F0E]"
            : "border-[var(--border-subtle)] bg-[var(--surface-cream)] text-[var(--ink-secondary)]"
        }`}
        role={isMumbai || isNagpur ? "alert" : "note"}
      >
        {isMumbai || isNagpur ? (
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--semantic-warn)]" aria-hidden="true" />
        ) : (
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--semantic-pos)]" aria-hidden="true" />
        )}
        <div>
          <span className="font-semibold text-[var(--ink-primary)]">
            {city} Coverage Evidence:{" "}
          </span>
          <span>{warnings.city_uncertainty_notice}</span>
        </div>
      </div>

      {/* Extrapolation & validation warning buckets */}
      {BUCKET_META.map(({ key, title, icon: Icon, tone }) => {
        const items = warnings[key];
        if (!items || items.length === 0) return null;
        return (
          <div key={key} className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-[12px] ${tone}`} role="alert">
            <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div>
              <div className="font-semibold">{title}</div>
              <ul className="mt-0.5 list-disc pl-4 space-y-0.5">
                {items.map((msg, i) => (
                  <li key={i}>{msg}</li>
                ))}
              </ul>
            </div>
          </div>
        );
      })}
    </div>
  );
}
