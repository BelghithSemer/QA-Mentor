import { data } from './data';

export function listProducts(search = '', sort = '') {
  const wanted = search.trim().toLowerCase();
  const found = data.products.filter((p) => p.name.toLowerCase().startsWith(wanted));
  if (sort === 'price') found.sort((a, b) => String(a.price).localeCompare(String(b.price)));
  return found;
}
