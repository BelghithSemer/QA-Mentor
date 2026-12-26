export type Review = { id: string; name: string; rating: number; text: string };
export type Product = { id: string; name: string; description: string; price: number; stock: number; reviews: Review[] };
export type Address = { name: string; street: string; city: string; postcode: string };
export type OrderItem = { productId: string; name: string; price: number; quantity: number };
export type Order = {
  id: string; email: string | null; status: 'placed' | 'shipped' | 'cancelled';
  items: OrderItem[]; discount: number; shipping: number; total: number; address: Address;
};

type Data = { products: Product[]; orders: Order[]; sessions: Record<string, string> };

const shared = globalThis as unknown as { shopData?: Data };

// Prices are in cents.
export const data: Data = (shared.shopData ??= {
  products: [
    { id: 'mug', name: 'Stoneware mug', description: 'Holds 350 ml. Dishwasher safe.', price: 1250, stock: 20, reviews: [] },
    { id: 'lamp', name: 'Desk lamp', description: 'Warm light with a folding arm.', price: 3900, stock: 3, reviews: [] },
    { id: 'notebook', name: 'Notebook', description: '120 dotted pages.', price: 600, stock: 50, reviews: [] },
    { id: 'tote', name: 'Canvas tote', description: 'Strong enough for the weekly shop.', price: 1800, stock: 0, reviews: [] },
  ],
  orders: [],
  sessions: {},
});

export const findProduct = (id: string) => data.products.find((p) => p.id === id);
export const findOrder = (id: string) => data.orders.find((o) => o.id === id);
