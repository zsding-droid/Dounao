import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AD_CLIENT, CONSENT_EVENT, getAdSlot, hasAdConsent, type AdSlotKey } from '../../services/ads';

type Props = {
  slot: AdSlotKey;
  className?: string;
};

export default function AdSlot({ slot, className = '' }: Props) {
  const { t } = useTranslation();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const pushedRef = useRef(false);
  const [enabled, setEnabled] = useState(() => hasAdConsent());
  const slotId = getAdSlot(slot);

  useEffect(() => {
    const onChange = () => setEnabled(hasAdConsent());
    window.addEventListener(CONSENT_EVENT, onChange);
    return () => window.removeEventListener(CONSENT_EVENT, onChange);
  }, []);

  useEffect(() => {
    if (!enabled || !slotId || pushedRef.current) return;
    const node = containerRef.current;
    if (!node) return;

    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      pushedRef.current = true;
      observer.disconnect();
      const queue = window.adsbygoogle || (window.adsbygoogle = []);
      queue.push({});
    }, { rootMargin: '200px' });

    observer.observe(node);
    return () => observer.disconnect();
  }, [enabled, slotId]);

  if (!enabled) {
    return (
      <div
        ref={containerRef}
        data-ad-slot={slot}
        data-ad-state="consent-denied"
        className={`hidden ${className}`}
        aria-hidden="true"
      />
    );
  }

  return (
    <aside
      ref={containerRef}
      data-ad-slot={slot}
      data-ad-state={slotId ? 'configured' : 'unconfigured'}
      className={`mx-auto w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900/60 p-3 ${className}`}
      aria-label={t('adLabel')}
    >
      <p className="mb-2 text-center text-[10px] uppercase tracking-widest text-slate-600">{t('adLabel')}</p>
      <ins
        className="adsbygoogle"
        style={{ display: 'block' }}
        data-ad-client={AD_CLIENT}
        data-ad-slot={slotId}
        data-ad-format="auto"
        data-full-width-responsive="true"
      />
      {!slotId && (
        <p className="py-6 text-center text-[11px] text-slate-500">{t('adPlaceholder')}</p>
      )}
    </aside>
  );
}
