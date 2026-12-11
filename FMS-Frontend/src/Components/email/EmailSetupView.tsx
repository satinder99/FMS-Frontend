// [FRONTEND · React] src/components/email/EmailSetupView.tsx
// Email set-up for one organization:
//   1. the receiving address (admin can switch it off / make a new one)
//   2. senders: which outside dispatcher email may create orders, and as which dispatcher here (admin edits)
//   3. driver emails: which outside email address is which driver (admin AND dispatcher edit)
import { useCallback, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import AsyncState from '../common/AsyncState';
import { useApiData } from '../../hooks/useApiData';
import { errorMessage } from '../../lib/fleetApi';
import type { MailApi } from '../../lib/fleetApi';
import type { EmailSettings } from '../../types/email';

interface Props {
  api: MailApi;
  inboxPath: string;
  /** Admin: may change the address and the senders */
  isAdmin: boolean;
}

const input = 'w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500';
const smallBtn = 'rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 disabled:opacity-60';

export default function EmailSetupView({ api, inboxPath, isAdmin }: Props) {
  const fetcher = useCallback(() => api.settings(), [api]);
  const { data, error, loading, reload } = useApiData(fetcher);
  const [local, setLocal] = useState<EmailSettings | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const s = local ?? data;

  async function run(fn: () => Promise<EmailSettings>, ok?: string): Promise<boolean> {
    setBusy(true);
    setMsg(null);
    try {
      setLocal(await fn());
      if (ok) setMsg(ok);
      return true;
    } catch (err) {
      setMsg(errorMessage(err));
      return false;
    } finally {
      setBusy(false);
    }
  }

  const [senderEmail, setSenderEmail] = useState('');
  const [senderUser, setSenderUser] = useState('');
  const [driverEmail, setDriverEmail] = useState('');
  const [driverId, setDriverId] = useState('');

  async function addSender(ev: FormEvent) {
    ev.preventDefault();
    if (await run(() => api.addSender(senderEmail, Number(senderUser)), 'Sender added.')) { setSenderEmail(''); setSenderUser(''); }
  }
  async function addDriver(ev: FormEvent) {
    ev.preventDefault();
    if (await run(() => api.addDriverEmail(driverEmail, Number(driverId)), 'Driver email added.')) { setDriverEmail(''); setDriverId(''); }
  }

  const card = 'rounded-xl border border-slate-200 bg-white p-5 shadow-sm';
  return (
    <div className="space-y-6">
      <Link to={inboxPath} className="text-sm text-sky-700 underline-offset-2 hover:underline">← Emails</Link>
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Email set-up</h1>
        <p className="text-sm text-slate-600">How itineraries sent by email are matched to this organization, its dispatchers and its drivers.</p>
      </div>
      {msg && <p role="status" className="rounded-md bg-sky-50 px-3 py-2 text-sm text-sky-900">{msg}</p>}

      <AsyncState loading={loading} error={error} hasData={!!s} onRetry={() => void reload()}>
        {s && (
          <>
            <section className={card} aria-labelledby="addr">
              <h2 id="addr" className="font-semibold">Receiving address</h2>
              {s.inboundAddress ? (
                <>
                  <p className="mt-2 break-all text-lg font-medium">{s.inboundAddress.address}</p>
                  <p className="mt-1 text-sm text-slate-600">
                    The outside dispatcher sends the “Driver Itinerary” email (PDF attached) to this address, and puts the driver in To or Cc.
                    {!s.inboundAddress.enabled && <span className="ml-1 font-medium text-red-700">It is switched off: emails are rejected.</span>}
                  </p>
                  {isAdmin && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button type="button" disabled={busy} className={smallBtn}
                        onClick={() => void run(() => api.updateAddress({ enabled: !s.inboundAddress!.enabled }), s.inboundAddress!.enabled ? 'Receiving switched off.' : 'Receiving switched on.')}>
                        {s.inboundAddress.enabled ? 'Switch off' : 'Switch on'}
                      </button>
                      <button type="button" disabled={busy || !s.inboundDomain} className={smallBtn}
                        onClick={() => { if (window.confirm('Make a NEW address? The old one stops working and the outside dispatchers must be told.')) void run(() => api.updateAddress({ regenerate: true }), 'New address created.'); }}>
                        Make a new address
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <div className="mt-2 text-sm">
                  <p className="text-slate-600">This organization has no receiving address yet.</p>
                  {isAdmin && (
                    <button type="button" disabled={busy} className={`${smallBtn} mt-2`} onClick={() => void run(() => api.updateAddress({ enabled: true }), 'Address created.')}>
                      Create the address
                    </button>
                  )}
                </div>
              )}
            </section>

            <section className={card} aria-labelledby="senders">
              <h2 id="senders" className="font-semibold">Senders (who may create orders)</h2>
              <p className="mt-1 text-sm text-slate-600">
                An itinerary is accepted only when the email comes from one of these outside addresses. The order is created under the dispatcher chosen here.
              </p>
              <ul className="mt-3 divide-y divide-slate-100 text-sm">
                {s.senders.length === 0 && <li className="py-2 text-slate-500">No senders yet. No order can be created until you add one.</li>}
                {s.senders.map((x) => (
                  <li key={x.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <span><span className="break-all font-medium">{x.email}</span> <span className="text-slate-500">→ {x.dispatcherName}</span></span>
                    {isAdmin && <button type="button" disabled={busy} className={smallBtn} onClick={() => void run(() => api.removeSender(x.id), 'Sender removed.')}>Remove</button>}
                  </li>
                ))}
              </ul>
              {isAdmin ? (
                <form onSubmit={addSender} className="mt-3 grid gap-2 sm:grid-cols-[1fr_14rem_auto]">
                  <input className={input} type="email" required placeholder="dispatcher@outside-company.com" aria-label="Outside dispatcher email" value={senderEmail} onChange={(e) => setSenderEmail(e.target.value)} />
                  <select className={input} required aria-label="Dispatcher here" value={senderUser} onChange={(e) => setSenderUser(e.target.value)}>
                    <option value="">Dispatcher here…</option>
                    {s.dispatchers.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                  <button type="submit" disabled={busy} className={smallBtn}>Add sender</button>
                </form>
              ) : (
                <p className="mt-3 text-sm text-slate-500">Only an administrator can change senders.</p>
              )}
            </section>

            <section className={card} aria-labelledby="drivers">
              <h2 id="drivers" className="font-semibold">Driver emails</h2>
              <p className="mt-1 text-sm text-slate-600">
                The outside email address of each driver. An itinerary is made for the driver whose address is on the email (To, Cc or the receiving copy).
              </p>
              <ul className="mt-3 divide-y divide-slate-100 text-sm">
                {s.driverEmails.length === 0 && <li className="py-2 text-slate-500">No driver emails yet.</li>}
                {s.driverEmails.map((x) => (
                  <li key={x.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <span><span className="break-all font-medium">{x.email}</span> <span className="text-slate-500">→ {x.driverName}</span></span>
                    <button type="button" disabled={busy} className={smallBtn} onClick={() => void run(() => api.removeDriverEmail(x.id), 'Driver email removed.')}>Remove</button>
                  </li>
                ))}
              </ul>
              <form onSubmit={addDriver} className="mt-3 grid gap-2 sm:grid-cols-[1fr_14rem_auto]">
                <input className={input} type="email" required placeholder="driver@gmail.com" aria-label="Driver outside email" value={driverEmail} onChange={(e) => setDriverEmail(e.target.value)} />
                <select className={input} required aria-label="Driver" value={driverId} onChange={(e) => setDriverId(e.target.value)}>
                  <option value="">Driver…</option>
                  {s.drivers.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
                <button type="submit" disabled={busy} className={smallBtn}>Add driver email</button>
              </form>
            </section>
          </>
        )}
      </AsyncState>
    </div>
  );
}
