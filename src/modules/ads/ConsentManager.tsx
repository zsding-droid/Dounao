import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  CONSENT_EVENT,
  OPEN_CONSENT_EVENT,
  readConsent,
  saveConsentChoices,
  type ConsentPurposes,
  type ConsentRecord,
  type ConsentVendors,
} from '../../services/ads';

const EMPTY_PURPOSES: ConsentPurposes = {
  ads: false,
  analytics: false,
  personalization: false,
};

const EMPTY_VENDORS: ConsentVendors = {
  google: false,
  posthog: false,
};

export default function ConsentManager() {
  const { t } = useTranslation();
  const [record, setRecord] = useState<ConsentRecord | null>(() => readConsent());
  const [panel, setPanel] = useState(false);
  const [purposes, setPurposes] = useState<ConsentPurposes>(EMPTY_PURPOSES);
  const [vendors, setVendors] = useState<ConsentVendors>(EMPTY_VENDORS);
  const [message, setMessage] = useState('');

  const openPanel = useCallback(() => {
    const current = readConsent();
    setPurposes(current?.purposes || EMPTY_PURPOSES);
    setVendors(current?.vendors || EMPTY_VENDORS);
    setPanel(true);
  }, []);

  useEffect(() => {
    const onOpen = () => openPanel();
    const onChanged = (event: Event) => setRecord((event as CustomEvent<ConsentRecord>).detail);
    window.addEventListener(OPEN_CONSENT_EVENT, onOpen);
    window.addEventListener(CONSENT_EVENT, onChanged);
    return () => {
      window.removeEventListener(OPEN_CONSENT_EVENT, onOpen);
      window.removeEventListener(CONSENT_EVENT, onChanged);
    };
  }, [openPanel]);

  const apply = (nextPurposes: ConsentPurposes, nextVendors: ConsentVendors) => {
    const saved = saveConsentChoices(nextPurposes, nextVendors);
    setRecord(saved);
    setPanel(false);
    setMessage(t('consentUpdated'));
    window.setTimeout(() => setMessage(''), 4000);
  };

  const togglePurpose = (key: keyof ConsentPurposes) => {
    setPurposes((previous) => ({ ...previous, [key]: !previous[key] }));
  };

  const toggleVendor = (key: keyof ConsentVendors) => {
    setVendors((previous) => ({ ...previous, [key]: !previous[key] }));
  };

  return (
    <>
      {!record && !panel && (
        <div className="fixed inset-x-0 bottom-0 z-50 border-t border-slate-700 bg-slate-900 p-4 shadow-2xl">
          <div className="mx-auto flex max-w-md flex-col gap-3">
            <strong className="text-sm">{t('consentTitle')}</strong>
            <p className="text-xs text-slate-400">{t('consentText')}</p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => apply(
                  { ads: true, analytics: true, personalization: true },
                  { google: true, posthog: true },
                )}
                className="flex-1 rounded-full bg-indigo-500 px-4 py-2 text-sm font-semibold text-white"
              >
                {t('accept')}
              </button>
              <button
                type="button"
                onClick={() => apply(EMPTY_PURPOSES, EMPTY_VENDORS)}
                className="flex-1 rounded-full border border-slate-600 px-4 py-2 text-sm"
              >
                {t('refuse')}
              </button>
              <button
                type="button"
                onClick={openPanel}
                className="flex-1 rounded-full border border-slate-600 px-3 py-2 text-xs"
              >
                {t('consentCustomize')}
              </button>
            </div>
          </div>
        </div>
      )}

      {panel && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-slate-950/80 p-4" role="dialog" aria-modal="true" aria-label={t('consentSettings')}>
          <div className="max-h-[85dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900 p-5">
            <div className="flex items-start justify-between gap-4">
              <h2 className="text-lg font-bold">{t('consentSettings')}</h2>
              <button
                type="button"
                onClick={() => setPanel(false)}
                className="rounded-full border border-slate-700 px-3 py-1 text-xs text-slate-400"
              >
                {t('close')}
              </button>
            </div>
            <p className="mt-2 text-xs text-slate-400">{t('consentText')}</p>

            <h3 className="mt-4 text-[11px] uppercase tracking-widest text-slate-500">{t('consentPurposesTitle')}</h3>
            <div className="mt-2 grid gap-2">
              <label className="rounded-xl border border-slate-800 bg-slate-950 p-3 text-xs text-slate-500">
                <span className="font-semibold">{t('consentNecessary')}</span>
                <p className="mt-1 text-[11px]">{t('consentNecessaryHelp')}</p>
                <input type="checkbox" checked disabled className="mt-2" />
              </label>

              {([
                { key: 'ads' as const, label: t('consentPurposeAds'), help: t('consentPurposeAdsHelp') },
                { key: 'analytics' as const, label: t('consentPurposeAnalytics'), help: t('consentPurposeAnalyticsHelp') },
                { key: 'personalization' as const, label: t('consentPurposePersonalization'), help: t('consentPurposePersonalizationHelp') },
              ]).map((item) => (
                <label key={item.key} className="rounded-xl border border-slate-800 bg-slate-950 p-3 text-xs">
                  <span className="flex items-center justify-between gap-3">
                    <span className="font-semibold">{item.label}</span>
                    <input
                      type="checkbox"
                      checked={purposes[item.key]}
                      onChange={() => togglePurpose(item.key)}
                    />
                  </span>
                  <p className="mt-1 text-[11px] text-slate-500">{item.help}</p>
                </label>
              ))}
            </div>

            <h3 className="mt-4 text-[11px] uppercase tracking-widest text-slate-500">{t('consentVendorsTitle')}</h3>
            <div className="mt-2 grid gap-2">
              {([
                { key: 'google' as const, label: t('consentVendorGoogle') },
                { key: 'posthog' as const, label: t('consentVendorPosthog') },
              ]).map((item) => (
                <label key={item.key} className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950 p-3 text-xs">
                  <span>{item.label}</span>
                  <input
                    type="checkbox"
                    checked={vendors[item.key]}
                    onChange={() => toggleVendor(item.key)}
                  />
                </label>
              ))}
            </div>

            <div className="mt-5 grid gap-2">
              <button
                type="button"
                onClick={() => apply(purposes, vendors)}
                className="rounded-full bg-indigo-500 px-4 py-2 text-sm font-semibold text-white"
              >
                {t('consentSave')}
              </button>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => apply(
                    { ads: true, analytics: true, personalization: true },
                    { google: true, posthog: true },
                  )}
                  className="flex-1 rounded-full border border-slate-700 px-4 py-2 text-xs"
                >
                  {t('accept')}
                </button>
                <button
                  type="button"
                  onClick={() => apply(EMPTY_PURPOSES, EMPTY_VENDORS)}
                  className="flex-1 rounded-full border border-slate-700 px-4 py-2 text-xs"
                >
                  {t('refuse')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {message && (
        <div className="fixed left-1/2 top-16 z-[70] -translate-x-1/2 rounded-full bg-emerald-600 px-4 py-2 text-xs text-white shadow-lg">
          {message}
        </div>
      )}
    </>
  );
}
