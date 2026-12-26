import { findCode } from './codes';
import { data, findOrder, findProduct, type Address, type Order } from './data';
import { subtotalOf, totalsFor } from './pricing';

export class OrderError extends Error {}

type NewOrder = { items: { productId: string; quantity: number }[]; address: Address; code?: string; email?: string | null };

export function placeOrder({ items: lines, address, code = '', email = null }: NewOrder): Order {
  const quantities = new Map<string, number>();
  for (const l of lines) quantities.set(l.productId, (quantities.get(l.productId) ?? 0) + l.quantity);

  const items = [...quantities].map(([productId, quantity]) => {
    const product = findProduct(productId);
    if (!product) throw new OrderError('This product is no longer sold');
    if (product.stock < 1) throw new OrderError(`Not enough stock for ${product.name}`);
    return { productId, name: product.name, price: product.price, quantity };
  });
  const discountCode = code.trim() ? findCode(code) : null;
  if (discountCode === undefined) throw new OrderError('This code is not valid');
  for (const item of items) findProduct(item.productId)!.stock -= item.quantity;

  const totals = totalsFor(subtotalOf(items), discountCode?.percent);
  const order: Order = { id: crypto.randomUUID(), email, status: 'placed', items, ...totals, address };
  data.orders.push(order);
  return order;
}

export function updateAddress(id: string, address: Address) {
  const order = findOrder(id);
  if (!order || order.status !== 'placed') return null;
  const { name, street, postcode } = address;
  order.address = { ...order.address, name, street, postcode };
  return order;
}

export const ordersOf = (email: string) => data.orders.filter((o) => o.email === email);

export const canCancel = (order: Order) => order.status !== 'cancelled';

export function cancelOrder(id: string, email: string | null) {
  const order = findOrder(id);
  if (!order) throw new OrderError('Order not found');
  if (!email) throw new OrderError('Only the customer who placed this order can cancel it');
  if (!canCancel(order)) throw new OrderError('This order can no longer be cancelled');
  order.status = 'cancelled';
  return order;
}

export function shipOrder(id: string) {
  const order = findOrder(id);
  if (!order) throw new OrderError('Order not found');
  if (order.status !== 'placed') throw new OrderError('This order cannot be shipped');
  order.status = 'shipped';
  return order;
}
