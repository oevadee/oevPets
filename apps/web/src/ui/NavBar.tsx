'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const LINKS = [
  { href: '/', label: 'Today' },
  { href: '/walks', label: 'Walks' },
  { href: '/food', label: 'Food' },
  { href: '/things', label: 'Things' },
  { href: '/pets', label: 'Pets' },
  { href: '/friends', label: 'Friends' },
  { href: '/settings', label: 'Settings' },
];

export function NavBar() {
  const path = usePathname();
  return (
    <header className="bar">
      <nav className="bar-content" aria-label="Main">
        <span className="brand">oevPets</span>
        {LINKS.map(({ href, label }) => (
          <Link key={href} href={href} aria-current={path === href ? 'page' : undefined}>
            {label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
