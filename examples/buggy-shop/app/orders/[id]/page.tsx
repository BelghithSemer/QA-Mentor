import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ActionButton } from '@/app/action-button';
import { findOrder } from '@/lib/data';
import { canCancel } from '@/lib/orders';
import { money } from '@/lib/pricing';
import { currentEmail } from '@/lib/session';
import { OrderAgain } from './order-again';

export const dynamic = 'force-dynamic';

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const order = findOrder((await params).id);
  if (!order) notFound();
  const { name, street, city, postcode } = order.address;
  const mine = order.email !== null && order.email === (await currentEmail());
  return (
    <>
      <h1>Thank you for your order</h1>
      <p>Status: {order.status}</p>
      <ul aria-label="Products">{order.items.map((i) => <li key={i.productId}>{i.quantity} x {i.name}</li>)}</ul>
      {order.discount > 0 && <p>Discount: -{money(order.discount)}</p>}
      <p>Shipping: {order.shipping === 0 ? 'Free' : money(order.shipping)}</p>
      <p>Total: {money(order.total)}</p>
      <h2>Delivery address</h2>
      <address>{name}, {street}, {city}, {postcode}</address>
      {order.status === 'placed' && <p><Link href={`/orders/${order.id}/edit`}>Change address</Link></p>}
      <OrderAgain items={order.items} />
      {mine && canCancel(order) && <ActionButton url={`/api/orders/${order.id}/cancel`}>Cancel order</ActionButton>}
    </>
  );
}
