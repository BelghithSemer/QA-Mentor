import { notFound } from 'next/navigation';
import { data } from '@/lib/data';
import { currentEmail, OWNER } from '@/lib/session';
import { ActionButton } from '../action-button';
import { StockForm } from './stock-form';

export const dynamic = 'force-dynamic';

export default async function AdminPage() {
  if ((await currentEmail()) !== OWNER) notFound();
  return (
    <>
      <h1>Manage the shop</h1>
      <h2>Stock</h2>
      <ul aria-label="Stock">
        {data.products.map((p) => <li key={p.id}>{p.name}: {p.stock} in stock <StockForm productId={p.id} name={p.name} /></li>)}
      </ul>
      <h2>Orders to ship</h2>
      <ul aria-label="Orders to ship">
        {data.orders.filter((o) => o.status === 'placed').map((o) => (
          <li key={o.id}>
            {o.address.name}: {o.items.map((i) => `${i.quantity} x ${i.name}`).join(', ')}{' '}
            <ActionButton url={`/api/orders/${o.id}/ship`}>Mark as shipped</ActionButton>
          </li>
        ))}
      </ul>
    </>
  );
}
