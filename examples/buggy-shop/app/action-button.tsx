'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { messageOf, send } from '@/lib/send';

/** A button that sends one request and then shows the new state of the page. */
export function ActionButton({ url, method, children }: { url: string; method?: string; children: React.ReactNode }) {
  const router = useRouter();
  const [error, setError] = useState('');

  async function run() {
    setError('');
    try {
      await send(url, {}, method);
      router.refresh();
    } catch (e) {
      setError(messageOf(e));
    }
  }
  return <><button onClick={run}>{children}</button>{error && <p role="alert">{error}</p>}</>;
}
