import { itemFields } from '@oevpets/core';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { ItemForm } from '@/things/ItemForm';
import { WithItem } from '@/things/WithItem';
import { ModalScreen } from '@/ui/ModalScreen';
import { WithHome } from '@/ui/WithHome';

export default function EditThingScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <ModalScreen>
      <WithHome>
        {(home) => <WithItem id={id}>{(item) => <ItemForm start={itemFields(item)} home={home} onSaved={() => router.back()} />}</WithItem>}
      </WithHome>
    </ModalScreen>
  );
}
