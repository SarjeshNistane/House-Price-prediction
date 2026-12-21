import type { PerformanceResponse } from "../../types/api";
import { formatNumber } from "../../lib/format";

interface SplitMetricStripProps {
  performance: PerformanceResponse | null;
  apiOffline: boolean;
}

export function SplitMetricStrip({ performance, apiOffline }: SplitMetricStripProps) {
  const test = performance?.independent_test_overall;

  return (
    <section
      aria-label="Model architecture and independent test headline metrics"
      className="grid border-y border-[var(--border-subtle)] lg:grid-cols-[1.05fr_1.35fr]"
    >
      {/* Left dark blueprint/schematic panel (PLANETVISION motif) */}
      <div className="flex flex-col justify-between bg-[var(--surface-charcoal)] px-6 py-8 text-[var(--ink-on-dark)] sm:px-8">
        <div className="text-[10.5px] font-medium uppercase tracking-[0.12em] text-[var(--ink-on-dark-muted)]">
          Serving Architecture · v1.0.0-conformal
        </div>

        <svg
          viewBox="0 0 540 120"
          className="my-5 w-full max-w-[540px]"
          role="img"
          aria-label="Pipeline schematic: 16 Inputs to Preprocessing to HistGradientBoostingRegressor to Group Conformal and TreeSHAP"
        >
          {/* Nodes */}
          <rect x="6" y="34" width="96" height="52" rx="10" fill="#1F1C18" stroke="#4D463E" strokeWidth="1.2" />
          <text x="54" y="56" textAnchor="middle" fill="#F4F1EC" fontSize="11" fontWeight="600">16 Inputs</text>
          <text x="54" y="72" textAnchor="middle" fill="#B5ACA0" fontSize="9">Validated</text>

          <line x1="102" y1="60" x2="132" y2="60" stroke="#7A7165" strokeWidth="1.2" />
          <polygon points="132,56 140,60 132,64" fill="#7A7165" />

          <rect x="142" y="34" width="112" height="52" rx="10" fill="#1F1C18" stroke="#4D463E" strokeWidth="1.2" />
          <text x="198" y="56" textAnchor="middle" fill="#F4F1EC" fontSize="11" fontWeight="600">ColumnXform</text>
          <text x="198" y="72" textAnchor="middle" fill="#B5ACA0" fontSize="9">Impute + OHE</text>

          <line x1="254" y1="60" x2="284" y2="60" stroke="#7A7165" strokeWidth="1.2" />
          <polygon points="284,56 292,60 284,64" fill="#7A7165" />

          <rect x="294" y="34" width="102" height="52" rx="10" fill="#2A241E" stroke="#E5A97E" strokeWidth="1.4" />
          <text x="345" y="56" textAnchor="middle" fill="#E5A97E" fontSize="11" fontWeight="600">HGB_02</text>
          <text x="345" y="72" textAnchor="middle" fill="#D5C8B8" fontSize="9">log1p target</text>

          <line x1="396" y1="48" x2="424" y2="30" stroke="#7A7165" strokeWidth="1.2" />
          <polygon points="421,27 429,26 426,34" fill="#7A7165" />
          <line x1="396" y1="72" x2="424" y2="90" stroke="#7A7165" strokeWidth="1.2" />
          <polygon points="421,93 429,94 426,86" fill="#7A7165" />

          <rect x="430" y="8" width="104" height="40" rx="8" fill="#1F1C18" stroke="#4D463E" strokeWidth="1.2" />
          <text x="482" y="26" textAnchor="middle" fill="#F4F1EC" fontSize="10" fontWeight="600">Conformal</text>
          <text x="482" y="39" textAnchor="middle" fill="#B5ACA0" fontSize="8.5">80 / 90 / 95%</text>

          <rect x="430" y="72" width="104" height="40" rx="8" fill="#1F1C18" stroke="#4D463E" strokeWidth="1.2" />
          <text x="482" y="90" textAnchor="middle" fill="#F4F1EC" fontSize="10" fontWeight="600">TreeSHAP</text>
          <text x="482" y="103" textAnchor="middle" fill="#B5ACA0" fontSize="8.5">Grouped log1p</text>
        </svg>

        <p className="text-[11.5px] leading-relaxed text-[var(--ink-on-dark-muted)]">
          Single coherent estimator serves point estimates, group-aware split conformal bounds, and exact SHAP attributions.
        </p>
      </div>

      {/* Right warm-white 3-column condensed-numeral KPI strip (PLANETVISION motif) */}
      <div className="flex flex-col justify-between bg-white px-6 py-8 sm:px-9">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-medium uppercase tracking-[0.08em] text-[var(--ink-muted)]">
          <span>Independent Holdout Evaluation (Task 05 Locked v1.0.0)</span>
          <span>Group-Isolated Test</span>
        </div>

        <div className="my-6 grid grid-cols-1 gap-6 sm:grid-cols-3">
          <div>
            <div className="text-[11.5px] text-[var(--ink-secondary)]">Test R² (log1p)</div>
            <div className="mt-1 font-condensed text-[clamp(2.4rem,4vw,3.3rem)] font-bold leading-none text-[var(--ink-primary)] tabular-nums">
              {test?.r2_log != null ? test.r2_log.toFixed(3) : apiOffline ? "—" : "…"}
            </div>
          </div>
          <div>
            <div className="text-[11.5px] text-[var(--ink-secondary)]">Test WAPE</div>
            <div className="mt-1 font-condensed text-[clamp(2.4rem,4vw,3.3rem)] font-bold leading-none text-[var(--ink-primary)] tabular-nums">
              {test?.wape_pct != null ? `${test.wape_pct.toFixed(1)}%` : apiOffline ? "—" : "…"}
            </div>
          </div>
          <div>
            <div className="text-[11.5px] text-[var(--ink-secondary)]">Test Sample (n)</div>
            <div className="mt-1 font-condensed text-[clamp(2.4rem,4vw,3.3rem)] font-bold leading-none text-[var(--ink-primary)] tabular-nums">
              {test?.n_obs != null ? formatNumber(test.n_obs) : apiOffline ? "—" : "…"}
            </div>
          </div>
        </div>

        <p className="text-[11.5px] text-[var(--ink-muted)]">
          Pooled overall metrics conceal city-level variance: Nagpur test R² = 0.176 (n = 63) and Mumbai RMSE_log = 0.452 (n = 183). See Performance section below.
        </p>
      </div>
    </section>
  );
}
