// [FRONTEND · React] src/components/email/EmailActions.tsx
// The buttons for one email: Retry, Approve, "Create as its own order", Dismiss, and opening the PDF / original email.
// Which ones appear is decided by the server (canRetry, canApprove ...), so the rules live in one place.
import { useState } from 'react';
import { errorMessage } from '../../lib/fleetApi';
import type { MailApi } from '../../lib/fleetApi';
import type { EmailItem } from '../../types/email';

interface Props {
  api: MailApi;
  email: EmailItem;
  /** Called after any change so the list / detail reloads */
  onChanged: () => void | Promise<void>;
}

const btn = 'rounded-md border px-3 py-1.5 text-sm font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 disabled:opacity-60';

export default function EmailActions({ api, email, onChanged }: Props) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run(name: string, fn: () => Promise<unknown>) {
    setBusy(name);
    setError(null);
    try {
      await fn();
      await onChanged();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {email.canApprove && (
          <button type="button" disabled={busy !== null} onClick={() => void run('approve', () => api.approve(email.id))}
            className={`${btn} border-emerald-700 bg-emerald-700 text-white hover:bg-emerald-800`}>
            {busy === 'approve' ? 'Approving…' : 'Approve and create order'}
          </button>
        )}
        {email.canRetry && (
          <button type="button" disabled={busy !== null} onClick={() => void run('retry', () => api.retry(email.id))}
            className={`${btn} border-slate-900 bg-slate-900 text-white hover:bg-slate-700`}>
            {busy === 'retry' ? 'Trying…' : 'Retry'}
          </button>
        )}
        {email.canRetry && email.canStandalone && (
          <button type="button" disabled={busy !== null} onClick={() => void run('own', () => api.retry(email.id, true))}
            className={`${btn} border-slate-300 bg-white hover:bg-slate-50`}>
            {busy === 'own' ? 'Creating…' : 'Create as its own order'}
          </button>
        )}
        {email.hasPdf && (
          <button type="button" disabled={busy !== null} onClick={() => void run('pdf', () => api.openPdf(email.id))}
            className={`${btn} border-slate-300 bg-white hover:bg-slate-50`}>
            Open PDF
          </button>
        )}
        {email.status !== 'rejected' || email.reasonCode !== 'UNKNOWN_ADDRESS' ? (
          <button type="button" disabled={busy !== null} onClick={() => void run('eml', () => api.downloadOriginal(email.id))}
            className={`${btn} border-slate-300 bg-white hover:bg-slate-50`}>
            Download original email
          </button>
        ) : null}
        {email.canDismiss && (
          <button type="button" disabled={busy !== null} onClick={() => void run('dismiss', () => api.dismiss(email.id))}
            className={`${btn} border-slate-300 bg-white text-slate-600 hover:bg-slate-50`}>
            Dismiss
          </button>
        )}
      </div>
      {error && <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
    </div>
  );
}
