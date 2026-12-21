import { motion } from "framer-motion";
import type { IntervalLevel, PredictionResponse } from "../../types/api";
import { formatINR } from "../../lib/format";

interface PredictionIntervalBandProps {
  prediction: PredictionResponse;
  activeLevel: IntervalLevel;
  onSelectLevel: (lvl: IntervalLevel) => void;
}

const LEVELS: IntervalLevel[] = [80, 90, 95];

export function PredictionIntervalBand({
  prediction,
  activeLevel,
  onSelectLevel,
}: PredictionIntervalBandProps) {
  const activeInterval =
    prediction.all_intervals[String(activeLevel)] ?? prediction.prediction_interval;
  const maxInterval = prediction.all_intervals["95"] ?? activeInterval;

  // Linear INR axis grounded on the widest (95%) interval so asymmetry is visually honest!
  const axisMin = Math.max(0, maxInterval.lower_inr * 0.88);
  const axisMax = maxInterval.upper_inr * 1.08;
  const span = Math.max(axisMax - axisMin, 1);

  const toPct = (v: number) => Math.min(100, Math.max(0, ((v - axisMin) / span) * 100));
  const loPct = toPct(activeInterval.lower_inr);
  const hiPct = toPct(activeInterval.upper_inr);
  const estPct = toPct(prediction.estimated_price_inr);

  return (
    <div className="glass-card rounded-[var(--radius-card)] p-6 sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-[12px] font-medium uppercase tracking-[0.06em] text-[var(--ink-muted)]">
            Estimated Price Range
          </span>
          <h3 className="mt-0.5 font-display text-[21px] font-semibold text-[var(--ink-primary)]">
            {activeInterval.nominal_coverage_pct}% Expected Price Range
          </h3>
        </div>

        <div className="inline-flex rounded-full border border-[var(--border-subtle)] bg-white/80 p-1 backdrop-blur-sm">
          {LEVELS.map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => onSelectLevel(lvl)}
              className={`rounded-full px-3.5 py-1 text-[12.5px] font-semibold transition-all cursor-pointer tabular-nums ${
                lvl === activeLevel
                  ? "bg-[var(--surface-charcoal)] text-white shadow-sm"
                  : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              }`}
            >
              {lvl}%
            </button>
          ))}
        </div>
      </div>

      {/* Numeric endpoints */}
      <div className="mt-5 grid grid-cols-3 gap-2 text-center sm:text-left">
        <div>
          <div className="text-[11.5px] font-medium uppercase tracking-[0.05em] text-[var(--ink-muted)]">Low End</div>
          <div className="mt-1 font-condensed text-[28px] font-semibold text-[var(--ink-primary)] tabular-nums">
            {activeInterval.lower_display}
          </div>
        </div>
        <div className="text-center">
          <div className="text-[11.5px] font-medium uppercase tracking-[0.05em] text-[var(--ink-muted)]">Estimated Price</div>
          <div className="mt-1 font-condensed text-[30px] font-bold text-[var(--accent-amber)] tabular-nums">
            {prediction.estimated_price_display}
          </div>
        </div>
        <div className="text-right">
          <div className="text-[11.5px] font-medium uppercase tracking-[0.05em] text-[var(--ink-muted)]">High End</div>
          <div className="mt-1 font-condensed text-[28px] font-semibold text-[var(--ink-primary)] tabular-nums">
            {activeInterval.upper_display}
          </div>
        </div>
      </div>

      {/* Linear INR bar demonstrating true exponential asymmetry (point estimate ≠ midpoint!) */}
      <div className="relative mt-5 h-10 w-full rounded-full bg-[var(--surface-cream)]/90 border border-white/60" aria-hidden="true">
        <motion.div
          initial={false}
          animate={{ left: `${loPct}%`, width: `${Math.max(hiPct - loPct, 1)}%` }}
          transition={{ duration: 0.4, ease: "easeOut" }}
          className="absolute top-1.5 bottom-1.5 rounded-full bg-gradient-to-r from-[var(--accent-peach)]/75 to-[var(--accent-amber)]/65 border border-[var(--accent-amber)]/60 shadow-sm"
        />
        <motion.div
          initial={false}
          animate={{ left: `${estPct}%` }}
          transition={{ duration: 0.4, ease: "easeOut" }}
          className="absolute top-0 bottom-0 w-1.5 -translate-x-1/2 rounded-full bg-[var(--surface-charcoal)] shadow-md"
        />
      </div>

      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[12px] text-[var(--ink-muted)] tabular-nums">
        <span>{formatINR(axisMin)}</span>
        <span>Range spread: {formatINR(activeInterval.width_inr)}</span>
        <span>{formatINR(axisMax)}</span>
      </div>

      <div className="mt-4 rounded-xl bg-[var(--surface-cream)]/80 px-4 py-3 text-[13px] leading-relaxed text-[var(--ink-secondary)]">
        Similar historical listings typically fell within this range about{" "}
        <strong className="text-[var(--ink-primary)]">{activeInterval.nominal_coverage_pct}%</strong> of the time.
        Actual reliability can vary by city.
        <details className="mt-1.5 text-[12px] text-[var(--ink-muted)]">
          <summary className="cursor-pointer font-medium hover:text-[var(--ink-primary)]">
            How is this range calculated?
          </summary>
          <p className="mt-1 leading-relaxed">
            Built with group-aware split conformal calibration (<code className="font-mono">log q = {activeInterval.quantile_log.toFixed(4)}</code>).
            Coverage is pooled across all four cities and does not guarantee identical coverage in every city.
            Intervals are symmetric in <code className="font-mono">log1p</code> space, so the rupee range extends further upward than downward.
          </p>
        </details>
      </div>
    </div>
  );
}
