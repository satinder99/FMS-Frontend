// [FRONTEND · React] src/components/email/EmailDetailView.tsx
// One received email: what happened and why, the actions, who it was sent to, the security checks, and what was read from the PDF.
import { useCallback } from 'react';
import { Link } from 'react-router';
import AsyncState from '../common/AsyncState';
import { useApiData } from '../../hooks/useApiData';
import { formatDateTime } from '../../lib/format';
import type { MailApi } from '../../lib/fleetApi';
import EmailActions from './EmailActions';
import StatusChip from './StatusChip';

interface Props {
  api: MailApi;
  emailId: number;
  /** Back to the inbox */
  inboxPath: string;
}

export default function EmailDetailView({ api, emailId, inboxPath }: Props) {
  const fetcher = useCallback(() => api.get(emailId), [api, emailId]);
  const { data: e, error, loading, reload } = useApiData(fetcher);

  return (
    <div className="space-y-5">
      <Link to={inboxPath} className="text-sm text-sky-700 underline-offset-2 hover:underline">← Emails</Link>
      <AsyncState loading={loading} error={error} hasData={!!e} onRetry={() => void reload()}>
        {e && (
          <>
            <header className="space-y-2">
              <h1 className="flex flex-wrap items-center gap-3 text-2xl font-semibold tracking-tight">
                {e.tripNumber ? `Itinerary ${e.tripNumber}` : e.subject || 'Email'} <StatusChip status={e.status} />
              </h1>
              {e.reason && <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-950">{e.reason}</p>}
              {e.status === 'created' && (
                <p className="rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
                  Created {e.orderReference}{e.tripReference ? ` (first ride ${e.tripReference})` : ''} for {e.driverName}, as dispatcher {e.dispatcherName}.
                  The driver sees it as a new ride to accept.
                </p>
              )}
              <EmailActions api={api} email={e} onChanged={reload} />
            </header>

            <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <h2 className="mb-3 font-semibold">Email</h2>
              <dl className="grid gap-x-8 gap-y-2 text-sm sm:grid-cols-2">
                <div><dt className="text-slate-500">From</dt><dd className="break-all font-medium">{e.from || '—'}</dd></div>
                <div><dt className="text-slate-500">Received</dt><dd className="font-medium">{formatDateTime(e.receivedAt)}</dd></div>
                <div><dt className="text-slate-500">Subject</dt><dd className="font-medium">{e.subject || '—'}</dd></div>
                <div><dt className="text-slate-500">Sent to our address</dt><dd className="break-all font-medium">{e.recipient}</dd></div>
                <div className="sm:col-span-2"><dt className="text-slate-500">All addresses on the email</dt><dd className="break-all">{e.toAddresses.join(', ') || '—'}</dd></div>
                <div><dt className="text-slate-500">PDF</dt><dd>{e.pdfFilename || '—'}</dd></div>
                <div><dt className="text-slate-500">Tries</dt><dd>{e.attempts}{e.resolvedByName ? ` · last action by ${e.resolvedByName}` : ''}</dd></div>
                <div className="sm:col-span-2">
                  <dt className="text-slate-500">Sender checks (from the mail service)</dt>
                  <dd>{e.verdicts ? Object.entries(e.verdicts).map(([k, v]) => `${k.toUpperCase()}: ${v ?? 'n/a'}`).join(' · ') : '—'}</dd>
                </div>
              </dl>
            </section>

            {e.parsed != null && (
              <details className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <summary className="cursor-pointer font-semibold">What was read from the PDF</summary>
                <pre className="mt-3 max-h-96 overflow-auto rounded-md bg-slate-50 p-3 text-xs">{JSON.stringify(e.parsed, null, 2)}</pre>
              </details>
            )}
            {e.extractedText && (
              <details className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <summary className="cursor-pointer font-semibold">Text of the PDF</summary>
                <pre className="mt-3 max-h-96 overflow-auto whitespace-pre rounded-md bg-slate-50 p-3 text-xs">{e.extractedText}</pre>
              </details>
            )}
          </>
        )}
      </AsyncState>
    </div>
  );
}
