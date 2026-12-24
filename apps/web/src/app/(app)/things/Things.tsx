'use client';

import { gearNames, type Item, type ItemKind } from '@oevpets/core';
import { useItems, type Home } from '@oevpets/data';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { buttonClass, Card, EmptyState } from 'oev-design-system/web';

import { NoPets } from '@/ui/NoPets';
import { ItemLink, WithItems } from '@/ui/Things';
import { WithHome } from '@/ui/WithHome';

const GROUPS: { kind: ItemKind; title: string }[] = [
  { kind: 'toy', title: 'Toys' },
  { kind: 'gear', title: 'Gear' },
  { kind: 'bedding', title: 'Bedding' },
];

export function Things() {
  const { data } = useItems();
  return (
    <WithHome title="Things" actions={({ pets }) => (pets.length === 0 || data?.length === 0 ? null : <Actions />)}>
      {({ pets }) => (pets.length ? <WithItems>{(items) => <List items={items} pets={pets} />}</WithItems> : <NoPets />)}
    </WithHome>
  );
}

const Actions = () => (
  <>
    <Link href="/things/wash" className={buttonClass({ variant: 'secondary' })}>Log a wash</Link>
    <Link href="/things/new" className={buttonClass({ variant: 'primary' })}>Add a thing</Link>
  </>
);

function List({ items: all, pets }: Pick<Home, 'pets'> & { items: Item[] }) {
  const router = useRouter();
  if (all.length === 0) {
    return (
      <EmptyState
        title="Nothing here yet"
        body="Add toys, gear such as a collar or a leash, and bedding."
        action={{ label: 'Add a thing', onPress: () => router.push('/things/new') }}
      />
    );
  }
  const about = (item: Item) =>
    [item.gearType && gearNames[item.gearType], ...pets.filter(({ id }) => item.petIds.includes(id)).map(({ name }) => name)].filter(Boolean).join(' · ');
  const list = (items: Item[]) => <ul className="people">{items.map((item) => <li key={item.id}><ItemLink item={item} note={about(item)} /></li>)}</ul>;
  const away = all.filter(({ retired }) => retired);
  return (
    <>
      {GROUPS.map(({ kind, title }) => {
        const items = all.filter((item) => item.kind === kind && !item.retired);
        return items.length ? <Card key={kind} title={title}>{list(items)}</Card> : null;
      })}
      {away.length ? (
        <details>
          <summary>Put away ({away.length})</summary>
          {list(away)}
        </details>
      ) : null}
    </>
  );
}
