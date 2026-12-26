import { cancelOrder, OrderError } from '@/lib/orders';
import { currentEmail } from '@/lib/session';

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    return Response.json(cancelOrder((await params).id, await currentEmail()));
  } catch (e) {
    if (e instanceof OrderError) return Response.json({ error: e.message }, { status: 409 });
    throw e;
  }
}
