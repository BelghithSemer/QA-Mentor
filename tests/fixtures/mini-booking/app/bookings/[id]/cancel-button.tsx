'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

export function CancelButton({ id }: { id: string }) {
  const router = useRouter();
  const [error, setError] = useState('');

  async function cancel() {
    const res = await fetch(`/api/bookings/${id}`, { method: 'DELETE' }).catch(() => null);
    if (!res?.ok) return setError('Could not cancel. Please try again.');
    router.refresh();
  }

  return (
    <>
      <button onClick={cancel}>Cancel booking</button>
      {error && <p role="alert">{error}</p>}
    </>
  );
}
