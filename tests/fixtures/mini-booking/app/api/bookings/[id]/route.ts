import { findBooking } from '@/lib/store';

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const booking = findBooking((await params).id);
  if (!booking) return Response.json({ error: 'Booking not found' }, { status: 404 });
  booking.status = 'cancelled';
  return Response.json(booking);
}
