import Link from 'next/link';
import { listProducts } from '@/lib/catalog';
import { data } from '@/lib/data';
import { money } from '@/lib/pricing';

export const dynamic = 'force-dynamic';

export default async function ProductsPage({ searchParams }: { searchParams: Promise<{ search?: string; sort?: string }> }) {
  const { search = '', sort = '' } = await searchParams;
  const products = listProducts(search, sort);
  return (
    <>
      <h1>Products</h1>
      <p>Free shipping on orders of $50 or more.</p>
      <form>
        <label>Search <input name="search" defaultValue={search} /></label>{' '}
        <label>
          Sort by{' '}
          <select name="sort" defaultValue={sort}><option value="">Our choice</option><option value="price">Price, low to high</option></select>
        </label>{' '}
        <button>Show</button>
      </form>
      {data.products.length === 0 && <p>No products found.</p>}
      <ul aria-label="Products">
        {products.map((p) => (
          <li key={p.id}>
            <Link href={`/products/${p.id}`}>{p.name}</Link> {money(p.price)}{p.stock <= 0 && ' (sold out)'}
          </li>
        ))}
      </ul>
    </>
  );
}
