import { findProduct } from '@/lib/data';
import { addReview } from '@/lib/reviews';
import { reviewSchema } from '@/lib/validation';

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const product = findProduct((await params).id);
  if (!product) return Response.json({ error: 'Product not found' }, { status: 404 });
  const input = reviewSchema.safeParse(await req.json().catch(() => null));
  if (!input.success) return Response.json({ error: input.error.issues[0].message }, { status: 400 });
  return Response.json(await addReview(product, input.data), { status: 201 });
}
