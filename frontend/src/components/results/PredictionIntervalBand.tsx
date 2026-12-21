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
    <div className="rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-[11px] font-medium uppercase tracking-[0.06em] text-[var(--ink-muted)]">
            Asymmetric Prediction Interval
          </span>
          <h3 className="font-display text-[19px] font-semibold text-[var(--ink-primary)]">
            {activeInterval.nominal_coverage_pct}% Nominal Conformal Range
          </h3>
        </div>

        <div className="inline-flex rounded-full border border-[var(--border-subtle)] bg-[var(--surface-pill)] p-1">
          {LEVELS.map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => onSelectLevel(lvl)}
              className={`rounded-full px-3 py-1 text-[12px] font-semibold transition-colors cursor-pointer tabular-nums ${
                lvl === activeLevel
                  ? "bg-[var(--surface-charcoal)] text-white"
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
          <div className="text-[10.5px] uppercase tracking-[0.05em] text-[var(--ink-muted)]">Lower Bound</div>
          <div className="mt-0.5 font-condensed text-[24px] font-semibold text-[var(--ink-primary)] tabular-nums">
            {activeInterval.lower_display}
          </div>
        </div>
        <div className="text-center">
          <div className="text-[10.5px] uppercase tracking-[0.05em] text-[var(--ink-muted)]">Point Estimate</div>
          <div className="mt-0.5 font-condensed text-[26px] font-bold text-[var(--accent-amber)] tabular-nums">
            {prediction.estimated_price_display}
          </div>
        </div>
        <div className="text-right">
          <div className="text-[10.5px] uppercase tracking-[0.05em] text-[var(--ink-muted)]">Upper Bound</div>
          <div className="mt-0.5 font-condensed text-[24px] font-semibold text-[var(--ink-primary)] tabular-nums">
            {activeInterval.upper_display}
          </div>
        </div>
      </div>

      {/* Linear INR bar demonstrating true exponential asymmetry (point estimate ≠ midpoint!) */}
      <div className="relative mt-5 h-10 w-full rounded-full bg-[var(--surface-cream)]" aria-hidden="true">
        <motion.div
          initial={false}
          animate={{ left: `${loPct}%`, width: `${Math.max(hiPct - loPct, 1)}%` }}
          transition={{ duration: 0.35, ease: "easeOut" }}
          className="absolute top-2 bottom-2 rounded-full bg-[var(--accent-peach)]/65 border border-[var(--accent-amber)]/60"
        />
        <motion.div
          initial={false}
          animate={{ left: `${estPct}%` }}
          transition={{ duration: 0.35, ease: "easeOut" }}
          className="absolute top-0 bottom-0 w-1 -translate-x-1/2 rounded-full bg-[var(--surface-charcoal)]"
        />
      </div>

      <div className="mt-2 flex items-center justify-between text-[11px] text-[var(--ink-muted)] tabular-nums">
        <span>{formatINR(axisMin)}</span>
        <span>Total width: {formatINR(activeInterval.width_inr)} (log q = {activeInterval.quantile_log.toFixed(4)})</span>
        <span>{formatINR(axisMax)}</span>
      </div>

      <p className="mt-4 rounded-xl bg-[var(--surface-cream)] px-3.5 py-2.5 text-[12px] leading-relaxed text-[var(--ink-secondary)]">
        Prediction interval estimated using group-aware split conformal calibration. Nominal coverage is pooled and
        does not guarantee equivalent coverage for every city. Note that the point estimate is intentionally not the
        arithmetic midpoint of the INR range because intervals are symmetric in <code className="font-mono">log1p</code>{" "}
        space and asymmetric after <code className="font-mono">expm1</code> inversion.
      </p>
    </div>
  );
}
