import { notFound } from 'next/navigation';
import { findOrder } from '@/lib/data';
import { EditAddressForm } from './edit-address-form';

export const dynamic = 'force-dynamic';

export default async function EditAddressPage({ params }: { params: Promise<{ id: string }> }) {
  const order = findOrder((await params).id);
  if (!order || order.status !== 'placed') notFound();
  return (
    <>
      <h1>Change delivery address</h1>
      <EditAddressForm orderId={order.id} address={order.address} />
    </>
  );
}
