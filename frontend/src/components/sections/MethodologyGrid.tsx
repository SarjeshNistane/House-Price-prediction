import type { MetadataResponse } from "../../types/api";
import { assetUrl } from "../../lib/assets";

interface MethodologyGridProps {
  metadata: MetadataResponse | null;
}

const PANELS = [
  {
    num: "01",
    title: "Dataset Research & Cleaning",
    body:
      "Audited 187,531 raw scraped Indian listings across 81 cities. Filtered to the four v1 target cities (28,829 raw rows), removed 22,322 exact duplicates excluding Index, excluded 189 non-eligible rows (Call for Price / missing or invalid area), leaving 6,318 training-ready residential flats.",
    stat: "187,531 raw → 6,318 eligible",
    image: assetUrl("images/overview-lobby.jpg"),
    alt: "Minimalist architectural lobby (decorative imagery)",
  },
  {
    num: "02",
    title: "Feature Engineering & Leakage Control",
    body:
      "Unified Carpet and Super Area into square feet while preserving an explicit area_type indicator (+25% to +44% higher median ₹/sq.ft. on carpet listings). Strictly excluded Price (in rupees) (100% target leakage), Description, Index, Dimensions, Plot Area, Status, and unvalidated locality text.",
    stat: "16 approved input features",
    image: assetUrl("images/overview-balcony.jpg"),
    alt: "Contemporary apartment balcony (decorative imagery)",
  },
  {
    num: "03",
    title: "HGB_02 Regression & Log Target",
    body:
      "Trained HistGradientBoostingRegressor (max_iter=500, lr=0.03, max_depth=8, min_samples_leaf=15, l2=1.0) on log1p(amount_inr), reducing target skewness from +7.46 to +0.65. Direct expm1 inversion estimates the conditional geometric-mean / median asking price rather than the arithmetic mean.",
    stat: "Skew +7.46 → +0.65 (log1p)",
    image: assetUrl("images/overview-living.jpg"),
    alt: "Calm residential living room corner (decorative imagery)",
  },
  {
    num: "04",
    title: "Group-Aware Validation",
    body:
      "Union-Find grouped both near-duplicate listings and projected feature collisions into 6,081 unique groups. StratifiedGroupKFold (city + price quantile) isolated 5,052 development rows from 1,266 untouched test rows with zero leaked groups across dev, CV folds, and holdout test.",
    stat: "0 leaked groups across splits",
    image: null,
    alt: "",
  },
  {
    num: "05",
    title: "Conformal Calibration & TreeSHAP",
    body:
      "A separate v1.0.0-conformal estimator fit on 4,046 rows and calibrated on 1,006 rows (974 groups) yields finite-sample group-max quantiles for 80%, 90%, and 95% nominal coverage. Exact shap.TreeExplainer binds directly to that same estimator with machine-precision additivity (7.11e-14 on Task 06 audit).",
    stat: "q90 = 0.5505 · TreeSHAP exact",
    image: null,
    alt: "",
  },
  {
    num: "06",
    title: "Limitations & Responsible Use",
    body:
      "Source data contains no verified listing timestamps, micro-locality identifiers, or geographic coordinates. Predictions reflect historical asking prices only — never verified transactions or current 2026 market prices. Mumbai undercovers at 90% nominal (77.60%) and Nagpur has limited samples (n=63 test, R²=0.176).",
    stat: "Asking prices · No dates · No locality",
    image: null,
    alt: "",
  },
];

export function MethodologyGrid({ metadata }: MethodologyGridProps) {
  return (
    <section
      id="methodology"
      className="scroll-mt-[84px] relative overflow-hidden bg-[var(--surface-cream)] px-5 py-12 sm:px-8 lg:px-10 lg:py-16"
    >
      <div className="mx-auto w-full max-w-[1440px]">
      {/* Subtle watermark heading (AMBER HOUSE SPECIFICATION motif) */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none font-display text-[clamp(2.8rem,8.5vw,7.2rem)] font-bold leading-none tracking-[-0.03em] text-[var(--watermark-light)]"
      >
        SPECIFICATION
      </div>

      <div className="relative z-10 -mt-3 sm:-mt-5 flex flex-wrap items-end justify-between gap-4 pb-7">
        <div>
          <h2 className="font-display text-[clamp(1.9rem,3.1vw,2.6rem)] font-semibold tracking-[-0.02em] text-[var(--ink-primary)]">
            Every detail, carefully validated
          </h2>
          <p className="mt-1.5 max-w-2xl text-[14.5px] leading-relaxed text-[var(--ink-secondary)]">
            Six methodological pillars behind EstateIQ{" "}
            <span className="font-medium text-[var(--ink-primary)]">
              ({metadata?.model_version ?? "v1.0.0-conformal"})
            </span>
            . Architectural images below are decorative only.
          </p>
        </div>
      </div>

      {/* Alternating architectural photo + flat taupe specification grid */}
      <div className="relative z-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {PANELS.slice(0, 3).map((p, idx) => (
          <div key={p.num} className="grid grid-rows-2 gap-4">
            {idx % 2 === 0 ? (
              <>
                <figure className="h-full overflow-hidden rounded-xl bg-[var(--surface-taupe)]">
                  <img
                    src={p.image!}
                    alt={p.alt}
                    className="h-full w-full object-cover"
                    loading="lazy"
                  />
                </figure>
                <TaupeCard panel={p} />
              </>
            ) : (
              <>
                <TaupeCard panel={p} />
                <figure className="h-full overflow-hidden rounded-xl bg-[var(--surface-taupe)]">
                  <img
                    src={p.image!}
                    alt={p.alt}
                    className="h-full w-full object-cover"
                    loading="lazy"
                  />
                </figure>
              </>
            )}
          </div>
        ))}
      </div>

      <div className="relative z-10 mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {PANELS.slice(3, 6).map((p) => (
          <TaupeCard key={p.num} panel={p} />
        ))}
      </div>
      </div>
    </section>
  );
}

function TaupeCard({
  panel,
}: {
  panel: { num: string; title: string; body: string; stat: string };
}) {
  return (
    <article className="flex h-full flex-col justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-taupe)] p-6">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-condensed text-[18px] font-semibold tracking-[0.06em] text-[var(--ink-muted)]">
            {panel.num}
          </span>
          <span className="rounded-full bg-white/65 px-2.5 py-0.5 text-[11.5px] font-medium text-[var(--ink-primary)]">
            {panel.stat}
          </span>
        </div>
        <h3 className="mt-3 font-display text-[21px] font-semibold leading-snug text-[var(--ink-primary)]">
          {panel.title}
        </h3>
        <p className="mt-2.5 text-[14px] leading-relaxed text-[var(--ink-secondary)]">
          {panel.body}
        </p>
      </div>
    </article>
  );
}
