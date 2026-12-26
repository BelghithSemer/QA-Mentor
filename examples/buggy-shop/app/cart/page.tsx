'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { Product } from '@/lib/data';
import { money, shippingFor, subtotalOf } from '@/lib/pricing';
import { useCart } from '@/lib/use-cart';

export default function CartPage() {
  const { cart, save, remove } = useCart();
  const [products, setProducts] = useState<Product[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    fetch('/api/products').then((r) => (r.ok ? r.json() : Promise.reject())).then(setProducts, () => setFailed(true));
  }, []);

  if (failed) return <p role="alert">Could not load your cart. Please try again.</p>;
  if (!cart || !products) return <p>Loading...</p>;

  const lines = cart.flatMap((line) => {
    const product = products.find((p) => p.id === line.productId);
    return product ? [{ ...line, name: product.name, price: product.price }] : [];
  });
  if (lines.length === 0) return <><h1>Cart</h1><p>Your cart is empty.</p></>;

  const subtotal = subtotalOf(lines);
  const shipping = shippingFor(subtotal);
  const setQuantity = (id: string, quantity: number) =>
    save(cart.map((l) => (l.productId === id ? { ...l, quantity: Math.min(10, Math.max(1, quantity || 1)) } : l)));

  return (
    <>
      <h1>Cart</h1>
      <ul>
        {lines.map((l) => (
          <li key={l.productId}>
            {l.name} {money(l.price)}{' '}
            <label>
              Quantity of {l.name}{' '}
              <input type="number" min={1} max={10} value={l.quantity} onChange={(e) => setQuantity(l.productId, e.target.valueAsNumber)} />
            </label>{' '}
            <button onClick={() => remove(l.productId)}>Remove {l.name}</button>
          </li>
        ))}
      </ul>
      <p>Subtotal: {money(subtotal)}</p>
      <p>Shipping: {shipping === 0 ? 'Free' : money(shipping)}</p>
      <p>Total: {money(subtotal + shipping)}</p>
      <Link href="/checkout">Go to checkout</Link>
    </>
  );
}
