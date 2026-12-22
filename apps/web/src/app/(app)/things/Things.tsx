'use client';

import { gearNames, type Item, type ItemKind } from '@oevpets/core';
import { useItems, type Home } from '@oevpets/data';
import Link from 'next/link';
import { buttonClass, Card, Loading } from 'oev-design-system/web';

import { NoPets } from '@/ui/NoPets';
import { Problem } from '@/ui/Problem';
import { ItemLink } from '@/ui/Things';
import { WithHome } from '@/ui/WithHome';

const GROUPS: { kind: ItemKind; title: string }[] = [
  { kind: 'toy', title: 'Toys' },
  { kind: 'gear', title: 'Gear' },
  { kind: 'bedding', title: 'Bedding' },
];

export function Things() {
  return (
    <WithHome>
      {({ pets }) => (
        <>
          <div className="row between">
            <h1 className="title">Things</h1>
            {pets.length ? (
              <div className="row">
                <Link href="/things/wash" className={buttonClass({ variant: 'secondary' })}>Log a wash</Link>
                <Link href="/things/new" className={buttonClass({ variant: 'primary' })}>Add a thing</Link>
              </div>
            ) : null}
          </div>
          {pets.length ? <List pets={pets} /> : <NoPets />}
        </>
      )}
    </WithHome>
  );
}

function List({ pets }: Pick<Home, 'pets'>) {
  const { data, error, isLoadingError, refetch } = useItems();
  if (isLoadingError) return <Problem error={error} onRetry={refetch} />;
  if (!data) return <Loading />;
  if (data.length === 0) {
    return <Card title="Nothing here yet"><p className="oev-muted">Add toys, gear such as a collar or a leash, and bedding.</p></Card>;
  }
  const about = (item: Item) =>
    [item.gearType && gearNames[item.gearType], ...pets.filter(({ id }) => item.petIds.includes(id)).map(({ name }) => name)].filter(Boolean).join(' · ');
  const list = (items: Item[]) => <ul className="people">{items.map((item) => <li key={item.id}><ItemLink item={item} note={about(item)} /></li>)}</ul>;
  const away = data.filter(({ retired }) => retired);
  return (
    <>
      {GROUPS.map(({ kind, title }) => {
        const items = data.filter((item) => item.kind === kind && !item.retired);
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
