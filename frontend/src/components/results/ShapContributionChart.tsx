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
import type { ExplanationResponse } from "../../types/api";
import { getFeatureLabel } from "../../lib/featureLabels";

interface ShapContributionChartProps {
  explanation: ExplanationResponse;
}

export function ShapContributionChart({ explanation }: ShapContributionChartProps) {
  const data = [...explanation.contributions]
    .sort((a, b) => Math.abs(b.shap_log_contribution) - Math.abs(a.shap_log_contribution))
    .slice(0, 12)
    .map((c) => ({
      name: getFeatureLabel(c.feature),
      value: c.shap_log_contribution,
      impactLabel: `${c.shap_log_contribution >= 0 ? "+" : ""}${c.shap_log_contribution.toFixed(2)}`,
      rawValue: c.value === null || c.value === undefined ? "Imputed" : String(c.value),
      direction: c.direction,
    }));

  const maxAbs = Math.max(
    0.1,
    ...data.map((d) => Math.abs(d.value))
  );

  return (
    <div className="glass-card rounded-[var(--radius-card)] p-6 sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="text-[12px] font-medium uppercase tracking-[0.06em] text-[var(--ink-muted)]">
            What Drove This Estimate
          </span>
          <h3 className="mt-0.5 font-display text-[22px] font-semibold text-[var(--ink-primary)]">
            How Each Feature Affected the Price
          </h3>
          <p className="mt-1 text-[13px] text-[var(--ink-secondary)]">
            Green bars push the estimate higher than average; terracotta bars pull it lower.
          </p>
        </div>
        <span className="rounded-full border border-[var(--border-subtle)] bg-white/75 px-3.5 py-1.5 text-[11.5px] font-medium text-[var(--ink-secondary)] backdrop-blur-sm tabular-nums">
          SHAP · log-scale impact
        </span>
      </div>

      {/* Additivity equation strip */}
      <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-[var(--surface-cream)]/85 px-4 py-3 text-[12.5px] tabular-nums">
        <div>
          <div className="text-[11px] uppercase tracking-[0.05em] text-[var(--ink-muted)]">Baseline Score</div>
          <div className="font-semibold text-[var(--ink-primary)]">{explanation.base_value_log.toFixed(4)}</div>
        </div>
        <div className="text-center">
          <div className="text-[11px] uppercase tracking-[0.05em] text-[var(--ink-muted)]">+ Feature Effect</div>
          <div className="font-semibold text-[var(--ink-primary)]">
            {explanation.sum_grouped_shap_log >= 0 ? "+" : ""}
            {explanation.sum_grouped_shap_log.toFixed(4)}
          </div>
        </div>
        <div className="text-right">
          <div className="text-[11px] uppercase tracking-[0.05em] text-[var(--ink-muted)]">= Final Score</div>
          <div className="font-semibold text-[var(--ink-primary)]">{explanation.predicted_log_price.toFixed(4)}</div>
        </div>
      </div>

      {/* Horizontal diverging Recharts bar chart with direct value labels */}
      <div className="mt-5 h-[360px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            layout="vertical"
            margin={{ top: 6, right: 48, left: 10, bottom: 6 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(25,23,20,0.08)" horizontal={false} />
            <XAxis
              type="number"
              domain={[-maxAbs * 1.28, maxAbs * 1.28]}
              tick={{ fontSize: 11, fill: "#625B52" }}
              tickFormatter={(v: number) => (v > 0 ? `+${v.toFixed(2)}` : v.toFixed(2))}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              type="category"
              dataKey="name"
              width={165}
              tick={{ fontSize: 12, fontWeight: 500, fill: "#191714" }}
              axisLine={false}
              tickLine={false}
            />
            <ReferenceLine x={0} stroke="#191714" strokeWidth={1.4} />
            <Tooltip
              cursor={{ fill: "rgba(229,169,126,0.12)" }}
              formatter={(value: number, _name, props) => {
                const sign = value >= 0 ? "+" : "";
                return [`${sign}${value.toFixed(4)} (${props.payload.direction})`, `Value: ${props.payload.rawValue}`];
              }}
              contentStyle={{
                backgroundColor: "rgba(255,252,247,0.96)",
                borderColor: "#DFD8CE",
                borderRadius: 12,
                fontSize: 12.5,
              }}
            />
            <Bar dataKey="value" radius={[6, 6, 6, 6]} barSize={18}>
              {data.map((entry, idx) => (
                <Cell
                  key={`cell-${idx}`}
                  fill={entry.value >= 0 ? "#2F6F55" : "#A94735"}
                />
              ))}
              <LabelList
                dataKey="impactLabel"
                position="right"
                style={{ fill: "#191714", fontSize: 11, fontWeight: 600 }}
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Accessible legend */}
      <div className="mt-2 flex flex-wrap items-center gap-4 text-[11.5px] text-[var(--ink-secondary)]">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-[var(--semantic-pos)]" />
          Positive (+ pushes estimate higher)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-[var(--semantic-neg)]" />
          Negative (− pushes estimate lower)
        </span>
      </div>

      <p className="mt-3 text-[11.5px] leading-relaxed text-[var(--ink-muted)]">
        {explanation.interpretation_notice}
      </p>
    </div>
  );
}
