'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

export default function NewEventPage() {
  const router = useRouter();
  const [error, setError] = useState('');

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    const form = Object.fromEntries(new FormData(e.currentTarget));
    try {
      const res = await fetch('/api/events', { method: 'POST', body: JSON.stringify(form) });
      const body = await res.json();
      if (!res.ok) return setError(body.error);
      router.push(`/events/${body.id}`);
    } catch {
      setError('Something went wrong. Please try again.');
    }
  }

  return (
    <>
      <h1>Create an event</h1>
      <form onSubmit={submit} noValidate>
        <label>Title <input name="title" /></label>
        <label>Date <input name="date" type="date" /></label>
        <label>Capacity <input name="capacity" type="number" /></label>
        <button>Create</button>
        {error && <p role="alert">{error}</p>}
      </form>
    </>
  );
}
