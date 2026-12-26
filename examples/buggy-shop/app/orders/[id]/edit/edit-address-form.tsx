'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { AddressFields } from '@/app/address-fields';
import type { Address } from '@/lib/data';

export function EditAddressForm({ orderId, address }: { orderId: string; address: Address }) {
  const router = useRouter();
  const [error, setError] = useState('');

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    try {
      const body = JSON.stringify(Object.fromEntries(new FormData(e.currentTarget)));
      const res = await fetch(`/api/orders/${orderId}`, { method: 'PATCH', body });
      if (!res.ok) return setError((await res.json()).error);
      router.push(`/orders/${orderId}`);
      router.refresh();
    } catch {
      setError('Something went wrong. Please try again.');
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      <AddressFields address={address} />
      <button>Save address</button>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
