'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

export function BookingForm({ eventId }: { eventId: string }) {
  const router = useRouter();
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    setSending(true);
    try {
      const form = Object.fromEntries(new FormData(e.currentTarget));
      const res = await fetch('/api/bookings', { method: 'POST', body: JSON.stringify({ ...form, eventId }) });
      const body = await res.json();
      if (!res.ok) return setError(body.error);
      router.push(`/bookings/${body.id}`);
    } catch {
      setError('Something went wrong. Please try again.');
    } finally {
      setSending(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      <label>Name <input name="name" /></label>
      <label>Email <input name="email" type="email" /></label>
      <label>Places <input name="places" type="number" defaultValue={1} /></label>
      <button disabled={sending}>Book</button>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
