/** Pure, unit-testable API base URL resolver for local dev vs production hosting. */

export const UNCONFIGURED_API_MESSAGE =
  "Prediction services are not configured for this deployment. The website is available, but live estimates are temporarily unavailable.";

export interface ResolvedApiConfig {
  mode: "dev-proxy" | "configured" | "unconfigured";
  baseUrl: string | null;
  docsUrl: string | null;
  isConfigured: boolean;
  errorMessage: string | null;
}

export function resolveApiConfig(opts: {
  isDev: boolean;
  rawBaseUrl: string | undefined | null;
}): ResolvedApiConfig {
  const trimmed = (opts.rawBaseUrl ?? "").trim();

  if (!trimmed) {
    if (opts.isDev) {
      return {
        mode: "dev-proxy",
        baseUrl: "/api",
        docsUrl: "/api/docs",
        isConfigured: true,
        errorMessage: null,
      };
    }
    return {
      mode: "unconfigured",
      baseUrl: null,
      docsUrl: null,
      isConfigured: false,
      errorMessage: UNCONFIGURED_API_MESSAGE,
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      mode: "unconfigured",
      baseUrl: null,
      docsUrl: null,
      isConfigured: false,
      errorMessage: UNCONFIGURED_API_MESSAGE,
    };
  }

  const allowedProtocol = opts.isDev
    ? parsed.protocol === "https:" || parsed.protocol === "http:"
    : parsed.protocol === "https:";

  if (!allowedProtocol) {
    return {
      mode: "unconfigured",
      baseUrl: null,
      docsUrl: null,
      isConfigured: false,
      errorMessage: UNCONFIGURED_API_MESSAGE,
    };
  }

  const normalized = trimmed.replace(/\/+$/, "");
  return {
    mode: "configured",
    baseUrl: normalized,
    docsUrl: `${normalized}/docs`,
    isConfigured: true,
    errorMessage: null,
  };
}
