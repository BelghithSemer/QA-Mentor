'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

export function ReviewForm({ productId }: { productId: string }) {
  const router = useRouter();
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    setError('');
    setSending(true);
    try {
      const body = JSON.stringify(Object.fromEntries(new FormData(form)));
      const res = await fetch(`/api/products/${productId}/reviews`, { method: 'POST', body });
      if (!res.ok) return setError((await res.json()).error);
      form.reset();
      router.refresh();
    } catch (e) {
      console.error(e);
    } finally {
      setSending(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate aria-label="Write a review">
      <label>Your name <input name="name" /></label>
      <label>Rating (1 to 5) <input name="rating" type="number" /></label>
      <label>Review <textarea name="text" /></label>
      <button>{sending ? 'Sending...' : 'Send review'}</button>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
