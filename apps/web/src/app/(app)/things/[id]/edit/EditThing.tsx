'use client';

import { itemFields } from '@oevpets/core';

import { ItemForm } from '@/ui/ItemForm';
import { WithItem } from '@/ui/Things';
import { WithHome } from '@/ui/WithHome';

export function EditThing({ id }: { id: string }) {
  return (
    <WithHome>
      {(home) => (
        <WithItem id={id}>
          {(item) => (
            <>
              <h1 className="oev-title">Edit {item.name}</h1>
              <ItemForm start={itemFields(item)} home={home} />
            </>
          )}
        </WithItem>
      )}
    </WithHome>
  );
}
