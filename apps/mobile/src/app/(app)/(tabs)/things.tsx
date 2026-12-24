import { gearNames, type Item, type ItemKind } from '@oevpets/core';
import { useItems, type Home } from '@oevpets/data';
import { useRouter } from 'expo-router';
import { Button, EmptyState, Screen, SettingsCard, spacing } from 'oev-design-system/native';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { ItemRow } from '@/things/ItemRow';
import { RefusedWashes } from '@/things/RefusedWashes';
import { Loading } from '@/ui/Loading';
import { NoPets } from '@/ui/NoPets';
import { Problem } from '@/ui/Problem';
import { Rows } from '@/ui/Rows';
import { TabHead } from '@/ui/TabHead';
import { WithHome } from '@/ui/WithHome';

const GROUPS: { kind: ItemKind; title: string; icon: string }[] = [
  { kind: 'toy', title: 'Toys', icon: 'teddybear.fill' },
  { kind: 'gear', title: 'Gear', icon: 'backpack.fill' },
  { kind: 'bedding', title: 'Bedding', icon: 'bed.double.fill' },
];

export default function ThingsScreen() {
  return (
    <Screen scroll style={styles.screen}>
      <TabHead title="Things" />
      <WithHome>
        {(home) => (home.pets.length === 0 ? <NoPets /> : <Things pets={home.pets} />)}
      </WithHome>
    </Screen>
  );
}

function Things({ pets }: Pick<Home, 'pets'>) {
  const router = useRouter();
  const { data, error, isLoadingError, refetch } = useItems();
  const [showAway, setShowAway] = useState(false);
  if (isLoadingError) return <Problem error={error} onRetry={refetch} />;
  if (!data) return <Loading />;
  const add = () => router.push('/things/new');
  if (data.length === 0) {
    return <EmptyState title="Nothing here yet" body="Add toys, gear such as a collar or a leash, and bedding." action={{ label: 'Add a thing', onPress: add }} />;
  }
  const inUse = data.filter(({ retired }) => !retired);
  const away = data.filter(({ retired }) => retired);
  const about = (item: Item) =>
    [item.gearType && gearNames[item.gearType], ...pets.filter(({ id }) => item.petIds.includes(id)).map(({ name }) => name)].filter(Boolean).join(' · ');
  return (
    <>
      <RefusedWashes />
      {inUse.some(({ washable }) => washable) ? <Button label="Log a wash" icon="washer.fill" variant="soft" onPress={() => router.push('/things/wash')} /> : null}
      {GROUPS.map(({ kind, title, icon }) => {
        const items = inUse.filter((item) => item.kind === kind);
        return items.length ? (
          <SettingsCard key={kind} title={title} icon={icon}>
            <Rows>{items.map((item) => <ItemRow key={item.id} item={item} note={about(item)} />)}</Rows>
          </SettingsCard>
        ) : null;
      })}
      <Button label="Add a thing" icon="plus" variant="soft" onPress={add} />
      {away.length ? <Button label={showAway ? 'Hide what was put away' : `Show what was put away (${away.length})`} variant="quiet" onPress={() => setShowAway(!showAway)} /> : null}
      {showAway && away.length ? (
        <SettingsCard title="Put away" icon="archivebox.fill">
          <Rows>{away.map((item) => <ItemRow key={item.id} item={item} note={about(item)} />)}</Rows>
        </SettingsCard>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({ screen: { gap: spacing.md } });
