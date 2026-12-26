import Link from 'next/link';

export const metadata = { title: 'Corner Shop' };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <nav><Link href="/">Products</Link> <Link href="/cart">Cart</Link> <Link href="/my-orders">My orders</Link></nav>
        <main>{children}</main>
      </body>
    </html>
  );
}
