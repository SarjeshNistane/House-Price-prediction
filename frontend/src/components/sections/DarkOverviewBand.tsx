import { motion } from "framer-motion";
import type { MetadataResponse, PerformanceResponse } from "../../types/api";
import { formatNumber } from "../../lib/format";
import { assetUrl } from "../../lib/assets";

interface DarkOverviewBandProps {
  metadata: MetadataResponse | null;
  performance: PerformanceResponse | null;
}

const OVERVIEW_IMAGES = [
  {
    src: assetUrl("images/overview-lobby.jpg"),
    alt: "Minimalist limestone apartment lobby (decorative architectural imagery)",
    caption: "Warm Materiality · Decorative Imagery",
  },
  {
    src: assetUrl("images/overview-balcony.jpg"),
    alt: "Contemporary golden-hour apartment balcony (decorative architectural imagery)",
    caption: "Urban Residences · Decorative Imagery",
  },
  {
    src: assetUrl("images/overview-living.jpg"),
    alt: "Calm cream residential interior (decorative architectural imagery)",
    caption: "Interior Proportion · Decorative Imagery",
  },
];

export function DarkOverviewBand({ metadata, performance }: DarkOverviewBandProps) {
  const totalEligible =
    metadata && performance?.independent_test_overall?.n_obs != null
      ? metadata.fit_rows + metadata.cal_rows + performance.independent_test_overall.n_obs
      : null;

  const featureCount = metadata
    ? metadata.feature_schema.numeric.length +
      metadata.feature_schema.binary.length +
      metadata.feature_schema.categorical.length
    : 16;

  return (
    <section className="relative overflow-hidden bg-[var(--surface-dark)] px-5 py-12 text-[var(--ink-on-dark)] sm:px-8 lg:px-10 lg:py-16">
      <div className="mx-auto w-full max-w-[1440px]">
      {/* Giant low-contrast watermark heading (AMBER HOUSE motif) */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none font-display text-[clamp(3.8rem,10.5vw,8.8rem)] font-bold leading-none tracking-[-0.03em] text-[var(--watermark-dark)]"
      >
        OVERVIEW
      </div>

      <motion.div
        initial={{ opacity: 0, y: 14 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.2 }}
        transition={{ duration: 0.5 }}
        className="relative z-10 -mt-4 sm:-mt-7 grid gap-8 lg:grid-cols-[1.15fr_1.85fr] lg:items-end"
      >
        <div>
          <p className="max-w-xl text-[15.5px] leading-relaxed text-[var(--ink-on-dark-muted)]">
            EstateIQ is a statistical asking-price estimation platform trained on deduplicated,
            historical Indian residential flat listings — <strong className="text-[var(--ink-on-dark)]">not</strong> a live
            property marketplace or verified transaction registry.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-4">
          <div className="border-t border-white/15 pt-3.5">
            <div className="text-[12px] font-medium uppercase tracking-[0.06em] text-[var(--ink-on-dark-muted)]">
              Training-Ready
            </div>
            <div className="mt-1.5 font-condensed text-[40px] sm:text-[46px] font-semibold leading-none tabular-nums">
              {totalEligible != null ? formatNumber(totalEligible) : "—"}
            </div>
            <div className="mt-1.5 text-[12.5px] text-[var(--ink-on-dark-muted)]">eligible listings</div>
          </div>

          <div className="border-t border-white/15 pt-3.5">
            <div className="text-[12px] font-medium uppercase tracking-[0.06em] text-[var(--ink-on-dark-muted)]">
              Target Cities
            </div>
            <div className="mt-1.5 font-condensed text-[40px] sm:text-[46px] font-semibold leading-none tabular-nums">
              {metadata?.supported_cities.length ?? 4}
            </div>
            <div className="mt-1.5 text-[12.5px] text-[var(--ink-on-dark-muted)]">BLR · PNQ · BOM · NAG</div>
          </div>

          <div className="border-t border-white/15 pt-3.5">
            <div className="text-[12px] font-medium uppercase tracking-[0.06em] text-[var(--ink-on-dark-muted)]">
              Model Features
            </div>
            <div className="mt-1.5 font-condensed text-[40px] sm:text-[46px] font-semibold leading-none tabular-nums">
              {featureCount}
            </div>
            <div className="mt-1.5 text-[12.5px] text-[var(--ink-on-dark-muted)]">leakage-free inputs</div>
          </div>

          <div className="border-t border-white/15 pt-3.5">
            <div className="text-[12px] font-medium uppercase tracking-[0.06em] text-[var(--ink-on-dark-muted)]">
              Conformal Cal.
            </div>
            <div className="mt-1.5 font-condensed text-[40px] sm:text-[46px] font-semibold leading-none tabular-nums">
              {metadata?.cal_groups != null ? formatNumber(metadata.cal_groups) : "—"}
            </div>
            <div className="mt-1.5 text-[12.5px] text-[var(--ink-on-dark-muted)]">calibration groups</div>
          </div>
        </div>
      </motion.div>

      {/* Tight 3-column architectural photograph row (AMBER HOUSE motif) */}
      <div className="relative z-10 mt-9 grid gap-4 sm:grid-cols-3">
        {OVERVIEW_IMAGES.map((img) => (
          <figure key={img.src} className="group overflow-hidden rounded-xl bg-[#26231f]">
            <div className="aspect-[16/11] overflow-hidden">
              <img
                src={img.src}
                alt={img.alt}
                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                loading="lazy"
              />
            </div>
            <figcaption className="px-3.5 py-2.5 text-[12px] tracking-[0.02em] text-[var(--ink-on-dark-muted)]">
              {img.caption}
            </figcaption>
          </figure>
        ))}
      </div>
      </div>
    </section>
  );
}
