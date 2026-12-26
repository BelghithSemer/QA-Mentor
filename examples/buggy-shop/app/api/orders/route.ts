import { OrderError, placeOrder } from '@/lib/orders';
import { currentEmail } from '@/lib/session';
import { orderSchema } from '@/lib/validation';

export async function POST(req: Request) {
  const input = orderSchema.safeParse(await req.json().catch(() => null));
  if (!input.success) return Response.json({ error: input.error.issues[0].message }, { status: 400 });
  try {
    return Response.json(placeOrder({ ...input.data, email: await currentEmail() }), { status: 201 });
  } catch (e) {
    if (e instanceof OrderError) return Response.json({ error: e.message }, { status: 409 });
    throw e;
  }
}
