import { useState } from "react";
import { AlertTriangle, Info } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { PerformanceResponse } from "../../types/api";
import { formatINR, formatNumber } from "../../lib/format";

interface PerformanceTabsProps {
  performance: PerformanceResponse | null;
  apiOffline: boolean;
  isRetrying?: boolean;
  errorMessage?: string | null;
  onRetry?: () => void;
}

type TabId = "test" | "conformal" | "cv";

const TABS: { id: TabId; label: string }[] = [
  { id: "test", label: "Independent Test Performance" },
  { id: "conformal", label: "Conformal Coverage" },
  { id: "cv", label: "Development Model Comparison" },
];

export function PerformanceTabs({
  performance,
  apiOffline,
  isRetrying = false,
  errorMessage,
  onRetry,
}: PerformanceTabsProps) {
  const [activeTab, setActiveTab] = useState<TabId>("test");
  const [covLevel, setCovLevel] = useState<80 | 90 | 95>(90);

  return (
    <section
      id="performance"
      className="scroll-mt-[84px] bg-white px-5 py-12 sm:px-8 lg:px-10 lg:py-16"
    >
      <div className="mx-auto w-full max-w-[1440px]">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border-subtle)] pb-5">
        <div>
          <span className="text-[12px] font-medium uppercase tracking-[0.09em] text-[var(--ink-muted)]">
            Verified Evaluation &amp; Validation
          </span>
          <h2 className="mt-1 font-display text-[clamp(1.9rem,3.2vw,2.75rem)] font-semibold tracking-[-0.025em] text-[var(--ink-primary)]">
            Model Performance Dashboard
          </h2>
          <p className="mt-1.5 max-w-3xl text-[14.5px] leading-relaxed text-[var(--ink-secondary)]">
            {performance?.note ??
              "Development CV results, independent test metrics (Task 05 v1.0.0), and split-conformal coverage (Task 06 v1.0.0-conformal) are kept strictly distinct."}
          </p>
        </div>
        <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--surface-cream)] px-4 py-1.5 text-[12px] font-medium text-[var(--ink-secondary)]">
          Source: GET /models/performance
        </span>
      </div>

      {/* Tab Bar */}
      <div
        role="tablist"
        aria-label="Model performance views"
        className="mt-6 flex flex-wrap gap-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-pill)] p-1.5 w-fit"
      >
        {TABS.map((t) => {
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(t.id)}
              className={`rounded-xl px-4 py-2 text-[13px] font-medium transition-colors cursor-pointer ${
                active
                  ? "bg-[var(--surface-charcoal)] text-white"
                  : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Content */}
      <div className="mt-7">
        {apiOffline || !performance ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-cream)] p-6 text-[13.5px] text-[var(--ink-secondary)]">
            <span>
              {errorMessage
                ? errorMessage
                : apiOffline
                  ? "FastAPI backend is offline. Start the server to load live performance metrics."
                  : "Loading verified model performance metrics…"}
            </span>
            {onRetry && (
              <button
                type="button"
                disabled={isRetrying}
                onClick={onRetry}
                className="rounded-full border border-[var(--border-subtle)] bg-white px-4 py-1.5 text-[12px] font-semibold text-[var(--ink-primary)] hover:bg-[var(--surface-pill)] disabled:opacity-60 cursor-pointer"
              >
                {isRetrying ? "Retrying…" : "Retry Performance"}
              </button>
            )}
          </div>
        ) : activeTab === "test" ? (
          <IndependentTestTab performance={performance} />
        ) : activeTab === "conformal" ? (
          <ConformalCoverageTab
            performance={performance}
            covLevel={covLevel}
            onChangeLevel={setCovLevel}
          />
        ) : (
          <DevelopmentCvTab performance={performance} />
        )}
      </div>
      </div>
    </section>
  );
}

function IndependentTestTab({ performance }: { performance: PerformanceResponse }) {
  const overall = performance.independent_test_overall;
  const cities = performance.independent_test_by_city;
  const ci = overall.ci95;

  const wapeData = cities.map((c) => ({
    city: c.city,
    wape: Number(c.wape_pct.toFixed(2)),
    r2: Number(c.r2_log.toFixed(3)),
    n: c.n_obs,
  }));

  return (
    <div className="space-y-6">
      {/* Overall KPI Strip */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <KpiCard
          label="Test R² (log1p)"
          value={overall.r2_log != null ? overall.r2_log.toFixed(4) : "—"}
          sub={`n = ${formatNumber(overall.n_obs)} untouched test`}
        />
        <KpiCard
          label="Test RMSE (log1p)"
          value={overall.rmse_log != null ? overall.rmse_log.toFixed(4) : "—"}
          sub={
            ci?.rmse_log_ci95
              ? `95% CI [${ci.rmse_log_ci95[0].toFixed(3)}, ${ci.rmse_log_ci95[1].toFixed(3)}]`
              : "Group bootstrap"
          }
        />
        <KpiCard
          label="Test WAPE"
          value={overall.wape_pct != null ? `${overall.wape_pct.toFixed(2)}%` : "—"}
          sub={
            ci?.wape_pct_ci95
              ? `95% CI [${ci.wape_pct_ci95[0].toFixed(2)}%, ${ci.wape_pct_ci95[1].toFixed(2)}%]`
              : "INR relative"
          }
        />
        <KpiCard
          label="Test MAE / MedAE"
          value={formatINR(overall.mae_inr)}
          sub={`MedAE: ${formatINR(overall.medae_inr)}`}
        />
        <KpiCard
          label="Within ±20% Rel. Err."
          value={
            overall.pct_within_20pct_rel_err != null
              ? `${overall.pct_within_20pct_rel_err.toFixed(2)}%`
              : "—"
          }
          sub={
            ci?.pct_within_20pct_rel_err_ci95
              ? `95% CI [${ci.pct_within_20pct_rel_err_ci95[0].toFixed(1)}%, ${ci.pct_within_20pct_rel_err_ci95[1].toFixed(1)}%]`
              : "Not classification acc."
          }
        />
      </div>

      {/* Prominent City Warning */}
      <div className="flex items-start gap-2.5 rounded-xl border border-[var(--semantic-warn)]/45 bg-[#FDF4EA] px-4 py-3 text-[12.5px] text-[#743F0E]">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--semantic-warn)]" aria-hidden="true" />
        <span>
          <strong>Nagpur limited test sample (n = 63):</strong> Nagpur achieves test{" "}
          <strong>R² = 0.1757</strong> with a wide WAPE 95% CI ([22.72%, 38.62%]). Mumbai (n = 183) has the highest
          log-error dispersion (RMSE_log = 0.4522). Pooled overall metrics must not be read as equal reliability across cities.
        </span>
      </div>

      {/* Charts */}
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--surface-cream)]/45 p-5">
          <h3 className="font-display text-[16px] font-semibold text-[var(--ink-primary)]">
            Independent Test WAPE (%) by City
          </h3>
          <p className="mt-0.5 text-[11.5px] text-[var(--ink-muted)]">Lower is better · actual holdout results</p>
          <div className="mt-4 h-[230px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={wapeData} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E8E2D9" vertical={false} />
                <XAxis dataKey="city" tick={{ fontSize: 12, fill: "#191714" }} />
                <YAxis tick={{ fontSize: 11, fill: "#625B52" }} tickFormatter={(v: number) => `${v}%`} />
                <Tooltip
                  formatter={(v: number) => [`${v.toFixed(2)}%`, "Test WAPE"]}
                  contentStyle={{ backgroundColor: "#FFF", borderColor: "#DFD8CE", borderRadius: 12, fontSize: 12 }}
                />
                <Bar dataKey="wape" radius={[6, 6, 0, 0]} barSize={44}>
                  {wapeData.map((d) => (
                    <Cell
                      key={d.city}
                      fill={d.city === "Nagpur" ? "#B76B1E" : d.city === "Pune" ? "#2F6F55" : d.city === "Mumbai" ? "#C9844E" : "#191714"}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--surface-cream)]/45 p-5">
          <h3 className="font-display text-[16px] font-semibold text-[var(--ink-primary)]">
            Independent Test R² (log1p) by City
          </h3>
          <p className="mt-0.5 text-[11.5px] text-[var(--ink-muted)]">Higher is better · Nagpur R² reflects narrow sample variance</p>
          <div className="mt-4 h-[230px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={wapeData} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E8E2D9" vertical={false} />
                <XAxis dataKey="city" tick={{ fontSize: 12, fill: "#191714" }} />
                <YAxis domain={[0, 1]} tick={{ fontSize: 11, fill: "#625B52" }} />
                <Tooltip
                  formatter={(v: number) => [v.toFixed(4), "Test R² (log1p)"]}
                  contentStyle={{ backgroundColor: "#FFF", borderColor: "#DFD8CE", borderRadius: 12, fontSize: 12 }}
                />
                <Bar dataKey="r2" radius={[6, 6, 0, 0]} barSize={44}>
                  {wapeData.map((d) => (
                    <Cell
                      key={d.city}
                      fill={d.city === "Nagpur" ? "#B76B1E" : d.city === "Pune" ? "#2F6F55" : d.city === "Mumbai" ? "#C9844E" : "#191714"}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* City-wise detailed table */}
      <div className="overflow-x-auto rounded-[var(--radius-card)] border border-[var(--border-subtle)]">
        <table className="min-w-full divide-y divide-[var(--border-subtle)] text-left text-[12.5px]">
          <thead className="bg-[var(--surface-cream)] text-[11px] uppercase tracking-[0.05em] text-[var(--ink-secondary)]">
            <tr>
              <th className="px-4 py-3 font-semibold">City</th>
              <th className="px-4 py-3 font-semibold text-right">n (Test)</th>
              <th className="px-4 py-3 font-semibold text-right">R² (log)</th>
              <th className="px-4 py-3 font-semibold text-right">RMSE (log) [95% CI]</th>
              <th className="px-4 py-3 font-semibold text-right">MAE / MedAE</th>
              <th className="px-4 py-3 font-semibold text-right">WAPE [95% CI]</th>
              <th className="px-4 py-3 font-semibold text-right">±20% Rel. Err.</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)] bg-white tabular-nums">
            {cities.map((c) => (
              <tr key={c.city} className={c.city === "Nagpur" ? "bg-[#FDF8F1]" : ""}>
                <td className="px-4 py-3 font-semibold text-[var(--ink-primary)]">
                  {c.city}
                  {c.city === "Nagpur" && (
                    <span className="ml-2 rounded-full bg-[#FDF4EA] px-2 py-0.5 text-[10px] font-semibold text-[#7C4711] border border-[var(--semantic-warn)]/30">
                      Low n
                    </span>
                  )}
                </td>
                <td className="px-4 py-3 text-right">{c.n_obs}</td>
                <td className="px-4 py-3 text-right font-medium">{c.r2_log.toFixed(4)}</td>
                <td className="px-4 py-3 text-right">
                  {c.rmse_log.toFixed(4)}{" "}
                  <span className="text-[11px] text-[var(--ink-muted)]">
                    [{c.rmse_log_ci95_low.toFixed(3)}, {c.rmse_log_ci95_high.toFixed(3)}]
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  {formatINR(c.mae_inr)} / {formatINR(c.medae_inr)}
                </td>
                <td className="px-4 py-3 text-right">
                  {c.wape_pct.toFixed(2)}%{" "}
                  <span className="text-[11px] text-[var(--ink-muted)]">
                    [{c.wape_ci95_low.toFixed(1)}, {c.wape_ci95_high.toFixed(1)}]
                  </span>
                </td>
                <td className="px-4 py-3 text-right">{c.pct_within_20pct_rel_err.toFixed(2)}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function ConformalCoverageTab({
  performance,
  covLevel,
  onChangeLevel,
}: {
  performance: PerformanceResponse;
  covLevel: 80 | 90 | 95;
  onChangeLevel: (lvl: 80 | 90 | 95) => void;
}) {
  const overall = performance.conformal_interval_overall;
  const cityFiltered = performance.conformal_interval_by_city.filter(
    (r) => r.nominal_coverage_pct === covLevel
  );

  const chartData = cityFiltered.map((r) => ({
    city: `${r.city} (n=${r.n_test_obs})`,
    rawCity: r.city,
    coverage: Number(r.empirical_coverage_pct.toFixed(2)),
    lo: r.coverage_ci95_low,
    hi: r.coverage_ci95_high,
  }));

  return (
    <div className="space-y-6">
      {/* Mumbai Undercoverage Highlight */}
      <div className="flex items-start gap-2.5 rounded-xl border border-[var(--semantic-warn)]/50 bg-[#FDF4EA] px-4 py-3 text-[13px] text-[#743F0E]">
        <AlertTriangle className="mt-0.5 h-4.5 w-4.5 shrink-0 text-[var(--semantic-warn)]" aria-hidden="true" />
        <span>
          <strong>Critical Mumbai Finding:</strong> At <strong>90% nominal</strong> coverage, Mumbai achieved only{" "}
          <strong>77.60% observed test coverage</strong> (n = 183, 95% CI [71.35%, 83.89%]) — undercovering by ~12.4
          percentage points due to unobserved micro-locality dispersion. Pooled conformal calibration does not
          guarantee city-conditional coverage.
        </span>
      </div>

      {/* Overall nominal vs empirical table */}
      <div className="overflow-x-auto rounded-[var(--radius-card)] border border-[var(--border-subtle)]">
        <table className="min-w-full divide-y divide-[var(--border-subtle)] text-left text-[12.5px]">
          <thead className="bg-[var(--surface-cream)] text-[11px] uppercase tracking-[0.05em] text-[var(--ink-secondary)]">
            <tr>
              <th className="px-4 py-3 font-semibold">Nominal Coverage</th>
              <th className="px-4 py-3 font-semibold text-right">Locked Quantile q (log)</th>
              <th className="px-4 py-3 font-semibold text-right">Empirical Test Coverage</th>
              <th className="px-4 py-3 font-semibold text-right">95% Group-Bootstrap CI</th>
              <th className="px-4 py-3 font-semibold text-right">Median Width (INR)</th>
              <th className="px-4 py-3 font-semibold text-right">Mean Rel. Width</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)] bg-white tabular-nums">
            {overall.map((row) => (
              <tr key={String(row.nominal_coverage_pct)}>
                <td className="px-4 py-3 font-semibold text-[var(--ink-primary)]">
                  {row.nominal_coverage_pct}%
                </td>
                <td className="px-4 py-3 text-right">{Number(row.quantile_log).toFixed(4)}</td>
                <td className="px-4 py-3 text-right font-semibold text-[var(--semantic-pos)]">
                  {Number(row.empirical_coverage_pct).toFixed(2)}%
                </td>
                <td className="px-4 py-3 text-right text-[var(--ink-secondary)]">
                  [{Number(row.coverage_ci95_low).toFixed(2)}%, {Number(row.coverage_ci95_high).toFixed(2)}%]
                </td>
                <td className="px-4 py-3 text-right">{formatINR(Number(row.median_width_inr))}</td>
                <td className="px-4 py-3 text-right">{Number(row.mean_rel_width_pct).toFixed(2)}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* City-wise coverage chart with nominal switcher */}
      <div className="rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--surface-cream)]/45 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-[17px] font-semibold text-[var(--ink-primary)]">
              City-Wise Empirical Coverage vs. {covLevel}% Nominal Target
            </h3>
            <p className="mt-0.5 text-[11.5px] text-[var(--ink-muted)]">
              Dashed reference line indicates nominal pooled target ({covLevel}%).
            </p>
          </div>

          <div className="inline-flex rounded-full border border-[var(--border-subtle)] bg-white p-1">
            {([80, 90, 95] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => onChangeLevel(lvl)}
                className={`rounded-full px-3 py-1 text-[12px] font-semibold transition-colors cursor-pointer tabular-nums ${
                  covLevel === lvl
                    ? "bg-[var(--accent-peach)] text-[var(--ink-on-accent)]"
                    : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                }`}
              >
                {lvl}%
              </button>
            ))}
          </div>
        </div>

        <div className="mt-5 h-[270px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E8E2D9" vertical={false} />
              <XAxis dataKey="city" tick={{ fontSize: 12, fill: "#191714" }} />
              <YAxis domain={[55, 100]} tick={{ fontSize: 11, fill: "#625B52" }} tickFormatter={(v: number) => `${v}%`} />
              <ReferenceLine y={covLevel} stroke="#191714" strokeDasharray="4 4" strokeWidth={1.4} />
              <Tooltip
                formatter={(v: number, _name, props) => [
                  `${v.toFixed(2)}% (95% CI [${props.payload.lo}%, ${props.payload.hi}%])`,
                  "Observed Coverage",
                ]}
                contentStyle={{ backgroundColor: "#FFF", borderColor: "#DFD8CE", borderRadius: 12, fontSize: 12 }}
              />
              <Bar dataKey="coverage" radius={[6, 6, 0, 0]} barSize={50}>
                {chartData.map((d) => (
                  <Cell
                    key={d.rawCity}
                    fill={d.rawCity === "Mumbai" ? "#A94735" : d.rawCity === "Nagpur" ? "#B76B1E" : "#2F6F55"}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}

function DevelopmentCvTab({ performance }: { performance: PerformanceResponse }) {
  const rows = performance.development_cv_comparison;
  const top10 = rows.slice(0, 10).map((r) => ({
    id: String(r.config_id),
    family: String(r.model_family),
    rmse: Number(Number(r.pooled_oof_rmse_log).toFixed(4)),
    std: Number(Number(r.std_fold_rmse_log).toFixed(4)),
  }));

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-taupe)]/55 px-4 py-3 text-[12.5px] text-[var(--ink-secondary)]">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--ink-primary)]" aria-hidden="true" />
        <span>
          <strong>Development Set Only (n = 5,052, 5-fold StratifiedGroupKFold):</strong> These CV metrics were used
          for model tuning and selection <em>before</em> touching the independent test set (n = 1,266). Do not conflate
          development CV metrics with independent holdout test metrics.
        </span>
      </div>

      {/* Top 10 configs bar chart */}
      <div className="rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--surface-cream)]/45 p-5">
        <h3 className="font-display text-[17px] font-semibold text-[var(--ink-primary)]">
          Top 10 Tuned Configurations — Pooled OOF RMSE (log1p)
        </h3>
        <p className="mt-0.5 text-[11.5px] text-[var(--ink-muted)]">
          Charcoal = HistGradientBoostingRegressor · Sage = RandomForestRegressor (lower is better)
        </p>
        <div className="mt-4 h-[250px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={top10} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E8E2D9" vertical={false} />
              <XAxis dataKey="id" tick={{ fontSize: 11.5, fill: "#191714" }} />
              <YAxis domain={[0.34, 0.37]} tick={{ fontSize: 11, fill: "#625B52" }} />
              <Tooltip
                formatter={(v: number, _n, p) => [`${v.toFixed(4)} (±${p.payload.std.toFixed(4)} fold std)`, p.payload.family]}
                contentStyle={{ backgroundColor: "#FFF", borderColor: "#DFD8CE", borderRadius: 12, fontSize: 12 }}
              />
              <Bar dataKey="rmse" radius={[6, 6, 0, 0]} barSize={32}>
                {top10.map((d) => (
                  <Cell key={d.id} fill={d.family.includes("Hist") ? "#191714" : "#2F6F55"} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Full CV leaderboard table */}
      <div className="max-h-[420px] overflow-auto rounded-[var(--radius-card)] border border-[var(--border-subtle)]">
        <table className="min-w-full divide-y divide-[var(--border-subtle)] text-left text-[12px]">
          <thead className="sticky top-0 bg-[var(--surface-cream)] text-[11px] uppercase tracking-[0.05em] text-[var(--ink-secondary)]">
            <tr>
              <th className="px-3.5 py-2.5 font-semibold">Config</th>
              <th className="px-3.5 py-2.5 font-semibold">Model Family</th>
              <th className="px-3.5 py-2.5 font-semibold text-right">Mean Fold RMSE ± Std</th>
              <th className="px-3.5 py-2.5 font-semibold text-right">Pooled OOF RMSE</th>
              <th className="px-3.5 py-2.5 font-semibold text-right">Pooled R²</th>
              <th className="px-3.5 py-2.5 font-semibold text-right">WAPE (%)</th>
              <th className="px-3.5 py-2.5 font-semibold text-right">±20% Rel. Err.</th>
              <th className="px-3.5 py-2.5 font-semibold text-right">Time (s)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)] bg-white tabular-nums">
            {rows.map((r) => {
              const locked = r.config_id === "HGB_02";
              return (
                <tr key={String(r.config_id)} className={locked ? "bg-[#FDF8F1]" : ""}>
                  <td className="px-3.5 py-2.5 font-semibold text-[var(--ink-primary)]">
                    {String(r.config_id)}
                    {locked && (
                      <span className="ml-1.5 rounded-full bg-[var(--accent-peach)]/40 px-2 py-0.5 text-[10px] font-semibold text-[var(--ink-on-accent)]">
                        Selected
                      </span>
                    )}
                  </td>
                  <td className="px-3.5 py-2.5 text-[var(--ink-secondary)]">
                    {String(r.model_family).replace("Regressor", "")}
                  </td>
                  <td className="px-3.5 py-2.5 text-right">
                    {Number(r.mean_fold_rmse_log).toFixed(4)} ± {Number(r.std_fold_rmse_log).toFixed(4)}
                  </td>
                  <td className="px-3.5 py-2.5 text-right font-medium">
                    {Number(r.pooled_oof_rmse_log).toFixed(4)}
                  </td>
                  <td className="px-3.5 py-2.5 text-right">{Number(r.pooled_oof_r2_log).toFixed(4)}</td>
                  <td className="px-3.5 py-2.5 text-right">{Number(r.pooled_oof_wape_pct).toFixed(2)}%</td>
                  <td className="px-3.5 py-2.5 text-right">{Number(r.pooled_oof_pct_within_20pct_rel_err).toFixed(2)}%</td>
                  <td className="px-3.5 py-2.5 text-right text-[var(--ink-muted)]">
                    {Number(r.cv_runtime_sec).toFixed(2)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function KpiCard({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-cream)]/60 p-5">
      <div className="text-[12px] font-medium uppercase tracking-[0.05em] text-[var(--ink-muted)]">{label}</div>
      <div className="mt-1.5 font-condensed text-[34px] font-bold leading-none text-[var(--ink-primary)] tabular-nums">
        {value}
      </div>
      <div className="mt-1.5 text-[12.5px] text-[var(--ink-secondary)] tabular-nums">{sub}</div>
    </div>
  );
}
