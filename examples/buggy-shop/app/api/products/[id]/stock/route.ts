import { findProduct } from '@/lib/data';
import { currentEmail } from '@/lib/session';
import { stockSchema } from '@/lib/validation';

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await currentEmail())) return Response.json({ error: 'Only the shop owner can do this' }, { status: 403 });
  const product = findProduct((await params).id);
  if (!product) return Response.json({ error: 'Product not found' }, { status: 404 });
  const input = stockSchema.safeParse(await req.json().catch(() => null));
  if (!input.success) return Response.json({ error: input.error.issues[0].message }, { status: 400 });
  product.stock += input.data.amount;
  return Response.json({ stock: product.stock });
}
