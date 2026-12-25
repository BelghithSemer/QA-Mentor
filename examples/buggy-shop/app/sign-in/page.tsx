'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { messageOf, send } from '@/lib/send';

export default function SignInPage() {
  const router = useRouter();
  const [error, setError] = useState('');

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    try {
      await send('/api/session', Object.fromEntries(new FormData(e.currentTarget)));
      router.push('/my-orders');
      router.refresh();
    } catch (e) {
      setError(messageOf(e));
    }
  }

  return (
    <>
      <h1>Sign in</h1>
      <form onSubmit={submit} noValidate>
        <label>Email <input name="email" type="email" /></label>
        <button>Sign in</button>
        {error && <p role="alert">{error}</p>}
      </form>
    </>
  );
}
