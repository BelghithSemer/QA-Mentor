import Link from 'next/link';
import { ordersOf } from '@/lib/orders';
import { money } from '@/lib/pricing';
import { currentEmail } from '@/lib/session';
import { ActionButton } from '../action-button';

export const dynamic = 'force-dynamic';

export default async function MyOrdersPage() {
  const email = await currentEmail();
  if (!email) return <><h1>My orders</h1><p><Link href="/sign-in">Sign in</Link> to see your orders.</p></>;
  const orders = ordersOf(email);
  return (
    <>
      <h1>My orders</h1>
      <p>Signed in as {email}</p>
      <ActionButton url="/api/session" method="DELETE">Sign out</ActionButton>
      {orders.length === 0 && <p>You have no orders yet.</p>}
      <ol aria-label="My orders">
        {orders.map((o) => (
          <li key={o.id}>
            <Link href={`/orders/${o.id}`}>{o.items.map((i) => `${i.quantity} x ${i.name}`).join(', ')}</Link> {money(o.total)} ({o.status})
          </li>
        ))}
      </ol>
    </>
  );
}
