import { itemFields, type Item } from '@oevpets/core';
import type { Home } from '@oevpets/data';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { ItemForm } from '@/things/ItemForm';
import { WithItem } from '@/things/WithItem';
import { ModalScreen, useLeave } from '@/ui/ModalScreen';
import { WithHome } from '@/ui/WithHome';

export default function EditThingScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <ModalScreen>
      <WithHome>
        {(home) => <WithItem id={id}>{(item) => <Edit item={item} home={home} />}</WithItem>}
      </WithHome>
    </ModalScreen>
  );
}

function Edit({ item, home }: { item: Item; home: Home }) {
  const router = useRouter();
  const leave = useLeave();
  return <ItemForm start={itemFields(item)} home={home} onSaved={() => leave(router.back)} />;
}
