import { motion } from "framer-motion";
import { AlertCircle, Info } from "lucide-react";
import type { ExplanationResponse, IntervalLevel, PredictionResponse } from "../../types/api";
import { PredictionIntervalBand } from "./PredictionIntervalBand";
import { ShapContributionChart } from "./ShapContributionChart";
import { WarningPanel } from "./WarningPanel";

interface ResultsSectionProps {
  prediction: PredictionResponse | null;
  predictionError: string | null;
  explanation: ExplanationResponse | null;
  explanationError: string | null;
  isPredicting: boolean;
  isExplaining: boolean;
  activeIntervalLevel: IntervalLevel;
  onSelectIntervalLevel: (lvl: IntervalLevel) => void;
  onRetryExplain?: () => void;
}

export function ResultsSection({
  prediction,
  predictionError,
  explanation,
  explanationError,
  isPredicting,
  isExplaining,
  activeIntervalLevel,
  onSelectIntervalLevel,
  onRetryExplain,
}: ResultsSectionProps) {
  if (!isPredicting && !prediction && !predictionError) {
    return (
      <section id="explain" className="scroll-mt-[84px] rounded-[var(--radius-card)] border border-dashed border-[var(--border-subtle)] bg-[var(--surface-cream)]/60 p-8 text-center">
        <h3 className="font-display text-[20px] font-semibold text-[var(--ink-primary)]">
          No Estimate Yet
        </h3>
        <p className="mx-auto mt-1.5 max-w-md text-[13.5px] text-[var(--ink-secondary)]">
          Complete the property specifications above and select <strong>Estimate Price</strong> to view the live
          asking-price prediction, conformal interval, warnings, and grouped SHAP attribution.
        </p>
      </section>
    );
  }

  if (predictionError) {
    return (
      <section
        id="explain"
        role="alert"
        className="scroll-mt-[84px] flex items-start gap-3 rounded-[var(--radius-card)] border border-[var(--semantic-err)]/40 bg-[#FDF2F2] p-5 text-[13.5px] text-[#7A201D]"
      >
        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
        <div>
          <div className="font-semibold">Prediction Request Failed</div>
          <p className="mt-1">{predictionError}</p>
        </div>
      </section>
    );
  }

  if (isPredicting) {
    return (
      <section id="explain" className="grid gap-5 lg:grid-cols-2" aria-busy="true">
        <div className="h-[320px] animate-pulse rounded-[var(--radius-card)] bg-[var(--surface-cream)]" />
        <div className="h-[320px] animate-pulse rounded-[var(--radius-card)] bg-[var(--surface-cream)]" />
      </section>
    );
  }

  if (!prediction) return null;

  return (
    <motion.section
      id="explain"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: "easeOut" }}
      className="scroll-mt-[84px] space-y-5"
      aria-live="polite"
    >
      {/* Headline Result Card */}
      <div className="rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-white p-6 sm:p-7">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="text-[11px] font-medium uppercase tracking-[0.08em] text-[var(--ink-muted)]">
              Estimated Asking Price · {prediction.city}
            </span>
            <div className="mt-1 font-condensed text-[clamp(2.5rem,5vw,3.6rem)] font-bold leading-none text-[var(--ink-primary)] tabular-nums">
              {prediction.estimated_price_display}
            </div>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] text-[var(--ink-secondary)] tabular-nums">
              <span>INR: ₹{Math.round(prediction.estimated_price_inr).toLocaleString("en-IN")}</span>
              <span>Lac: {prediction.estimated_price_lakh.toFixed(2)}</span>
              <span>Cr: {prediction.estimated_price_crore.toFixed(4)}</span>
              <span>log1p: {prediction.predicted_log_price.toFixed(4)}</span>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 text-[11.5px]">
            <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--surface-cream)] px-3 py-1 font-medium text-[var(--ink-primary)]">
              {prediction.model_version}
            </span>
            <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--surface-cream)] px-3 py-1 font-medium text-[var(--ink-secondary)]">
              Cal: {prediction.calibration_version}
            </span>
            <span className="rounded-full bg-[var(--accent-peach)]/30 px-3 py-1 font-semibold text-[var(--ink-on-accent)] tabular-nums">
              {activeIntervalLevel}% nominal interval
            </span>
          </div>
        </div>

        <p className="mt-4 border-t border-[var(--border-subtle)] pt-3 text-[12.5px] text-[var(--ink-secondary)]">
          {prediction.estimate_interpretation}
        </p>
      </div>

      {/* Asymmetric Conformal Interval + Warnings */}
      <div className="grid gap-5 lg:grid-cols-[1.25fr_1fr]">
        <PredictionIntervalBand
          prediction={prediction}
          activeLevel={activeIntervalLevel}
          onSelectLevel={onSelectIntervalLevel}
        />
        <div className="rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-white p-5 sm:p-6">
          <span className="text-[11px] font-medium uppercase tracking-[0.06em] text-[var(--ink-muted)]">
            Model Diagnostics &amp; Notices
          </span>
          <h3 className="mt-0.5 mb-3 font-display text-[19px] font-semibold text-[var(--ink-primary)]">
            Reliability &amp; Extrapolation Warnings
          </h3>
          <WarningPanel city={prediction.city} warnings={prediction.warnings} />
        </div>
      </div>

      {/* SHAP Explanation (independent error state — Scenario B handled gracefully!) */}
      {isExplaining ? (
        <div className="h-[360px] animate-pulse rounded-[var(--radius-card)] bg-[var(--surface-cream)]" />
      ) : explanation ? (
        <ShapContributionChart explanation={explanation} />
      ) : explanationError ? (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--surface-cream)] p-4 text-[13px] text-[var(--ink-secondary)]"
        >
          <div className="flex items-start gap-2.5">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--semantic-warn)]" aria-hidden="true" />
            <span>Prediction explanation is temporarily unavailable. The price estimate and conformal interval above remain valid.</span>
          </div>
          {onRetryExplain && (
            <button
              type="button"
              onClick={onRetryExplain}
              className="rounded-full border border-[var(--border-subtle)] bg-white px-3.5 py-1 text-[12px] font-semibold text-[var(--ink-primary)] hover:bg-[var(--surface-pill)] cursor-pointer"
            >
              Retry Explanation
            </button>
          )}
        </div>
      ) : null}
    </motion.section>
  );
}
