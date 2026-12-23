'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { IconButton } from 'oev-design-system/web';
import { useEffect, useRef } from 'react';

const LINKS = [
  { href: '/', label: 'Today' },
  { href: '/walks', label: 'Walks' },
  { href: '/food', label: 'Food' },
  { href: '/things', label: 'Things' },
  { href: '/pets', label: 'Pets' },
  { href: '/friends', label: 'Friends' },
  { href: '/settings', label: 'Settings' },
];

/** The links in a row, or on a small screen behind a button that slides them in. app.css picks which. */
export function NavBar() {
  const path = usePathname();
  const menu = useRef<HTMLDialogElement>(null);
  const close = () => menu.current?.close();

  useEffect(close, [path]); // Also for the browser's back button.
  useEffect(() => {
    // An open menu blocks the page, so it cannot stay when the screen turns wide. Same width as in app.css.
    const wide = window.matchMedia('(min-width: 641px)');
    wide.addEventListener('change', close);
    return () => wide.removeEventListener('change', close);
  }, []);

  const links = LINKS.map(({ href, label }) => (
    <Link key={href} href={href} aria-current={path === href ? 'page' : undefined} onClick={close}>
      {label}
    </Link>
  ));
  return (
    <>
      <header className="bar">
        <div className="bar-content">
          <span className="brand">oevPets</span>
          <nav className="bar-links" aria-label="Main">
            {links}
          </nav>
          <IconButton
            className="menu-button"
            icon={<Lines d="M4 7h16M4 12h16M4 17h16" />}
            label="Menu"
            aria-haspopup="dialog"
            onPress={() => menu.current?.showModal()}
          />
        </div>
      </header>
      <dialog
        ref={menu}
        className="menu"
        aria-label="Menu"
        onClick={(event) => {
          if (event.target === event.currentTarget) close(); // The backdrop: the content fills the rest.
        }}
      >
        <div className="menu-content">
          <div className="menu-head">
            <span className="brand">oevPets</span>
            <IconButton icon={<Lines d="M6 6l12 12M18 6L6 18" />} label="Close menu" onPress={close} />
          </div>
          <nav className="menu-links" aria-label="Main">
            {links}
          </nav>
        </div>
      </dialog>
    </>
  );
}

function Lines({ d }: { d: string }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}
