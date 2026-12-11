// [FRONTEND · React] src/pages/admin/AdminOrgEmailsPage.tsx
// An organization's mailbox, opened from the organization page. One file serves three URLs:
//   /admin/organizations/:orgId/emails                inbox (+ a list of emails sent to addresses nobody owns)
//   /admin/organizations/:orgId/emails/:emailId       one email
//   /admin/organizations/:orgId/email-setup           receiving address, senders, driver emails
import { useMemo } from 'react';
import { Link, useParams } from 'react-router';
import EmailDetailView from '../../components/email/EmailDetailView';
import EmailSetupView from '../../components/email/EmailSetupView';
import InboxView from '../../components/email/InboxView';
import { useApiData } from '../../hooks/useApiData';
import { adminApi, adminMail } from '../../lib/fleetApi';
import { formatDateTime } from '../../lib/format';

const loadUnmatched = () => adminApi.unmatchedEmails();

/** Mail that reached our domain but not any organization's address: shown so a wrong address is noticed. */
function UnmatchedList() {
  const { data } = useApiData(loadUnmatched, 60_000);
  if (!data || data.length === 0) return null;
  return (
    <details className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <summary className="cursor-pointer font-semibold">Sent to an address nobody owns ({data.length})</summary>
      <p className="mt-2 text-sm text-slate-600">These were not for any organization (a typo, an old address, or a stranger). Nothing was created.</p>
      <ul className="mt-2 divide-y divide-slate-100 text-sm">
        {data.map((e) => (
          <li key={e.id} className="py-2">
            <span className="font-medium">{e.recipient || '(no address)'}</span> ← {e.from || 'unknown'} · {formatDateTime(e.receivedAt)}
            {e.subject ? ` · “${e.subject}”` : ''}
          </li>
        ))}
      </ul>
    </details>
  );
}

export default function AdminOrgEmailsPage({ view }: { view: 'inbox' | 'detail' | 'setup' }) {
  const { orgId, emailId } = useParams();
  const id = Number(orgId);
  const api = useMemo(() => adminMail(id), [id]); // one stable object per organization (the pages reload when it changes)
  const base = `/admin/organizations/${id}`;

  return (
    <div className="space-y-4">
      <Link to={base} className="text-sm text-sky-700 underline-offset-2 hover:underline">← Back to the organization</Link>
      {view === 'inbox' && (
        <>
          <InboxView api={api} detailBase={`${base}/emails`} setupPath={`${base}/email-setup`} />
          <UnmatchedList />
        </>
      )}
      {view === 'detail' && <EmailDetailView api={api} emailId={Number(emailId)} inboxPath={`${base}/emails`} />}
      {view === 'setup' && <EmailSetupView api={api} inboxPath={`${base}/emails`} isAdmin />}
    </div>
  );
}
