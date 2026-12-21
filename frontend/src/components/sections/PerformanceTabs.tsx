import { useState } from "react";
import { AlertTriangle, Info } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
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
  { id: "test", label: "Test Results" },
  { id: "conformal", label: "Range Reliability" },
  { id: "cv", label: "Model Comparison" },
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
      className="glass-band-white scroll-mt-[84px] px-5 py-12 sm:px-8 lg:px-10 lg:py-16"
    >
      <div className="mx-auto w-full max-w-[1440px]">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/20 pb-5">
        <div>
          <span className="text-[12px] font-medium uppercase tracking-[0.09em] text-[var(--accent-peach)]">
            Verified Evaluation &amp; Validation
          </span>
          <h2 className="mt-1 font-display text-[clamp(1.9rem,3.2vw,2.75rem)] font-semibold tracking-[-0.025em] text-white drop-shadow-sm">
            Model Performance Dashboard
          </h2>
          <p className="mt-1.5 max-w-3xl text-[14.5px] leading-relaxed text-[#f4f1ec]/85">
            {performance?.note ??
              "Results from unseen test homes, range reliability checks, and model comparisons."}
          </p>
        </div>
        <span className="rounded-full border border-white/30 bg-white/15 px-4 py-1.5 text-[12px] font-medium text-white backdrop-blur-md">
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
      <div className="glass-card mt-7 rounded-[var(--radius-card)] p-5 sm:p-7">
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

  const wapeData = [...cities]
    .sort((a, b) => a.wape_pct - b.wape_pct)
    .map((c) => ({
      city: c.city,
      wape: Number(c.wape_pct.toFixed(1)),
      wapeLabel: `${c.wape_pct.toFixed(1)}%`,
      n: c.n_obs,
    }));

  const r2Data = [...cities]
    .sort((a, b) => b.r2_log - a.r2_log)
    .map((c) => ({
      city: c.city,
      r2: Number(c.r2_log.toFixed(2)),
      r2Label: c.city === "Nagpur" ? `${c.r2_log.toFixed(2)} (low data)` : c.r2_log.toFixed(2),
      n: c.n_obs,
    }));

  return (
    <div className="space-y-6">
      {/* Overall KPI Strip */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <KpiCard
          label="Accuracy Score (R²)"
          value={overall.r2_log != null ? overall.r2_log.toFixed(3) : "—"}
          sub={`Tested on ${formatNumber(overall.n_obs)} unseen homes`}
        />
        <KpiCard
          label="Log Error (RMSE)"
          value={overall.rmse_log != null ? overall.rmse_log.toFixed(3) : "—"}
          sub={
            ci?.rmse_log_ci95
              ? `95% CI [${ci.rmse_log_ci95[0].toFixed(2)}, ${ci.rmse_log_ci95[1].toFixed(2)}]`
              : "Unseen test range"
          }
        />
        <KpiCard
          label="Avg. Price Error"
          value={overall.wape_pct != null ? `${overall.wape_pct.toFixed(1)}%` : "—"}
          sub={
            ci?.wape_pct_ci95
              ? `95% CI [${ci.wape_pct_ci95[0].toFixed(1)}%, ${ci.wape_pct_ci95[1].toFixed(1)}%]`
              : "Lower is better"
          }
        />
        <KpiCard
          label="Typical ₹ Error"
          value={formatINR(overall.mae_inr)}
          sub={`Median diff: ${formatINR(overall.medae_inr)}`}
        />
        <KpiCard
          label="Within ±20% of Actual"
          value={
            overall.pct_within_20pct_rel_err != null
              ? `${overall.pct_within_20pct_rel_err.toFixed(1)}%`
              : "—"
          }
          sub={
            ci?.pct_within_20pct_rel_err_ci95
              ? `95% CI [${ci.pct_within_20pct_rel_err_ci95[0].toFixed(1)}%, ${ci.pct_within_20pct_rel_err_ci95[1].toFixed(1)}%]`
              : "Share of close estimates"
          }
        />
      </div>

      {/* Prominent City Warning */}
      <div className="flex items-start gap-2.5 rounded-xl border border-[var(--semantic-warn)]/45 bg-[#FDF4EA] px-4 py-3 text-[12.5px] text-[#743F0E]">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--semantic-warn)]" aria-hidden="true" />
        <span>
          <strong>Nagpur limited test data (63 homes):</strong> Nagpur accuracy is{" "}
          <strong>R² = 0.176</strong> with a wide error range (22.7%–38.6%). Mumbai (183 homes) has the widest price
          spread. Overall scores do not mean equal reliability in every city.
        </span>
      </div>

      {/* Ranked Horizontal Charts with Direct Value Labels */}
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="rounded-[var(--radius-card)] border border-white/60 bg-white/65 p-5 sm:p-6">
          <h3 className="font-display text-[18px] font-semibold text-[var(--ink-primary)]">
            Average Error by City (Lower = Better)
          </h3>
          <p className="mt-0.5 text-[12.5px] text-[var(--ink-secondary)]">
            Dashed line marks the overall average ({overall.wape_pct?.toFixed(1) ?? "27.5"}%).
          </p>
          <div className="mt-4 h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={wapeData} layout="vertical" margin={{ top: 6, right: 62, left: 6, bottom: 6 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(25,23,20,0.08)" horizontal={false} />
                <XAxis
                  type="number"
                  domain={[0, 40]}
                  tick={{ fontSize: 11, fill: "#625B52" }}
                  tickFormatter={(v: number) => `${v}%`}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="city"
                  width={82}
                  tick={{ fontSize: 13, fontWeight: 600, fill: "#191714" }}
                  axisLine={false}
                  tickLine={false}
                />
                {overall.wape_pct != null && (
                  <ReferenceLine x={overall.wape_pct} stroke="#191714" strokeDasharray="4 4" strokeWidth={1.2} />
                )}
                <Tooltip
                  cursor={{ fill: "rgba(229,169,126,0.12)" }}
                  formatter={(v: number, _n, props) => [`${v.toFixed(1)}% (n = ${props.payload.n})`, "Avg. Price Error"]}
                  contentStyle={{ backgroundColor: "rgba(255,252,247,0.95)", borderColor: "#DFD8CE", borderRadius: 12, fontSize: 12.5 }}
                />
                <Bar dataKey="wape" radius={[0, 10, 10, 0]} barSize={30}>
                  {wapeData.map((d) => (
                    <Cell
                      key={d.city}
                      fill={d.city === "Nagpur" ? "#B76B1E" : d.city === "Pune" ? "#2F6F55" : d.city === "Mumbai" ? "#C9844E" : "#191714"}
                    />
                  ))}
                  <LabelList dataKey="wapeLabel" position="right" style={{ fill: "#191714", fontSize: 12.5, fontWeight: 600 }} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-[var(--radius-card)] border border-white/60 bg-white/65 p-5 sm:p-6">
          <h3 className="font-display text-[18px] font-semibold text-[var(--ink-primary)]">
            Accuracy Score by City (Higher = Better)
          </h3>
          <p className="mt-0.5 text-[12.5px] text-[var(--ink-secondary)]">
            Scale from 0 to 1 — Pune &amp; Bangalore perform strongest on unseen homes.
          </p>
          <div className="mt-4 h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={r2Data} layout="vertical" margin={{ top: 6, right: 98, left: 6, bottom: 6 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(25,23,20,0.08)" horizontal={false} />
                <XAxis
                  type="number"
                  domain={[0, 1]}
                  tick={{ fontSize: 11, fill: "#625B52" }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="city"
                  width={82}
                  tick={{ fontSize: 13, fontWeight: 600, fill: "#191714" }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: "rgba(229,169,126,0.12)" }}
                  formatter={(v: number, _n, props) => [`${v.toFixed(2)} (n = ${props.payload.n})`, "Accuracy Score (R²)"]}
                  contentStyle={{ backgroundColor: "rgba(255,252,247,0.95)", borderColor: "#DFD8CE", borderRadius: 12, fontSize: 12.5 }}
                />
                <Bar dataKey="r2" radius={[0, 10, 10, 0]} barSize={30}>
                  {r2Data.map((d) => (
                    <Cell
                      key={d.city}
                      fill={d.city === "Nagpur" ? "#B76B1E" : d.city === "Pune" ? "#2F6F55" : d.city === "Mumbai" ? "#C9844E" : "#191714"}
                    />
                  ))}
                  <LabelList dataKey="r2Label" position="right" style={{ fill: "#191714", fontSize: 12, fontWeight: 600 }} />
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
              <th className="px-4 py-3 font-semibold text-right">Test Homes</th>
              <th className="px-4 py-3 font-semibold text-right">Accuracy (R²)</th>
              <th className="px-4 py-3 font-semibold text-right">Log Error [95% CI]</th>
              <th className="px-4 py-3 font-semibold text-right">Avg / Median ₹ Diff</th>
              <th className="px-4 py-3 font-semibold text-right">Avg Error %</th>
              <th className="px-4 py-3 font-semibold text-right">Within ±20%</th>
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
          <strong>Important Mumbai Note:</strong> For a <strong>90% target range</strong>, Mumbai achieved{" "}
          <strong>77.60% actual accuracy</strong> (n = 183, 95% CI [71.35%, 83.89%]) — about 12.4 percentage points
          below target because neighborhood-level prices vary widely. City-level reliability is not identical across all four cities.
        </span>
      </div>

      {/* Overall nominal vs empirical table */}
      <div className="overflow-x-auto rounded-[var(--radius-card)] border border-[var(--border-subtle)]">
        <table className="min-w-full divide-y divide-[var(--border-subtle)] text-left text-[12.5px]">
          <thead className="bg-[var(--surface-cream)] text-[11px] uppercase tracking-[0.05em] text-[var(--ink-secondary)]">
            <tr>
              <th className="px-4 py-3 font-semibold">Target Range</th>
              <th className="px-4 py-3 font-semibold text-right">Range Spread (Log)</th>
              <th className="px-4 py-3 font-semibold text-right">Actual Accuracy</th>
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
              Actual Range Accuracy by City vs. {covLevel}% Target
            </h3>
            <p className="mt-0.5 text-[12px] text-[var(--ink-muted)]">
              Dashed line marks the overall target ({covLevel}%).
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
