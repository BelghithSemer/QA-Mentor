export type Event = { id: string; title: string; date: string; capacity: number; placesLeft: number };
export type Booking = { id: string; eventId: string; name: string; email: string; places: number; status: 'active' | 'cancelled' };

type Store = { events: Event[]; bookings: Booking[] };

const globalStore = globalThis as unknown as { store?: Store };

export const store: Store = (globalStore.store ??= {
  events: [
    { id: 'jazz-night', title: 'Jazz night', date: '2099-05-14', capacity: 40, placesLeft: 40 },
    { id: 'pottery-class', title: 'Pottery class', date: '2099-06-02', capacity: 2, placesLeft: 2 },
  ],
  bookings: [],
});

export const findEvent = (id: string) => store.events.find((e) => e.id === id);
export const findBooking = (id: string) => store.bookings.find((b) => b.id === id);
