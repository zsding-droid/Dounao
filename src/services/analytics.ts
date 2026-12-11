import { CONSENT_EVENT, readConsent } from './ads';

const env = (import.meta as { env?: Record<string, string | undefined> }).env ?? {};
const API_KEY = env.VITE_POSTHOG_KEY || '';
const HOST = (env.VITE_POSTHOG_HOST || 'https://us.i.posthog.com').replace(/\/$/, '');

type Properties = Record<string, string | number | boolean | null | undefined>;

const pending: Array<{ event: string; properties: Properties }> = [];

function consented(): boolean {
  return readConsent()?.signals.analytics_storage === 'granted';
}

function send(event: string, properties: Properties): void {
  if (!API_KEY || !consented()) return;
  const body = JSON.stringify({
    api_key: API_KEY,
    event,
    properties: {
      ...properties,
      $current_url: window.location.href,
      consent_version: 2,
    },
  });
  void fetch(`${HOST}/capture/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body,
    keepalive: true,
  }).catch(() => {});
}

function flush(): void {
  while (pending.length > 0) {
    const item = pending.shift();
    if (item) send(item.event, item.properties);
  }
}

window.addEventListener(CONSENT_EVENT, () => {
  if (consented()) flush();
});

/** Événement produit minimal, sans identifiant personnel et uniquement si l'analytics est consenti. */
export function track(event: string, properties: Properties = {}): void {
  if (!consented()) {
    pending.push({ event, properties });
    if (pending.length > 50) pending.shift();
    return;
  }
  send(event, properties);
}

export function trackPageView(path: string): void {
  track('$pageview', { path });
}

export function analyticsConfigured(): boolean {
  return Boolean(API_KEY);
}
