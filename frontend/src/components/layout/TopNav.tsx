import { useState } from "react";
import { Menu, X, FileSpreadsheet } from "lucide-react";
import type { HealthResponse } from "../../types/api";

interface TopNavProps {
  health: HealthResponse | null;
  apiOffline: boolean;
  healthRetrying?: boolean;
  onRetryHealth?: () => void;
  activeSection: string;
  onSelectSection: (sectionId: string) => void;
  onOpenBatch?: () => void;
}

const NAV_ITEMS = [
  { id: "estimate", label: "Estimate" },
  { id: "explain", label: "Explain" },
  { id: "markets", label: "Markets" },
  { id: "performance", label: "Performance" },
  { id: "methodology", label: "Methodology" },
];

export function TopNav({
  health,
  apiOffline,
  healthRetrying = false,
  onRetryHealth,
  activeSection,
  onSelectSection,
  onOpenBatch,
}: TopNavProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const isReady = Boolean(health?.full_prediction_service_ready) && !apiOffline;
  const isReachableUnready = Boolean(health) && !health?.full_prediction_service_ready;
  const statusLabel = isReachableUnready
    ? "API Reachable · Model Unavailable"
    : apiOffline
      ? "API Unreachable"
      : isReady
        ? `API Ready · ${health?.model_version ?? ""}`
        : "Model Loading";

  return (
    <header className="sticky top-0 z-40 border-b border-white/40 bg-white/75 backdrop-blur-xl shadow-[0_6px_24px_rgba(15,12,9,0.08)]">
      <div className="mx-auto flex h-[72px] w-full max-w-[1440px] items-center justify-between px-4 sm:px-6 lg:px-10">
      {/* Brand mark & wordmark */}
      <a
        href="#estimate"
        onClick={(e) => {
          e.preventDefault();
          onSelectSection("estimate");
        }}
        className="flex items-center gap-2.5 text-[var(--ink-primary)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-peach)] rounded-lg"
      >
        <svg
          width="30"
          height="30"
          viewBox="0 0 32 32"
          fill="none"
          aria-hidden="true"
          className="shrink-0"
        >
          <path
            d="M16 3L27.2583 9.5V22.5L16 29L4.74167 22.5V9.5L16 3Z"
            stroke="#141310"
            strokeWidth="2.4"
          />
          <path d="M10.5 21V13.5L16 10L21.5 13.5V21" stroke="#141310" strokeWidth="2.1" strokeLinejoin="round" />
        </svg>
        <div className="leading-none">
          <span className="font-display text-[19px] font-semibold tracking-[-0.02em]">
            ESTATE<span className="font-normal">IQ</span>
          </span>
          <span className="hidden sm:block text-[10px] tracking-[0.06em] uppercase text-[var(--ink-muted)] mt-0.5">
            Price Intelligence
          </span>
        </div>
      </a>

      {/* Centered floating pill navigation (desktop) */}
      <nav
        aria-label="Primary navigation"
        className="hidden lg:flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-pill)] p-1"
      >
        {NAV_ITEMS.map((item) => {
          const active = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectSection(item.id)}
              className={`rounded-full px-4 py-1.5 text-[13px] font-medium transition-colors cursor-pointer ${
                active
                  ? "bg-[var(--surface-charcoal)] text-white"
                  : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>

      {/* Right utility actions */}
      <div className="flex items-center gap-2.5">
        <div
          className="hidden sm:flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-pill)] px-3 py-1.5 text-[12px] font-medium text-[var(--ink-secondary)]"
          title={statusLabel}
          role="status"
          aria-live="polite"
        >
          <span
            className={`h-2 w-2 rounded-full ${
              apiOffline
                ? "bg-[var(--semantic-err)]"
                : isReady
                  ? "bg-[var(--semantic-pos)]"
                  : "bg-[var(--semantic-warn)]"
            }`}
          />
          <span className="max-w-[160px] truncate">
            {isReachableUnready ? "Model Unready" : apiOffline ? "API Offline" : isReady ? "Model Ready" : "Connecting"}
          </span>
          {onRetryHealth && (apiOffline || isReachableUnready) && (
            <button
              type="button"
              disabled={healthRetrying}
              onClick={onRetryHealth}
              className="ml-1 rounded-full bg-white px-2 py-0.5 text-[10.5px] font-semibold text-[var(--ink-primary)] border border-[var(--border-subtle)] hover:bg-[var(--surface-cream)] disabled:opacity-60 cursor-pointer"
            >
              {healthRetrying ? "…" : "Retry"}
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={onOpenBatch}
          className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-peach)] px-4 py-2 text-[13px] font-semibold text-[var(--ink-on-accent)] transition-colors hover:bg-[var(--accent-amber)] cursor-pointer"
        >
          <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Batch CSV</span>
        </button>

        {/* Mobile menu trigger */}
        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          className="inline-flex lg:hidden h-10 w-10 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--surface-pill)] text-[var(--ink-primary)] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-peach)]"
          aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={mobileOpen}
          aria-controls="mobile-nav-drawer"
        >
          {mobileOpen ? <X className="h-4.5 w-4.5" /> : <Menu className="h-4.5 w-4.5" />}
        </button>
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div
          id="mobile-nav-drawer"
          className="absolute left-3 right-3 top-[68px] z-40 rounded-2xl border border-[var(--border-subtle)] bg-white p-3 shadow-[var(--shadow-float)] lg:hidden"
        >
          <div className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => {
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelectSection(item.id);
                    setMobileOpen(false);
                  }}
                  className={`w-full rounded-xl px-4 py-2.5 text-left text-[14px] font-medium transition-colors cursor-pointer ${
                    active
                      ? "bg-[var(--surface-charcoal)] text-white"
                      : "text-[var(--ink-secondary)] hover:bg-[var(--surface-cream)]"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => {
                onOpenBatch?.();
                setMobileOpen(false);
              }}
              className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[var(--accent-peach)] px-4 py-2.5 text-[14px] font-semibold text-[var(--ink-on-accent)] cursor-pointer"
            >
              <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
              <span>Batch CSV Estimator</span>
            </button>
          </div>
        </div>
      )}
      </div>
    </header>
  );
}
