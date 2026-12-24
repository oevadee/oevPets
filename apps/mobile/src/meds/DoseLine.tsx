import { DOUBLE_DOSE, mayBeDouble, type Dose } from '@oevpets/core';
import { loggedId, useDoses, useHouseholds, useUnsent } from '@oevpets/data';
import { useRouter } from 'expo-router';
import { minTouch, Text } from 'oev-design-system/native';
import { Pressable, StyleSheet } from 'react-native';

import { momentOf, timeOf } from '@/dates';
import { DoneLine } from '@/ui/DoneLine';

/** Who gave a dose, or skipped it, and when. A tap changes it. */
export function DoseLine({ dose, name, withDay = false }: { dose: Dose; name?: string; withDay?: boolean }) {
  const router = useRouter();
  const { data: households = [] } = useHouseholds();
  const { data: doses = [] } = useDoses();
  const waiting = useUnsent().some(({ write, refused }) => !refused && loggedId(write) === dose.id);
  const people = households.find(({ id }) => id === dose.householdId)?.people ?? [];
  const by = people.length > 1 && people.find(({ userId }) => userId === dose.givenBy)?.displayName;
  const what = dose.status === 'given' ? 'Given' : 'Skipped';
  const line = [
    name && `${name} · ${dose.dose} · `,
    withDay ? `${what} ${momentOf(dose.at)}` : `${what} at ${timeOf(dose.at)}`,
    by && ` by ${by}`,
  ].filter(Boolean).join('');
  const shown = waiting ? `${line} · not sent yet` : line;
  const double = mayBeDouble(dose, doses);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[line, waiting && 'not sent yet', double && DOUBLE_DOSE].filter(Boolean).join(', ')}
      accessibilityHint="Changes it"
      onPress={() => router.push(`/doses/${dose.id}`)}
      style={({ pressed }) => [styles.line, { opacity: pressed ? 0.7 : 1 }]}
    >
      {dose.status === 'given' ? <DoneLine>{shown}</DoneLine> : <Text variant="caption" color="textMuted">{shown}</Text>}
      {double ? <Text variant="caption" color="danger">{DOUBLE_DOSE}</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({ line: { minHeight: minTouch, justifyContent: 'center' } });
