'use client';

import { useData } from '@oevpets/data';
import { usePathname } from 'next/navigation';
import { TopBar, type Place } from 'oev-design-system/web';

import { asPerson } from './PersonAvatar';

/** The same places as the tabs of the iPhone, in the same order. Then what opens from the side there. */
const PLACES: Place[] = [
  { href: '/', label: 'Today' },
  { href: '/walks', label: 'Walks' },
  { href: '/food', label: 'Food', also: ['/feedings'] },
  { href: '/pets', label: 'Pets', also: ['/meds', '/doses'] },
  { href: '/things', label: 'Things' },
  { href: '/friends', label: 'Friends' },
];

export function NavBar() {
  const { profile } = useData();
  return <TopBar app="oevPets" places={PLACES} path={usePathname()} person={asPerson(profile)} profileHref="/settings" />;
}
