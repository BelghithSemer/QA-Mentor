'use client';
import { useRouter } from 'next/navigation';
import type { OrderItem } from '@/lib/data';
import { addToCart } from '@/lib/use-cart';

export function OrderAgain({ items }: { items: OrderItem[] }) {
  const router = useRouter();
  function again() {
    for (const item of items) addToCart(item.productId);
    router.push('/cart');
  }
  return <button onClick={again}>Order again</button>;
}
