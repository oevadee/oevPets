'use client';

import { useData } from '@oevpets/data';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { IconButton } from 'oev-design-system/web';
import { useEffect, useRef } from 'react';

import { PersonAvatar } from './PersonAvatar';

/** The same places as the tabs of the iPhone, in the same order. Then what opens from the side there. */
const GROUPS: { href: string; label: string; picture?: boolean }[][] = [
  [
    { href: '/', label: 'Today' },
    { href: '/walks', label: 'Walks' },
    { href: '/food', label: 'Food' },
    { href: '/pets', label: 'Pets' },
    { href: '/things', label: 'Things' },
  ],
  [
    { href: '/friends', label: 'Friends' },
    { href: '/settings', label: 'Profile and settings', picture: true },
  ],
];

/** `true` stands for a page inside a section, such as a pet in Pets. Every path starts with `/`, so Today has none. */
const current = (path: string, href: string) => (path === href ? 'page' : path.startsWith(`${href}/`) ? true : undefined);

/** The links in a row, or on a small screen behind a button that slides them in. app.css picks which. */
export function NavBar() {
  const path = usePathname();
  const { profile } = useData();
  const menu = useRef<HTMLDialogElement>(null);
  const close = () => menu.current?.close();

  useEffect(close, [path]); // Also for the browser's back button.
  useEffect(() => {
    // An open menu blocks the page, so it cannot stay when the screen turns wide. Same width as in app.css.
    const wide = window.matchMedia('(min-width: 641px)');
    wide.addEventListener('change', close);
    return () => wide.removeEventListener('change', close);
  }, []);

  const links = GROUPS.map((group) => (
    <div key={group[0]!.href} className="nav-group">
      {group.map(({ href, label, picture }) => (
        <Link key={href} href={href} className={picture ? 'nav-profile' : undefined} aria-current={current(path, href)} onClick={close}>
          {picture ? <PersonAvatar of={profile} size={32} /> : null}
          <span>{label}</span>
        </Link>
      ))}
    </div>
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
