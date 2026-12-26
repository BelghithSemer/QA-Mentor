'use client';
import { useState } from 'react';
import { addToCart } from '@/lib/use-cart';

export function AddButton({ productId }: { productId: string }) {
  const [added, setAdded] = useState(false);
  return (
    <>
      <button onClick={() => { addToCart(productId); setAdded(true); }}>Add to cart</button>
      {added && <p role="status">Added to cart</p>}
    </>
  );
}
