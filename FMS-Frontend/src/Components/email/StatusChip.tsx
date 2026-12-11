// [FRONTEND · React] src/components/email/StatusChip.tsx
import type { EmailStatus } from '../../types/email';

const LOOK: Record<EmailStatus, { text: string; cls: string }> = {
  created: { text: 'Order created', cls: 'bg-emerald-100 text-emerald-800' },
  needs_attention: { text: 'Needs attention', cls: 'bg-amber-100 text-amber-900' },
  quarantined: { text: 'Needs approval', cls: 'bg-orange-100 text-orange-900' },
  rejected: { text: 'Rejected', cls: 'bg-red-100 text-red-800' },
  duplicate: { text: 'Duplicate', cls: 'bg-slate-200 text-slate-700' },
  ignored: { text: 'Ignored', cls: 'bg-slate-100 text-slate-600' },
  dismissed: { text: 'Dismissed', cls: 'bg-slate-100 text-slate-500' },
};

export const STATUS_TEXT = (s: EmailStatus): string => LOOK[s].text;

export default function StatusChip({ status }: { status: EmailStatus }) {
  const look = LOOK[status];
  return <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${look.cls}`}>{look.text}</span>;
}
