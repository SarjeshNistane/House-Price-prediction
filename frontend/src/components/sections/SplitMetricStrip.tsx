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
      <div className="flex flex-col justify-between bg-[var(--surface-charcoal)] px-6 py-8 text-[var(--ink-on-dark)] sm:px-9 lg:px-10">
        <div className="text-[12px] font-medium uppercase tracking-[0.1em] text-[var(--ink-on-dark-muted)]">
          Serving Architecture · v1.0.0-conformal
        </div>

        <svg
          viewBox="0 0 540 124"
          className="my-5 w-full"
          role="img"
          aria-label="Pipeline schematic: 16 Inputs to Preprocessing to HistGradientBoostingRegressor to Group Conformal and TreeSHAP"
        >
          {/* Nodes */}
          <rect x="4" y="34" width="98" height="56" rx="10" fill="#1F1C18" stroke="#5A5248" strokeWidth="1.3" />
          <text x="53" y="57" textAnchor="middle" fill="#F4F1EC" fontSize="13" fontWeight="600">16 Inputs</text>
          <text x="53" y="75" textAnchor="middle" fill="#B5ACA0" fontSize="10.5">Validated</text>

          <line x1="102" y1="62" x2="132" y2="62" stroke="#8A8175" strokeWidth="1.4" />
          <polygon points="132,57 141,62 132,67" fill="#8A8175" />

          <rect x="142" y="34" width="114" height="56" rx="10" fill="#1F1C18" stroke="#5A5248" strokeWidth="1.3" />
          <text x="199" y="57" textAnchor="middle" fill="#F4F1EC" fontSize="13" fontWeight="600">ColumnXform</text>
          <text x="199" y="75" textAnchor="middle" fill="#B5ACA0" fontSize="10.5">Impute + OHE</text>

          <line x1="256" y1="62" x2="284" y2="62" stroke="#8A8175" strokeWidth="1.4" />
          <polygon points="284,57 293,62 284,67" fill="#8A8175" />

          <rect x="294" y="34" width="102" height="56" rx="10" fill="#2A241E" stroke="#E5A97E" strokeWidth="1.6" />
          <text x="345" y="57" textAnchor="middle" fill="#E5A97E" fontSize="13.5" fontWeight="700">HGB_02</text>
          <text x="345" y="75" textAnchor="middle" fill="#D5C8B8" fontSize="10.5">log1p target</text>

          <line x1="396" y1="50" x2="424" y2="30" stroke="#8A8175" strokeWidth="1.4" />
          <polygon points="421,26 430,26 426,35" fill="#8A8175" />
          <line x1="396" y1="74" x2="424" y2="94" stroke="#8A8175" strokeWidth="1.4" />
          <polygon points="421,98 430,98 426,89" fill="#8A8175" />

          <rect x="430" y="6" width="106" height="44" rx="9" fill="#1F1C18" stroke="#5A5248" strokeWidth="1.3" />
          <text x="483" y="26" textAnchor="middle" fill="#F4F1EC" fontSize="12" fontWeight="600">Conformal</text>
          <text x="483" y="41" textAnchor="middle" fill="#B5ACA0" fontSize="10">80 / 90 / 95%</text>

          <rect x="430" y="74" width="106" height="44" rx="9" fill="#1F1C18" stroke="#5A5248" strokeWidth="1.3" />
          <text x="483" y="94" textAnchor="middle" fill="#F4F1EC" fontSize="12" fontWeight="600">TreeSHAP</text>
          <text x="483" y="109" textAnchor="middle" fill="#B5ACA0" fontSize="10">Grouped log1p</text>
        </svg>

        <p className="text-[13px] leading-relaxed text-[var(--ink-on-dark-muted)]">
          Single coherent estimator serves point estimates, group-aware split conformal bounds, and exact SHAP attributions.
        </p>
      </div>

      {/* Right warm-white 3-column condensed-numeral KPI strip (PLANETVISION motif) */}
      <div className="flex flex-col justify-between bg-white px-6 py-8 sm:px-9 lg:px-12">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] font-medium uppercase tracking-[0.07em] text-[var(--ink-muted)]">
          <span>Independent Holdout Evaluation (Task 05 Locked v1.0.0)</span>
          <span className="rounded-full bg-[var(--surface-cream)] px-3 py-1 text-[11.5px] font-semibold text-[var(--ink-secondary)]">
            Group-Isolated Test
          </span>
        </div>

        <div className="my-6 grid grid-cols-1 gap-6 sm:grid-cols-3 sm:divide-x sm:divide-[var(--border-subtle)]">
          <div className="sm:pr-6">
            <div className="text-[13.5px] font-medium text-[var(--ink-secondary)]">Test R² (log1p)</div>
            <div className="mt-1.5 font-condensed text-[clamp(2.8rem,4.4vw,3.8rem)] font-bold leading-none text-[var(--ink-primary)] tabular-nums">
              {test?.r2_log != null ? test.r2_log.toFixed(3) : apiOffline ? "—" : "…"}
            </div>
          </div>
          <div className="sm:px-6">
            <div className="text-[13.5px] font-medium text-[var(--ink-secondary)]">Test WAPE</div>
            <div className="mt-1.5 font-condensed text-[clamp(2.8rem,4.4vw,3.8rem)] font-bold leading-none text-[var(--ink-primary)] tabular-nums">
              {test?.wape_pct != null ? `${test.wape_pct.toFixed(1)}%` : apiOffline ? "—" : "…"}
            </div>
          </div>
          <div className="sm:pl-6">
            <div className="text-[13.5px] font-medium text-[var(--ink-secondary)]">Test Sample (n)</div>
            <div className="mt-1.5 font-condensed text-[clamp(2.8rem,4.4vw,3.8rem)] font-bold leading-none text-[var(--ink-primary)] tabular-nums">
              {test?.n_obs != null ? formatNumber(test.n_obs) : apiOffline ? "—" : "…"}
            </div>
          </div>
        </div>

        <p className="text-[13px] leading-relaxed text-[var(--ink-secondary)]">
          Pooled overall metrics conceal city-level variance: Nagpur test R² = 0.176 (n = 63) and Mumbai RMSE_log = 0.452 (n = 183). See Performance section below.
        </p>
      </div>
    </section>
  );
}
