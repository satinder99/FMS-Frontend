// [FRONTEND · React] src/components/email/InboxView.tsx
// The mailbox: itineraries received by email and what became of each. Shared by the dispatcher and the admin
// (they differ only in the `api` they pass and in where the links go).
import { useCallback, useMemo, useState } from 'react';
import { Link } from 'react-router';
import AsyncState from '../common/AsyncState';
import { useApiData } from '../../hooks/useApiData';
import { formatDateTime, timeAgo } from '../../lib/format';
import type { MailApi } from '../../lib/fleetApi';
import EmailActions from './EmailActions';
import StatusChip from './StatusChip';

interface Props {
  api: MailApi;
  /** Where one email's detail page lives, e.g. "/dispatcher/emails" (the id is added) */
  detailBase: string;
  /** Where the set-up page lives */
  setupPath: string;
}

const FILTERS = [
  { value: 'attention', label: 'Needs attention' },
  { value: '', label: 'All' },
  { value: 'created', label: 'Orders created' },
  { value: 'duplicate', label: 'Duplicates' },
  { value: 'ignored', label: 'Ignored' },
  { value: 'dismissed', label: 'Dismissed' },
];

export default function InboxView({ api, detailBase, setupPath }: Props) {
  const [filter, setFilter] = useState('attention');
  const [page, setPage] = useState(1);
  const fetcher = useCallback(() => api.list(filter, page), [api, filter, page]);
  const { data, error, loading, reload } = useApiData(fetcher, 30_000);
  const items = useMemo(() => data?.items ?? [], [data]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Emails</h1>
          <p className="max-w-2xl text-sm text-slate-600">
            Itineraries that arrived by email. An order is created when everything matches; anything that does not is listed
            here with the reason, so nothing is lost.
          </p>
        </div>
        <Link to={setupPath} className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500">
          Email set-up
        </Link>
      </div>

      <div role="group" aria-label="Show" className="flex flex-wrap gap-2">
        {FILTERS.map((f) => {
          const n = f.value === 'attention' ? data?.attention : f.value ? data?.counts[f.value as keyof typeof data.counts] : undefined;
          return (
            <button
              key={f.value || 'all'}
              type="button"
              aria-pressed={filter === f.value}
              onClick={() => { setFilter(f.value); setPage(1); }}
              className={`rounded-full border px-4 py-1.5 text-sm font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                filter === f.value ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-300 bg-white hover:bg-slate-50'
              }`}
            >
              {f.label}{n ? ` (${n})` : ''}
            </button>
          );
        })}
      </div>

      <AsyncState loading={loading} error={error} hasData={!!data} onRetry={() => void reload()}>
        {items.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-slate-600">
            {filter === 'attention' ? 'Nothing needs your attention.' : 'No emails here yet.'}
          </p>
        ) : (
          <ul className="space-y-3">
            {items.map((e) => (
              <li key={e.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2">
                      <StatusChip status={e.status} />
                      <Link to={`${detailBase}/${e.id}`} className="font-medium text-sky-700 underline-offset-2 hover:underline">
                        {e.tripNumber ? `Itinerary ${e.tripNumber}` : e.subject || '(no subject)'}
                      </Link>
                      {e.orderReference && <span className="text-sm text-slate-500">→ {e.orderReference}</span>}
                    </p>
                    <p className="mt-1 text-sm text-slate-600">
                      From {e.from || 'unknown'} · {formatDateTime(e.receivedAt)} ({timeAgo(e.receivedAt)})
                      {e.driverName ? ` · Driver ${e.driverName}` : ''}
                      {e.pdfFilename ? ` · ${e.pdfFilename}` : ''}
                    </p>
                  </div>
                </div>
                {e.reason && <p className={`mt-2 rounded-md px-3 py-2 text-sm ${e.status === 'needs_attention' || e.status === 'quarantined' ? 'bg-amber-50 text-amber-950' : 'bg-slate-50 text-slate-700'}`}>{e.reason}</p>}
                {(e.canRetry || e.canApprove || e.canDismiss) && (
                  <div className="mt-3">
                    <EmailActions api={api} email={e} onChanged={reload} />
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
        {(page > 1 || data?.hasMore) && (
          <div className="flex gap-2">
            <button type="button" disabled={page === 1} onClick={() => setPage(page - 1)} className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm disabled:opacity-50">Newer</button>
            <button type="button" disabled={!data?.hasMore} onClick={() => setPage(page + 1)} className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm disabled:opacity-50">Older</button>
          </div>
        )}
      </AsyncState>
    </div>
  );
}
