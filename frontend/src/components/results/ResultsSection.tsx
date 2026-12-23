import { lazy, Suspense } from "react";
import { motion } from "framer-motion";
import { AlertCircle, Info } from "lucide-react";
import type { ExplanationResponse, IntervalLevel, PredictionResponse } from "../../types/api";
import { PredictionIntervalBand } from "./PredictionIntervalBand";
import { WarningPanel } from "./WarningPanel";

const ShapContributionChart = lazy(() =>
  import("./ShapContributionChart").then((m) => ({ default: m.ShapContributionChart }))
);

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
      <section id="explain" className="glass-card scroll-mt-[84px] rounded-[var(--radius-card)] p-10 text-center">
        <h3 className="font-display text-[22px] font-semibold text-[var(--ink-primary)]">
          No Estimate Yet
        </h3>
        <p className="mx-auto mt-2 max-w-lg text-[14.5px] leading-relaxed text-[var(--ink-secondary)]">
          Fill in the property details above and click <strong>Estimate Price</strong> to see the expected asking
          price, likely price range, helpful notices, and what drove the estimate.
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
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: "easeOut" }}
        className="glass-card rounded-[var(--radius-card)] p-6 sm:p-8"
      >
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="text-[12px] font-medium uppercase tracking-[0.08em] text-[var(--ink-muted)]">
              Estimated Asking Price · {prediction.city}
            </span>
            <div className="mt-1.5 font-condensed text-[clamp(2.8rem,5.4vw,4.1rem)] font-bold leading-none text-[var(--ink-primary)] tabular-nums">
              {prediction.estimated_price_display}
            </div>
            <div className="mt-2.5 flex flex-wrap gap-x-5 gap-y-1 text-[13.5px] text-[var(--ink-secondary)] tabular-nums">
              <span>INR: ₹{Math.round(prediction.estimated_price_inr).toLocaleString("en-IN")}</span>
              <span>Lac: {prediction.estimated_price_lakh.toFixed(2)}</span>
              <span>Cr: {prediction.estimated_price_crore.toFixed(4)}</span>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 text-[12px]">
            <span className="rounded-full border border-[var(--border-subtle)] bg-white/75 px-3.5 py-1.5 font-medium text-[var(--ink-primary)] backdrop-blur-sm">
              Model {prediction.model_version}
            </span>
            <span className="rounded-full bg-[var(--accent-peach)]/35 px-3.5 py-1.5 font-semibold text-[var(--ink-on-accent)] tabular-nums">
              {activeIntervalLevel}% expected range
            </span>
          </div>
        </div>

        <p className="mt-4 border-t border-[var(--border-subtle)]/80 pt-3.5 text-[13.5px] leading-relaxed text-[var(--ink-secondary)]">
          Typical expected asking price based on historical listings — not a verified sale price or current 2026 market valuation.
        </p>
        <details className="mt-2 text-[12px] text-[var(--ink-muted)]">
          <summary className="cursor-pointer font-medium hover:text-[var(--ink-primary)]">
            Technical details
          </summary>
          <p className="mt-1.5 leading-relaxed">
            {prediction.estimate_interpretation} (<code className="font-mono">log1p: {prediction.predicted_log_price.toFixed(4)}</code>, calibration <code className="font-mono">{prediction.calibration_version}</code>).
          </p>
        </details>
      </motion.div>

      {/* Price Range + Helpful Notices */}
      <div className="grid gap-5 lg:grid-cols-[1.25fr_1fr]">
        <PredictionIntervalBand
          prediction={prediction}
          activeLevel={activeIntervalLevel}
          onSelectLevel={onSelectIntervalLevel}
        />
        <div className="glass-card rounded-[var(--radius-card)] p-6 sm:p-7">
          <span className="text-[12px] font-medium uppercase tracking-[0.06em] text-[var(--ink-muted)]">
            Confidence &amp; Limitations
          </span>
          <h3 className="mt-1 mb-3.5 font-display text-[21px] font-semibold text-[var(--ink-primary)]">
            Things to Keep in Mind
          </h3>
          <WarningPanel city={prediction.city} warnings={prediction.warnings} />
        </div>
      </div>

      {/* SHAP Explanation (independent error state — Scenario B handled gracefully!) */}
      {isExplaining ? (
        <div className="h-[360px] animate-pulse rounded-[var(--radius-card)] bg-[var(--surface-cream)]" />
      ) : explanation ? (
        <Suspense
          fallback={<div className="h-[360px] animate-pulse rounded-[var(--radius-card)] bg-[var(--surface-cream)]" />}
        >
          <ShapContributionChart explanation={explanation} />
        </Suspense>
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
