import type { Friend } from '@oevpets/core';
import { useChangeFriend } from '@oevpets/data';
import { Button, SettingsCard, spacing } from 'oev-design-system/native';
import { StyleSheet, View } from 'react-native';

import { ErrorText } from '@/ui/ErrorText';
import { Rows } from '@/ui/Rows';

import { FriendRow } from './FriendRow';

/** People who want to be friends. Nothing when nobody does. */
export function Requests({ people }: { people: Friend[] }) {
  const change = useChangeFriend();
  if (people.length === 0) return null;
  return (
    <SettingsCard title={people.length === 1 ? '1 request' : `${people.length} requests`} icon="person.badge.plus">
      <Rows>
        {people.map((person) => (
          <View key={person.userId} style={styles.request}>
            <FriendRow person={person} />
            <View style={styles.answers}>
              {/* The main button of the screen, unless there are several. */}
              <Button style={styles.answer} variant={people.length === 1 ? 'primary' : 'soft'} label="Accept" accessibilityLabel={`Accept ${person.displayName}`} disabled={change.isPending} onPress={() => change.mutate({ change: 'accept', userId: person.userId })} />
              <Button style={styles.answer} variant="quiet" label="Decline" accessibilityLabel={`Decline ${person.displayName}`} disabled={change.isPending} onPress={() => change.mutate({ change: 'remove', userId: person.userId })} />
            </View>
          </View>
        ))}
      </Rows>
      <ErrorText>{change.error?.message}</ErrorText>
    </SettingsCard>
  );
}

const styles = StyleSheet.create({
  request: { gap: spacing.sm },
  answers: { flexDirection: 'row', gap: spacing.sm },
  answer: { flex: 1 },
});
