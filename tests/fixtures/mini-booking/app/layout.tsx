import Link from 'next/link';

export const metadata = { title: 'Mini Booking' };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <nav><Link href="/">Events</Link> <Link href="/events/new">Create an event</Link></nav>
        <main>{children}</main>
      </body>
    </html>
  );
}
