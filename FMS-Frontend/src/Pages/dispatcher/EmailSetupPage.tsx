// [FRONTEND · React] src/pages/dispatcher/EmailSetupPage.tsx
import EmailSetupView from '../../components/email/EmailSetupView';
import { dispatcherMail } from '../../lib/fleetApi';

export default function EmailSetupPage() {
  return <EmailSetupView api={dispatcherMail} inboxPath="/dispatcher/emails" isAdmin={false} />;
}
