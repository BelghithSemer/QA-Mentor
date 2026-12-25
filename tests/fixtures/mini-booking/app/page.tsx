import Link from 'next/link';
import { store } from '@/lib/store';

export const dynamic = 'force-dynamic';

export default function EventsPage() {
  return (
    <>
      <h1>Events</h1>
      {store.events.length === 0 && <p>No events yet.</p>}
      <ul>
        {store.events.map((e) => (
          <li key={e.id}>
            <Link href={`/events/${e.id}`}>{e.title}</Link> {e.date}, {e.placesLeft > 0 ? `${e.placesLeft} places left` : 'Event full'}
          </li>
        ))}
      </ul>
    </>
  );
}
