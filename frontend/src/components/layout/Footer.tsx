import { ExternalLink } from "lucide-react";
import { API_CONFIG } from "../../lib/api";

interface FooterProps {
  modelVersion?: string | null;
}

export function Footer({ modelVersion }: FooterProps) {
  const docsUrl = API_CONFIG.docsUrl;

  return (
    <footer className="bg-[var(--surface-dark)] px-4 py-12 text-[var(--ink-on-dark)] sm:px-6 lg:px-10">
      <div className="grid gap-8 border-b border-white/10 pb-8 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <div className="font-display text-[22px] font-semibold tracking-[-0.02em]">
            ESTATE<span className="font-normal">IQ</span>
          </div>
          <p className="mt-1 text-[13px] text-[var(--ink-on-dark-muted)]">
            Intelligent Property Price Estimation
          </p>
          <p className="mt-3 max-w-md text-[12px] leading-relaxed text-[var(--ink-on-dark-muted)]">
            Pooled multi-city residential flat asking-price estimation platform with group-aware split conformal
            prediction intervals and exact TreeSHAP explainability.
          </p>
        </div>

        <div>
          <div className="text-[11px] font-medium uppercase tracking-[0.08em] text-[var(--ink-on-dark-muted)]">
            Model &amp; Resources
          </div>
          <ul className="mt-3 space-y-2 text-[13px] text-[var(--ink-on-dark)]">
            <li>
              Serving version:{" "}
              <span className="font-mono text-[12px] text-[var(--accent-peach)]">
                {modelVersion ?? "v1.0.0-conformal"}
              </span>
            </li>
            <li>
              {docsUrl ? (
                <a
                  href={docsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 hover:text-[var(--accent-peach)] transition-colors"
                >
                  <span>FastAPI Swagger Docs</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              ) : (
                <span className="text-[var(--ink-on-dark-muted)]">
                  FastAPI Swagger Docs (backend not configured)
                </span>
              )}
            </li>
            <li>
              <a
                href="https://www.kaggle.com/datasets/juhibhojani/house-price"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 hover:text-[var(--accent-peach)] transition-colors"
              >
                <span>Dataset Source (CDLA-Sharing-1.0)</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </li>
          </ul>
        </div>

        <div>
          <div className="text-[11px] font-medium uppercase tracking-[0.08em] text-[var(--ink-on-dark-muted)]">
            Critical Disclosures
          </div>
          <ul className="mt-3 space-y-1.5 text-[12px] leading-relaxed text-[var(--ink-on-dark-muted)]">
            <li>Historical scraped asking prices only — not verified registered transaction values.</li>
            <li>No verified listing observation dates or timestamps exist in the source dataset.</li>
            <li>Estimates do not represent current 2026 market valuations.</li>
            <li>Architectural imagery across this site is decorative and does not depict dataset listings.</li>
          </ul>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-[var(--ink-on-dark-muted)]">
        <span>EstateIQ · Research &amp; Prototype Valuation Platform</span>
        <span>Bangalore · Pune · Mumbai · Nagpur</span>
      </div>
    </footer>
  );
}
