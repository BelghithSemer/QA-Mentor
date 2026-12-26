import { updateAddress } from '@/lib/orders';
import { addressSchema } from '@/lib/validation';

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const input = addressSchema.safeParse(await req.json().catch(() => null));
  if (!input.success) return Response.json({ error: input.error.issues[0].message }, { status: 400 });
  const order = updateAddress((await params).id, input.data);
  if (!order) return Response.json({ error: 'Order not found' }, { status: 404 });
  return Response.json(order);
}
