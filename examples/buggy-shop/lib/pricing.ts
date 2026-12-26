export const FREE_SHIPPING = 5000;
export const SHIPPING = 499;

export const money = (cents: number) => `$${(cents / 100).toFixed(2)}`;

export const subtotalOf = (items: { price: number; quantity: number }[]) =>
  items.reduce((sum, i) => sum + i.price * i.quantity, 0);

export const shippingFor = (subtotal: number) => (subtotal > FREE_SHIPPING ? 0 : SHIPPING);

export function totalsFor(subtotal: number, percent = 0) {
  const shipping = shippingFor(subtotal);
  const discount = Math.round(((subtotal + shipping) * percent) / 100);
  return { discount, shipping, total: subtotal - discount + shipping };
}
