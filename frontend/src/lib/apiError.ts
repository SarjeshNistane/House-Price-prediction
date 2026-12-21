/** Typed API error model preserving status, endpoint, category, retryability & safe body. */

export type ApiErrorCategory =
  | "NOT_CONFIGURED"
  | "NETWORK_ERROR"
  | "TIMEOUT"
  | "CANCELLED"
  | "HTTP_400"
  | "HTTP_422"
  | "HTTP_429"
  | "HTTP_500"
  | "HTTP_502"
  | "HTTP_503"
  | "UNKNOWN";

export function classifyHttpStatus(status: number): ApiErrorCategory {
  if (status === 400) return "HTTP_400";
  if (status === 422) return "HTTP_422";
  if (status === 429) return "HTTP_429";
  if (status === 500) return "HTTP_500";
  if (status === 502) return "HTTP_502";
  if (status === 503) return "HTTP_503";
  return "UNKNOWN";
}

export function isRetryableCategory(category: ApiErrorCategory): boolean {
  return (
    category === "NETWORK_ERROR" ||
    category === "TIMEOUT" ||
    category === "HTTP_429" ||
    category === "HTTP_502" ||
    category === "HTTP_503"
  );
}

export class ApiError extends Error {
  status: number;
  endpoint: string;
  category: ApiErrorCategory;
  retryable: boolean;
  body: unknown;

  constructor(opts: {
    status: number;
    endpoint: string;
    message: string;
    category?: ApiErrorCategory;
    body?: unknown;
  }) {
    super(opts.message);
    this.name = "ApiError";
    this.status = opts.status;
    this.endpoint = opts.endpoint;
    this.category = opts.category ?? classifyHttpStatus(opts.status);
    this.retryable = isRetryableCategory(this.category);
    this.body = opts.body ?? null;
  }
}

export function extractSafeErrorMessage(body: unknown, status: number): string {
  if (body && typeof body === "object") {
    const obj = body as { message?: unknown; detail?: unknown };
    if (typeof obj.message === "string" && obj.message.trim()) return obj.message;
    if (typeof obj.detail === "string" && obj.detail.trim()) return obj.detail;
    if (Array.isArray(obj.detail) && obj.detail[0] && typeof obj.detail[0] === "object") {
      const first = obj.detail[0] as { msg?: unknown };
      if (typeof first.msg === "string" && first.msg.trim()) return first.msg;
    }
  }
  return `Request failed (${status})`;
}
