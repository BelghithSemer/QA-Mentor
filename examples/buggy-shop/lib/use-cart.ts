'use client';
import { useEffect, useState } from 'react';

export type CartLine = { productId: string; quantity: number };

const KEY = 'cart';
const read = (): CartLine[] => JSON.parse(localStorage.getItem(KEY) ?? '[]');

export function addToCart(productId: string, quantity = 1) {
  const cart = read();
  const line = cart.find((l) => l.productId === productId);
  if (line) line.quantity = Math.min(10, line.quantity + quantity);
  else cart.push({ productId, quantity });
  localStorage.setItem(KEY, JSON.stringify(cart));
}

export function useCart() {
  const [cart, setCart] = useState<CartLine[] | null>(null);
  useEffect(() => setCart(read()), []);

  function save(next: CartLine[]) {
    localStorage.setItem(KEY, JSON.stringify(next));
    setCart(next);
  }
  const remove = (productId: string) => setCart((cart ?? []).filter((l) => l.productId !== productId));
  return { cart, save, remove };
}
