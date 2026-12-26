import { notFound } from 'next/navigation';
import { findEvent } from '@/lib/store';
import { BookingForm } from './booking-form';

export const dynamic = 'force-dynamic';

export default async function EventPage({ params }: { params: Promise<{ id: string }> }) {
  const event = findEvent((await params).id);
  if (!event) notFound();
  return (
    <>
      <h1>{event.title}</h1>
      <p>{event.date}</p>
      <p>{event.placesLeft} of {event.capacity} places left</p>
      {event.placesLeft > 0 ? <BookingForm eventId={event.id} /> : <p>Event full</p>}
    </>
  );
}
