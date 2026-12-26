'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { messageOf, send } from '@/lib/send';

export function StockForm({ productId, name }: { productId: string; name: string }) {
  const router = useRouter();
  const [error, setError] = useState('');

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    setError('');
    try {
      await send(`/api/products/${productId}/stock`, Object.fromEntries(new FormData(form)));
      form.reset();
      router.refresh();
    } catch (e) {
      setError(messageOf(e));
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      <label>Add stock of {name} <input name="amount" type="number" /></label>
      <button>Add</button>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
