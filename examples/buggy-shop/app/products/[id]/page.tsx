import { notFound } from 'next/navigation';
import { findProduct } from '@/lib/data';
import { money } from '@/lib/pricing';
import { averageRating } from '@/lib/reviews';
import { AddButton } from './add-button';
import { ReviewForm } from './review-form';

export const dynamic = 'force-dynamic';

export default async function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  const product = findProduct((await params).id);
  if (!product) notFound();
  const { reviews } = product;
  return (
    <>
      <h1>{product.name}</h1>
      <p>{product.description}</p>
      <p>{money(product.price)}</p>
      <p>{product.stock > 0 ? `${product.stock} in stock` : 'Sold out'}</p>
      {product.stock > 0 && <AddButton productId={product.id} />}
      <h2>Reviews</h2>
      <p>{reviews.length === 0 ? 'No reviews yet.' : `Rated ${averageRating(reviews)} out of 5`}</p>
      <ul aria-label="Reviews">{reviews.map((r) => <li key={r.id}>{r.name}: {r.rating} out of 5. {r.text}</li>)}</ul>
      <ReviewForm productId={product.id} />
    </>
  );
}
