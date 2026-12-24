import { dayIn, describeWashing, type Item } from '@oevpets/core';
import { useWashes, useZoneOf } from '@oevpets/data';
import { useRouter } from 'expo-router';

import { shortDay } from '@/dates';
import { Photo } from '@/ui/Avatar';
import { Row } from '@/ui/Rows';

/** A thing with its last wash. Opens it. */
export function ItemRow({ item, note }: { item: Item; note?: string }) {
  const router = useRouter();
  const { data: washes } = useWashes();
  const zone = useZoneOf()(item.householdId);
  const washing = item.retired ? 'Put away' : washes && describeWashing(item, washes, zone, dayIn(zone, new Date()), shortDay);
  const details = [note, washing].filter((detail) => !!detail);
  return (
    <Row
      title={item.name}
      lines={[details.join(' · ')]}
      label={[item.name, ...details].join(', ')}
      picture={<Photo of={item} size={44} />}
      onPress={() => router.push(`/things/${item.id}`)}
    />
  );
}
