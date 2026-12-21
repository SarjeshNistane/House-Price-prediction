import { AlertTriangle } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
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

  const priceChartData = [...cities]
    .sort((a, b) => b.median_amount_inr - a.median_amount_inr)
    .map((c) => ({
      city: c.city,
      medianLakhs: Number((c.median_amount_inr / 1e5).toFixed(2)),
      label: formatINR(c.median_amount_inr),
      n: c.n_records,
    }));

  const ppsfChartData = [...cities]
    .sort((a, b) => b.median_eda_price_per_sqft - a.median_eda_price_per_sqft)
    .map((c) => ({
      city: c.city,
      medianPpsf: Math.round(c.median_eda_price_per_sqft),
      label: `₹${Math.round(c.median_eda_price_per_sqft).toLocaleString("en-IN")}/sqft`,
      n: c.n_records,
    }));

  return (
    <section
      id="markets"
      className="glass-band-light scroll-mt-[84px] px-5 py-12 sm:px-8 lg:px-10 lg:py-16"
    >
      <div className="mx-auto w-full max-w-[1440px]">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/20 pb-5">
        <div>
          <span className="text-[12px] font-medium uppercase tracking-[0.09em] text-[var(--accent-peach)]">
            Supported-City Dataset Explorer
          </span>
          <h2 className="mt-1 font-display text-[clamp(1.9rem,3.2vw,2.75rem)] font-semibold tracking-[-0.025em] text-white drop-shadow-sm">
            Historical Listing Distribution
          </h2>
          <p className="mt-1.5 max-w-3xl text-[14.5px] leading-relaxed text-[#f4f1ec]/85">
            {market?.label ??
              "Summary of eligible historical scraped residential flat listings (NOT current 2026 market prices or official valuations)."}
          </p>
        </div>
        <span className="rounded-full border border-white/30 bg-white/15 px-4 py-1.5 text-[12px] font-medium text-white backdrop-blur-md">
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
                  className="glass-card flex flex-col justify-between rounded-[var(--radius-card)] p-5 hover:-translate-y-0.5"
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

          {/* Comparative Ranked Real-Estate Charts */}
          <div className="mt-6 grid gap-5 lg:grid-cols-2">
            <div className="glass-card rounded-[var(--radius-card)] p-5 sm:p-6">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-display text-[19px] font-semibold text-[var(--ink-primary)]">
                    Typical Home Price by City
                  </h3>
                  <p className="mt-0.5 text-[12.5px] text-[var(--ink-secondary)]">
                    Ranked from highest to lowest historical median asking price.
                  </p>
                </div>
                <span className="shrink-0 rounded-full bg-white/70 px-2.5 py-0.5 text-[11px] font-medium text-[var(--ink-secondary)]">
                  INR
                </span>
              </div>
              <div className="mt-4 h-[260px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={priceChartData}
                    layout="vertical"
                    margin={{ top: 6, right: 78, left: 6, bottom: 6 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(25,23,20,0.08)" horizontal={false} />
                    <XAxis
                      type="number"
                      tick={{ fontSize: 11, fill: "#625B52" }}
                      tickFormatter={(v: number) => (v >= 100 ? `₹${(v / 100).toFixed(1)}Cr` : `₹${v}L`)}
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
                      formatter={(_v: number, _name, props) => [
                        `${props.payload.label} (n = ${props.payload.n.toLocaleString("en-IN")})`,
                        "Median Asking Price",
                      ]}
                      contentStyle={{ backgroundColor: "rgba(255,252,247,0.95)", borderColor: "#DFD8CE", borderRadius: 12, fontSize: 12.5 }}
                    />
                    <Bar dataKey="medianLakhs" radius={[0, 10, 10, 0]} barSize={32}>
                      {priceChartData.map((d) => (
                        <Cell key={d.city} fill={CITY_COLORS[d.city] ?? "#191714"} />
                      ))}
                      <LabelList
                        dataKey="label"
                        position="right"
                        style={{ fill: "#191714", fontSize: 12.5, fontWeight: 600 }}
                      />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="glass-card rounded-[var(--radius-card)] p-5 sm:p-6">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-display text-[19px] font-semibold text-[var(--ink-primary)]">
                    Typical Rate per sq.ft. by City
                  </h3>
                  <p className="mt-0.5 text-[12.5px] text-[var(--ink-secondary)]">
                    Historical context only — Mumbai leads by over 3× compared to Pune &amp; Bangalore.
                  </p>
                </div>
                <span className="shrink-0 rounded-full bg-white/70 px-2.5 py-0.5 text-[11px] font-medium text-[var(--ink-secondary)]">
                  ₹ / sqft
                </span>
              </div>
              <div className="mt-4 h-[260px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={ppsfChartData}
                    layout="vertical"
                    margin={{ top: 6, right: 98, left: 6, bottom: 6 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(25,23,20,0.08)" horizontal={false} />
                    <XAxis
                      type="number"
                      tick={{ fontSize: 11, fill: "#625B52" }}
                      tickFormatter={(v: number) => `₹${Math.round(v / 1000)}k`}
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
                      formatter={(_v: number, _name, props) => [
                        `${props.payload.label} (n = ${props.payload.n.toLocaleString("en-IN")})`,
                        "Median Rate / sq.ft.",
                      ]}
                      contentStyle={{ backgroundColor: "rgba(255,252,247,0.95)", borderColor: "#DFD8CE", borderRadius: 12, fontSize: 12.5 }}
                    />
                    <Bar dataKey="medianPpsf" radius={[0, 10, 10, 0]} barSize={32}>
                      {ppsfChartData.map((d) => (
                        <Cell key={d.city} fill={CITY_COLORS[d.city] ?? "#191714"} />
                      ))}
                      <LabelList
                        dataKey="label"
                        position="right"
                        style={{ fill: "#191714", fontSize: 12.5, fontWeight: 600 }}
                      />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Coverage warnings list */}
          {market?.coverage_warnings && market.coverage_warnings.length > 0 && (
            <div className="glass-card mt-5 rounded-xl px-5 py-3.5 text-[12.5px] text-[var(--ink-secondary)]">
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
