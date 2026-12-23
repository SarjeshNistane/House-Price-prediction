import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { assetUrl } from "../../lib/assets";
import { useDialogFocus } from "../../lib/useDialogFocus";

const GALLERY_ITEMS = [
  {
    src: assetUrl("images/hero-residence.jpg"),
    title: "Twilight Cantilever Study",
    caption: "Decorative architectural imagery — not an actual dataset listing.",
  },
  {
    src: assetUrl("images/overview-lobby.jpg"),
    title: "Limestone Entrance Lobby",
    caption: "Decorative architectural imagery — not an actual dataset listing.",
  },
  {
    src: assetUrl("images/overview-balcony.jpg"),
    title: "Golden-Hour Balcony Detail",
    caption: "Decorative architectural imagery — not an actual dataset listing.",
  },
  {
    src: assetUrl("images/overview-living.jpg"),
    title: "Quiet Interior Proportion",
    caption: "Decorative architectural imagery — not an actual dataset listing.",
  },
];

export function ArchitectureGallery() {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const lightboxRef = useRef<HTMLDivElement | null>(null);
  useDialogFocus(lightboxOpen, lightboxRef);

  const active = GALLERY_ITEMS[selectedIdx];

  useEffect(() => {
    if (!lightboxOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightboxOpen(false);
      if (e.key === "ArrowRight") setSelectedIdx((i) => (i + 1) % GALLERY_ITEMS.length);
      if (e.key === "ArrowLeft") setSelectedIdx((i) => (i - 1 + GALLERY_ITEMS.length) % GALLERY_ITEMS.length);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightboxOpen]);

  return (
    <section className="glass-band-white px-5 py-12 sm:px-8 lg:px-10 lg:py-16">
      <div className="mx-auto w-full max-w-[1440px]">
      {/* Wide architectural banner with giant watermark GALLERY (AMBER HOUSE motif) */}
      <button
        type="button"
        onClick={() => setLightboxOpen(true)}
        aria-label={`Open ${active.title} in lightbox`}
        className="group relative block w-full overflow-hidden rounded-[var(--radius-hero)] bg-[#1f1c18] text-left cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-peach)]"
      >
        <div className="relative h-[300px] sm:h-[400px] lg:h-[460px]">
          <img
            src={active.src}
            alt={active.title}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.02]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/15 to-black/25" />

          <div
            aria-hidden="true"
            className="pointer-events-none select-none absolute inset-x-0 top-5 text-center font-display text-[clamp(3.4rem,10vw,8.5rem)] font-bold leading-none tracking-[-0.03em] text-white/30"
          >
            GALLERY
          </div>

          <div className="absolute bottom-5 left-6 right-6 flex flex-wrap items-end justify-between gap-2 text-white">
            <div>
              <div className="font-display text-[22px] font-semibold">{active.title}</div>
              <div className="text-[13px] text-white/85">{active.caption}</div>
            </div>
            <span className="rounded-full bg-black/45 px-3.5 py-1.5 text-[12px] font-medium backdrop-blur-sm">
              Click to expand
            </span>
          </div>
        </div>
      </button>

      {/* Four selectable thumbnails */}
      <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
        {GALLERY_ITEMS.map((item, idx) => {
          const isCurrent = idx === selectedIdx;
          return (
            <button
              key={item.src}
              type="button"
              onClick={() => setSelectedIdx(idx)}
              aria-pressed={isCurrent}
              className={`group overflow-hidden rounded-xl border transition-all cursor-pointer text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-peach)] ${
                isCurrent
                  ? "border-[var(--surface-charcoal)] ring-1 ring-[var(--surface-charcoal)]"
                  : "border-[var(--border-subtle)] opacity-85 hover:opacity-100"
              }`}
            >
              <div className="aspect-[16/10] overflow-hidden bg-[var(--surface-cream)]">
                <img
                  src={item.src}
                  alt={item.title}
                  className="h-full w-full object-cover"
                  loading="lazy"
                />
              </div>
              <div className="px-3 py-2.5 text-[12.5px] font-medium text-[var(--ink-primary)] truncate">
                {item.title}
              </div>
            </button>
          );
        })}
      </div>

      {/* Accessible Lightbox */}
      <AnimatePresence>
        {lightboxOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            role="dialog"
            aria-modal="true"
            aria-label={active.title}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
            onClick={() => setLightboxOpen(false)}
          >
            <div
              ref={lightboxRef}
              tabIndex={-1}
              className="relative max-w-5xl w-full focus:outline-none"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setLightboxOpen(false)}
                aria-label="Close lightbox"
                className="absolute -top-12 right-0 inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>

              <img
                src={active.src}
                alt={active.title}
                className="max-h-[75vh] w-full rounded-2xl object-contain bg-black"
              />

              <div className="mt-3 flex items-center justify-between gap-4 text-white">
                <div>
                  <div className="font-display text-[17px] font-semibold">{active.title}</div>
                  <div className="text-[12px] text-white/75">{active.caption}</div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedIdx((i) => (i - 1 + GALLERY_ITEMS.length) % GALLERY_ITEMS.length)}
                    aria-label="Previous image"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 cursor-pointer"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedIdx((i) => (i + 1) % GALLERY_ITEMS.length)}
                    aria-label="Next image"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 cursor-pointer"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      </div>
    </section>
  );
}
