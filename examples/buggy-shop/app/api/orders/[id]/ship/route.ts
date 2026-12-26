import { OrderError, shipOrder } from '@/lib/orders';
import { currentEmail, OWNER } from '@/lib/session';

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  if ((await currentEmail()) !== OWNER) return Response.json({ error: 'Only the shop owner can do this' }, { status: 403 });
  try {
    return Response.json(shipOrder((await params).id));
  } catch (e) {
    if (e instanceof OrderError) return Response.json({ error: e.message }, { status: 409 });
    throw e;
  }
}
