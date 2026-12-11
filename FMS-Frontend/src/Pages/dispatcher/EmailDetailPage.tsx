// [FRONTEND · React] src/pages/dispatcher/EmailDetailPage.tsx
import { useParams } from 'react-router';
import EmailDetailView from '../../components/email/EmailDetailView';
import { dispatcherMail } from '../../lib/fleetApi';

export default function EmailDetailPage() {
  const { emailId } = useParams();
  return <EmailDetailView api={dispatcherMail} emailId={Number(emailId)} inboxPath="/dispatcher/emails" />;
}
