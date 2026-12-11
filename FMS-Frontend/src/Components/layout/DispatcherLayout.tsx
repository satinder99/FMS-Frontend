// [FRONTEND · React] src/components/layout/DispatcherLayout.tsx   (YOUR EXISTING FILE: + the Emails link with a count of emails waiting for a person)
import { useApiData } from '../../hooks/useApiData';
import { dispatcherMail } from '../../lib/fleetApi';
import AppShell from './AppShell';

const countWaiting = () => dispatcherMail.attentionCount();

export default function DispatcherLayout() {
  // Refreshes every minute so a dispatcher notices an email that needs them without opening the screen.
  const { data: waiting } = useApiData(countWaiting, 60_000);
  return (
    <AppShell
      portalName="Dispatch"
      withPresence
      nav={[
        { to: '/dispatcher', label: 'Drivers & rides', end: true },
        { to: '/dispatcher/rides', label: 'Active rides' },
        { to: '/dispatcher/trips/new', label: 'New order' },
        { to: '/dispatcher/emails', label: 'Emails', badge: waiting ?? 0 },
        { to: '/dispatcher/equipment', label: 'Trucks & trailers' },
      ]}
    />
  );
}
