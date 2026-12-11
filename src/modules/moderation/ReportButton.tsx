import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../auth/context';
import { reportGame } from './service';

const REASONS = [
  { key: 'reasonHate', value: 'Contenu haineux' },
  { key: 'reasonSexual', value: 'Contenu sexuel explicite' },
  { key: 'reasonScam', value: 'Spam ou arnaque' },
  { key: 'reasonPersonal', value: 'Données personnelles' },
  { key: 'reasonOther', value: 'Autre' },
] as const;

export default function ReportButton({ targetId }: { targetId: string }) {
  const { t } = useTranslation();
  const { account } = useAuth();
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [details, setDetails] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (!account) {
    return <Link to={`/connexion?next=${encodeURIComponent(window.location.pathname)}`} className="text-[10px] text-slate-500">{t('reportSignIn')}</Link>;
  }

  const send = async () => {
    if (selected.length === 0) {
      setError(t('reportTitle'));
      return;
    }
    setBusy(true);
    setError('');
    setMessage('');
    try {
      setMessage(await reportGame(targetId, selected, details, account.uid));
      setSelected([]);
      setDetails('');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t('reviewError'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((previous) => !previous)}
        className="rounded-full border border-slate-700 px-2 py-1 text-[10px] text-slate-500"
      >
        {t('report')}
      </button>
      {open && (
        <div className="absolute right-0 top-8 z-40 w-64 rounded-2xl border border-slate-700 bg-slate-900 p-3 shadow-xl">
          <div className="flex items-center justify-between gap-2">
            <strong className="text-xs">{t('reportTitle')}</strong>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-[10px] text-slate-500"
            >
              {t('close')}
            </button>
          </div>
          <div className="mt-2 grid gap-1">
            {REASONS.map((reason) => (
              <label key={reason.value} className="flex items-center gap-2 text-[11px] text-slate-300">
                <input
                  type="checkbox"
                  checked={selected.includes(reason.value)}
                  onChange={(event) => setSelected((previous) => event.target.checked
                    ? [...previous, reason.value]
                    : previous.filter((value) => value !== reason.value))}
                />
                {t(reason.key)}
              </label>
            ))}
          </div>
          <textarea
            aria-label={t('reportDetails')}
            value={details}
            onChange={(event) => setDetails(event.target.value)}
            placeholder={t('reportDetails')}
            rows={2}
            className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-[11px]"
          />
          {error && <p className="mt-1 text-[10px] text-red-400">{error}</p>}
          {message && <p className="mt-1 text-[10px] text-emerald-400">{message}</p>}
          <button
            type="button"
            disabled={busy}
            onClick={() => void send()}
            className="mt-2 rounded-full bg-indigo-500 px-3 py-1 text-[11px] font-semibold text-white disabled:opacity-50"
          >
            {t('reportSend')}
          </button>
        </div>
      )}
    </div>
  );
}
