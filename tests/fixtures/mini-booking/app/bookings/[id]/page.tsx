import { notFound } from 'next/navigation';
import { findBooking, findEvent } from '@/lib/store';
import { CancelButton } from './cancel-button';

export const dynamic = 'force-dynamic';

export default async function BookingPage({ params }: { params: Promise<{ id: string }> }) {
  const booking = findBooking((await params).id);
  if (!booking) notFound();
  return (
    <>
      <h1>{booking.status === 'active' ? 'Booking confirmed' : 'Booking cancelled'}</h1>
      <p>{findEvent(booking.eventId)?.title}, {booking.places} places for {booking.name}</p>
      {booking.status === 'active' && <CancelButton id={booking.id} />}
    </>
  );
}
