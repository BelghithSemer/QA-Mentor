import type { Product, Review } from './data';

export async function addReview(product: Product, review: Omit<Review, 'id'>) {
  // Stands in for a database.
  await new Promise((done) => setTimeout(done, 200));
  const saved = { id: crypto.randomUUID(), ...review };
  product.reviews.push(saved);
  return saved;
}

export function averageRating(reviews: Review[]) {
  const average = reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length;
  return Math.round(average);
}
