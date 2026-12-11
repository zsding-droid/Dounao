export type ConsentValue = 'granted' | 'denied';

export type ConsentState = {
  ad_storage: ConsentValue;
  analytics_storage: ConsentValue;
  ad_user_data: ConsentValue;
  ad_personalization: ConsentValue;
};

export type ConsentPurposes = {
  ads: boolean;
  analytics: boolean;
  personalization: boolean;
};

export type ConsentVendors = {
  google: boolean;
  posthog: boolean;
};

export type ConsentRecord = {
  version: 2;
  decidedAt: string;
  purposes: ConsentPurposes;
  vendors: ConsentVendors;
  signals: ConsentState;
};

const env = (import.meta as { env?: Record<string, string | undefined> }).env ?? {};

const STORAGE_KEY = 'dounao-consent-v2';
const LEGACY_KEY = 'dounao-consent-v1';
export const CONSENT_EVENT = 'dounao:consent';
export const OPEN_CONSENT_EVENT = 'dounao:open-consent';
export const AD_CLIENT = 'ca-pub-1487092827868492';

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    adsbygoogle?: unknown[];
  }
}

const DENIED: ConsentState = {
  ad_storage: 'denied',
  analytics_storage: 'denied',
  ad_user_data: 'denied',
  ad_personalization: 'denied',
};

const DEFAULT_PURPOSES: ConsentPurposes = {
  ads: false,
  analytics: false,
  personalization: false,
};

const DEFAULT_VENDORS: ConsentVendors = {
  google: false,
  posthog: false,
};

let minorMode = false;

/** Un compte mineur garde les publicités non personnalisées, jamais les signaux personnalisés. */
function applyMinorMode(signals: ConsentState): ConsentState {
  if (!minorMode) return signals;
  return { ...signals, ad_user_data: 'denied', ad_personalization: 'denied' };
}

export function setMinorMode(value: boolean): void {
  if (minorMode === value) return;
  minorMode = value;
  const record = readConsent();
  if (record) pushConsent('update', applyMinorMode(record.signals));
}

export function isMinorMode(): boolean {
  return minorMode;
}

function signalsFrom(purposes: ConsentPurposes): ConsentState {
  return {
    ad_storage: purposes.ads ? 'granted' : 'denied',
    analytics_storage: purposes.analytics ? 'granted' : 'denied',
    ad_user_data: purposes.personalization ? 'granted' : 'denied',
    ad_personalization: purposes.personalization ? 'granted' : 'denied',
  };
}

function asBoolean(value: unknown): boolean {
  return value === true;
}

function parseRecord(raw: string | null): ConsentRecord | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<ConsentRecord>;
    if (parsed.version !== 2 || !parsed.signals || !parsed.purposes || !parsed.vendors) return null;
    return {
      version: 2,
      decidedAt: typeof parsed.decidedAt === 'string' ? parsed.decidedAt : new Date().toISOString(),
      purposes: {
        ads: asBoolean(parsed.purposes.ads),
        analytics: asBoolean(parsed.purposes.analytics),
        personalization: asBoolean(parsed.purposes.personalization),
      },
      vendors: {
        google: asBoolean(parsed.vendors.google),
        posthog: asBoolean(parsed.vendors.posthog),
      },
      signals: { ...DENIED, ...parsed.signals },
    };
  } catch {
    return null;
  }
}

/** Lit le consentement v2, avec migration silencieuse depuis l'ancien bandeau v1. */
export function readConsent(): ConsentRecord | null {
  const current = parseRecord(localStorage.getItem(STORAGE_KEY));
  if (current) return current;

  const legacyRaw = localStorage.getItem(LEGACY_KEY);
  if (!legacyRaw) return null;
  try {
    const legacy = JSON.parse(legacyRaw) as Partial<ConsentState>;
    const purposes: ConsentPurposes = {
      ads: legacy.ad_storage === 'granted',
      analytics: legacy.analytics_storage === 'granted',
      personalization: legacy.ad_personalization === 'granted',
    };
    const migrated: ConsentRecord = {
      version: 2,
      decidedAt: new Date().toISOString(),
      purposes,
      vendors: {
        google: purposes.ads,
        posthog: purposes.analytics,
      },
      signals: signalsFrom(purposes),
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(migrated));
    localStorage.removeItem(LEGACY_KEY);
    return migrated;
  } catch {
    return null;
  }
}

function pushConsent(action: 'default' | 'update', state: ConsentState): void {
  if (typeof window.gtag === 'function') {
    window.gtag('consent', action, state);
    return;
  }
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push(['consent', action, state]);
}

/** À appeler avant le chargement de tout script publicitaire. */
export function initConsentMode(): void {
  // Le default denied est déjà poussé par index.html avant le script AdSense.
  const record = readConsent();
  if (record) pushConsent('update', applyMinorMode(record.signals));
}

export function saveConsentChoices(purposes: ConsentPurposes, vendors: ConsentVendors): ConsentRecord {
  const normalized: ConsentPurposes = {
    ads: purposes.ads && vendors.google,
    analytics: purposes.analytics && vendors.posthog,
    personalization: purposes.personalization && vendors.google,
  };
  const record: ConsentRecord = {
    version: 2,
    decidedAt: new Date().toISOString(),
    purposes: normalized,
    vendors,
    signals: signalsFrom(normalized),
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(record));
  pushConsent('update', applyMinorMode(record.signals));
  window.dispatchEvent(new CustomEvent<ConsentRecord>(CONSENT_EVENT, { detail: record }));
  return record;
}

export function grantAll(): ConsentRecord {
  return saveConsentChoices(
    { ads: true, analytics: true, personalization: true },
    { google: true, posthog: true },
  );
}

export function denyAll(): ConsentRecord {
  return saveConsentChoices(DEFAULT_PURPOSES, DEFAULT_VENDORS);
}

export function hasAdConsent(): boolean {
  return readConsent()?.signals.ad_storage === 'granted';
}

export type AdSlotKey = 'feed' | 'result' | 'public';

const SLOT_ENV: Record<AdSlotKey, string | undefined> = {
  feed: env.VITE_ADSENSE_SLOT_FEED,
  result: env.VITE_ADSENSE_SLOT_RESULT,
  public: env.VITE_ADSENSE_SLOT_PUBLIC,
};

export function getAdSlot(key: AdSlotKey): string {
  return SLOT_ENV[key] || '';
}
