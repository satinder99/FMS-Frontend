// [FRONTEND · React] src/pages/dispatcher/EmailInboxPage.tsx
import InboxView from '../../components/email/InboxView';
import { dispatcherMail } from '../../lib/fleetApi';

export default function EmailInboxPage() {
  return <InboxView api={dispatcherMail} detailBase="/dispatcher/emails" setupPath="/dispatcher/emails/setup" />;
}
