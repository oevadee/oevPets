'use client';

import { itemFields } from '@oevpets/core';
import { useItems } from '@oevpets/data';
import { Page } from 'oev-design-system/web';

import { ItemForm } from '@/ui/ItemForm';
import { WithItem } from '@/ui/Things';
import { WithHome } from '@/ui/WithHome';

export function EditThing({ id }: { id: string }) {
  const { data } = useItems();
  const name = data?.find((item) => item.id === id)?.name;
  return (
    <Page title={name ? `Edit ${name}` : 'Edit'} width="form">
      <WithHome>
        {(home) => <WithItem id={id}>{(item) => <ItemForm start={itemFields(item)} home={home} />}</WithItem>}
      </WithHome>
    </Page>
  );
}
