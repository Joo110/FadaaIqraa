const DEFAULT_TIMEOUT_MS = 20000;

function resolveOrigin(): string {
  return (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
}

function resolveBaseUrl(): string {
  return `${resolveOrigin()}/api/v1`;
}

function resolveTimeout(): number {
  const parsed = Number(import.meta.env.VITE_API_TIMEOUT_MS);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_TIMEOUT_MS;
}

export const apiConfig = {
  /** The address of the server itself, without the path of the API. Empty when the site and the API share an origin. */
  origin: resolveOrigin(),
  baseUrl: resolveBaseUrl(),
  timeoutMs: resolveTimeout(),
} as const;

export const siteConfig = {
  url: (import.meta.env.VITE_SITE_URL ?? '').trim().replace(/\/+$/, ''),
} as const;
