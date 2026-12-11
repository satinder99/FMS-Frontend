// [FRONTEND · React] src/components/trips/ItineraryPanel.tsx
// What the itinerary PDF said about a ride: probill, delivery appointment, consignee, customs broker, special instructions.
// All times are Eastern. The driver sees this only after accepting (the server hides it until then).
import { formatEastern, formatEasternLabel } from '../../lib/format';
import type { Trip } from '../../types/trips';

export default function ItineraryPanel({ trip }: { trip: Trip }) {
  const it = trip.itinerary;
  if (!trip.probill && !it) return null;
  const row = (label: string, value: string | null | undefined) =>
    value ? (
      <div>
        <dt className="text-slate-500">{label}</dt>
        <dd className="font-medium">{value}</dd>
      </div>
    ) : null;

  return (
    <section aria-label="Itinerary details" className="rounded-lg border border-slate-200 bg-slate-50 p-4">
      <h3 className="mb-3 text-sm font-semibold text-slate-700">
        Itinerary {it?.tripNumber ?? trip.externalTripNumber ?? ''}
      </h3>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm sm:grid-cols-3">
        {row('Probill', trip.probill)}
        {row('Delivery appointment', trip.deliveryAppointment ? formatEastern(trip.deliveryAppointment) : null)}
        {row('Pick-up time', it?.pickupLocal ? formatEasternLabel(it.pickupLocal) : null)}
        {row('Consignee', it?.consignee)}
        {row('P/U appointment #', it?.puApptNumber)}
        {row('Cargo', [it?.cargo, it?.freight].filter(Boolean).join(' · '))}
        {row('Miles', it?.miles != null ? String(it.miles) : null)}
        {row('Border crossing', it?.borderCrossing)}
        {row('Dispatched by', it?.dispatchedBy.name)}
      </dl>
      {it?.customsBroker && (
        <div className="mt-3 text-sm">
          <p className="text-slate-500">Customs broker</p>
          <p className="font-medium">{it.customsBroker.name}</p>
          <p className="text-slate-600">
            {[it.customsBroker.phone && `Tel ${it.customsBroker.phone}`, it.customsBroker.email, it.customsBroker.borderCrossing && `Port: ${it.customsBroker.borderCrossing}`]
              .filter(Boolean).join(' · ')}
          </p>
        </div>
      )}
      {it && it.stops.length > 0 && (
        <ol className="mt-3 space-y-1 text-sm">
          {it.stops.map((st, i) => (
            <li key={i}>
              <span className="font-medium">{st.label}</span> {st.city}, {st.state}
              {st.name ? ` · ${st.name}` : ''}
              {st.appointmentLocal ? ` · ${formatEasternLabel(st.appointmentLocal)}` : ''}
            </li>
          ))}
        </ol>
      )}
      {it?.specialInstructions && (
        <p className="mt-3 text-sm"><span className="text-slate-500">Special instructions: </span>{it.specialInstructions}</p>
      )}
      <p className="mt-3 text-xs text-slate-500">All itinerary times are Eastern time (ET).</p>
    </section>
  );
}
