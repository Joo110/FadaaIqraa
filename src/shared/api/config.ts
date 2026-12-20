const DEFAULT_TIMEOUT_MS = 20000;

function resolveBaseUrl(): string {
  const configured = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
  return `${configured}/api/v1`;
}

function resolveTimeout(): number {
  const parsed = Number(import.meta.env.VITE_API_TIMEOUT_MS);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_TIMEOUT_MS;
}

export const apiConfig = {
  baseUrl: resolveBaseUrl(),
  timeoutMs: resolveTimeout(),
} as const;

export const siteConfig = {
  url: (import.meta.env.VITE_SITE_URL ?? '').trim().replace(/\/+$/, ''),
} as const;
