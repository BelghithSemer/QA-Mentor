'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useCart } from '@/lib/use-cart';
import { AddressFields } from '../address-fields';

export default function CheckoutPage() {
  const router = useRouter();
  const { cart, save } = useCart();
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    setSending(true);
    try {
      const { code, ...address } = Object.fromEntries(new FormData(e.currentTarget));
      const res = await fetch('/api/orders', { method: 'POST', body: JSON.stringify({ address, code, items: cart }) });
      const body = await res.json();
      if (!res.ok) return setError(body.error);
      save([]);
      router.push(`/orders/${body.id}`);
    } catch {
      setError('Something went wrong. Please try again.');
    } finally {
      setSending(false);
    }
  }

  return (
    <>
      <h1>Checkout</h1>
      <form onSubmit={submit} noValidate>
        <AddressFields />
        <label>Discount code <input name="code" /></label>
        <button disabled={sending || !cart}>Place order</button>
        {error && <p role="alert">{error}</p>}
      </form>
    </>
  );
}
