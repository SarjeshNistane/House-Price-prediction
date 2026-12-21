import { AlertTriangle } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { MarketSummaryResponse } from "../../types/api";
import { formatINR, formatNumber, formatSqft } from "../../lib/format";

interface MarketExplorerProps {
  market: MarketSummaryResponse | null;
  apiOffline: boolean;
  isRetrying?: boolean;
  errorMessage?: string | null;
  onRetry?: () => void;
}

const CITY_COLORS: Record<string, string> = {
  Bangalore: "#191714",
  Pune: "#2F6F55",
  Mumbai: "#C9844E",
  Nagpur: "#8A8175",
};

export function MarketExplorer({
  market,
  apiOffline,
  isRetrying = false,
  errorMessage,
  onRetry,
}: MarketExplorerProps) {
  const cities = market?.cities ?? [];

  const chartData = cities.map((c) => ({
    city: c.city,
    medianLakhs: Number((c.median_amount_inr / 1e5).toFixed(2)),
    medianPpsf: Math.round(c.median_eda_price_per_sqft),
    n: c.n_records,
  }));

  return (
    <section
      id="markets"
      className="scroll-mt-[84px] bg-[var(--surface-cream)] px-5 py-12 sm:px-8 lg:px-10 lg:py-16"
    >
      <div className="mx-auto w-full max-w-[1440px]">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border-subtle)] pb-5">
        <div>
          <span className="text-[12px] font-medium uppercase tracking-[0.09em] text-[var(--ink-muted)]">
            Supported-City Dataset Explorer
          </span>
          <h2 className="mt-1 font-display text-[clamp(1.9rem,3.2vw,2.75rem)] font-semibold tracking-[-0.025em] text-[var(--ink-primary)]">
            Historical Listing Distribution
          </h2>
          <p className="mt-1.5 max-w-3xl text-[14.5px] leading-relaxed text-[var(--ink-secondary)]">
            {market?.label ??
              "Summary of eligible historical scraped residential flat listings (NOT current 2026 market prices or official valuations)."}
          </p>
        </div>
        <span className="rounded-full border border-[var(--border-subtle)] bg-white px-4 py-1.5 text-[12px] font-medium text-[var(--ink-secondary)]">
          Source: GET /market/summary
        </span>
      </div>

      {apiOffline || cities.length === 0 ? (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-white p-6 text-[13.5px] text-[var(--ink-secondary)]">
          <span>
            {errorMessage
              ? errorMessage
              : apiOffline
                ? "FastAPI backend is offline. Start the server to load live city-wise historical statistics."
                : "Loading city-wise historical statistics…"}
          </span>
          {onRetry && (
            <button
              type="button"
              disabled={isRetrying}
              onClick={onRetry}
              className="rounded-full border border-[var(--border-subtle)] bg-[var(--surface-pill)] px-4 py-1.5 text-[12px] font-semibold text-[var(--ink-primary)] hover:bg-[var(--surface-cream)] disabled:opacity-60 cursor-pointer"
            >
              {isRetrying ? "Retrying…" : "Retry Market Data"}
            </button>
          )}
        </div>
      ) : (
        <>
          {/* 4-City Editorial Comparative Cards */}
          <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {cities.map((c) => {
              const isNagpur = c.city === "Nagpur";
              const isMumbai = c.city === "Mumbai";
              return (
                <article
                  key={c.city}
                  className="flex flex-col justify-between rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-white p-5"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display text-[22px] font-semibold text-[var(--ink-primary)]">
                        {c.city}
                      </h3>
                      <span className="rounded-full bg-[var(--surface-cream)] px-3 py-0.5 text-[12px] font-semibold text-[var(--ink-secondary)] tabular-nums">
                        {c.share_pct.toFixed(1)}%
                      </span>
                    </div>

                    <div className="mt-3 font-condensed text-[40px] font-bold leading-none text-[var(--ink-primary)] tabular-nums">
                      {formatINR(c.median_amount_inr)}
                    </div>
                    <div className="mt-1.5 text-[13px] text-[var(--ink-secondary)]">
                      Median asking price · n = {formatNumber(c.n_records)}
                    </div>

                    <dl className="mt-4 grid grid-cols-2 gap-x-3 gap-y-3 border-t border-[var(--border-subtle)] pt-4 text-[13.5px]">
                      <div>
                        <dt className="text-[11.5px] uppercase tracking-[0.04em] text-[var(--ink-muted)]">
                          Med. Area
                        </dt>
                        <dd className="mt-0.5 font-semibold text-[var(--ink-primary)] tabular-nums">
                          {formatSqft(c.median_area_sqft)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[11.5px] uppercase tracking-[0.04em] text-[var(--ink-muted)]">
                          EDA ₹/sqft
                        </dt>
                        <dd className="mt-0.5 font-semibold text-[var(--ink-primary)] tabular-nums">
                          ₹{formatNumber(c.median_eda_price_per_sqft)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[11.5px] uppercase tracking-[0.04em] text-[var(--ink-muted)]">
                          Carpet Share
                        </dt>
                        <dd className="mt-0.5 font-semibold text-[var(--ink-primary)] tabular-nums">
                          {c.carpet_pct.toFixed(1)}%
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[11.5px] uppercase tracking-[0.04em] text-[var(--ink-muted)]">
                          &gt; ₹10 Cr
                        </dt>
                        <dd className="mt-0.5 font-semibold text-[var(--ink-primary)] tabular-nums">
                          {formatNumber(c.extreme_gt_10cr_count)}
                        </dd>
                      </div>
                    </dl>
                  </div>

                  {(isNagpur || isMumbai) && (
                    <div className="mt-4 flex items-start gap-2 rounded-xl bg-[#FDF4EA] px-3 py-2.5 text-[12px] leading-snug text-[#7C4711]">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--semantic-warn)]" aria-hidden="true" />
                      <span>
                        {isNagpur
                          ? "Low sample size (312 eligible rows total). High uncertainty."
                          : "Wide dispersion; 76.7% of all >₹10 Cr listings."}
                      </span>
                    </div>
                  )}
                </article>
              );
            })}
          </div>

          {/* Comparative Recharts Visualizations */}
          <div className="mt-6 grid gap-5 lg:grid-cols-2">
            <div className="rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-white p-5 sm:p-6">
              <h3 className="font-display text-[17px] font-semibold text-[var(--ink-primary)]">
                Median Asking Price by City (Lac INR)
              </h3>
              <p className="mt-0.5 text-[12px] text-[var(--ink-muted)]">
                Historical dataset medians — no listing observation dates available.
              </p>
              <div className="mt-4 h-[250px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E8E2D9" vertical={false} />
                    <XAxis dataKey="city" tick={{ fontSize: 12, fill: "#191714" }} />
                    <YAxis tick={{ fontSize: 11, fill: "#625B52" }} tickFormatter={(v: number) => `₹${v}L`} />
                    <Tooltip
                      formatter={(v: number) => [`₹${v.toFixed(1)} Lac`, "Median Asking Price"]}
                      contentStyle={{ backgroundColor: "#FFF", borderColor: "#DFD8CE", borderRadius: 12, fontSize: 12 }}
                    />
                    <Bar dataKey="medianLakhs" radius={[6, 6, 0, 0]} barSize={46}>
                      {chartData.map((d) => (
                        <Cell key={d.city} fill={CITY_COLORS[d.city] ?? "#191714"} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-white p-5 sm:p-6">
              <h3 className="font-display text-[17px] font-semibold text-[var(--ink-primary)]">
                Median EDA Price per sq.ft. by City (INR)
              </h3>
              <p className="mt-0.5 text-[12px] text-[var(--ink-muted)]">
                Computed for historical exploratory context only — excluded from model features.
              </p>
              <div className="mt-4 h-[250px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E8E2D9" vertical={false} />
                    <XAxis dataKey="city" tick={{ fontSize: 12, fill: "#191714" }} />
                    <YAxis tick={{ fontSize: 11, fill: "#625B52" }} tickFormatter={(v: number) => `₹${Math.round(v / 1000)}k`} />
                    <Tooltip
                      formatter={(v: number) => [`₹${v.toLocaleString("en-IN")}/sq.ft.`, "Median EDA ₹/sq.ft."]}
                      contentStyle={{ backgroundColor: "#FFF", borderColor: "#DFD8CE", borderRadius: 12, fontSize: 12 }}
                    />
                    <Bar dataKey="medianPpsf" radius={[6, 6, 0, 0]} barSize={46}>
                      {chartData.map((d) => (
                        <Cell key={d.city} fill={CITY_COLORS[d.city] ?? "#191714"} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Coverage warnings list */}
          {market?.coverage_warnings && market.coverage_warnings.length > 0 && (
            <div className="mt-5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-taupe)]/60 px-4 py-3 text-[12px] text-[var(--ink-secondary)]">
              <div className="font-semibold text-[var(--ink-primary)]">Data Coverage Disclosures</div>
              <ul className="mt-1 list-disc pl-4 space-y-0.5">
                {market.coverage_warnings.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
      </div>
    </section>
  );
}
