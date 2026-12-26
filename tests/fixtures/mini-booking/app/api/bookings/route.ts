import { bookingSchema } from '@/lib/schemas';
import { findEvent, store, type Booking } from '@/lib/store';

export async function POST(req: Request) {
  const input = bookingSchema.safeParse(await req.json().catch(() => null));
  if (!input.success) return Response.json({ error: input.error.issues[0].message }, { status: 400 });
  const event = findEvent(input.data.eventId);
  if (!event) return Response.json({ error: 'Event not found' }, { status: 404 });
  if (event.placesLeft < input.data.places) {
    return Response.json({ error: event.placesLeft === 0 ? 'Event full' : `Only ${event.placesLeft} places left` }, { status: 409 });
  }
  event.placesLeft -= input.data.places;
  const booking: Booking = { id: crypto.randomUUID(), ...input.data, status: 'active' };
  store.bookings.push(booking);
  return Response.json(booking, { status: 201 });
}
