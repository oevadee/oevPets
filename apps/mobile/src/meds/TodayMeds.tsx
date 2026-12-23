import { dayIn, dosesToday, VET_ADVICE, type DueDose, type Pet } from '@oevpets/core';
import { useData, useDoses, useMedicines, useSchedules, useZoneOf } from '@oevpets/data';
import { useRouter } from 'expo-router';
import { Button, minTouch, spacing, Text, useTheme } from 'oev-design-system/native';
import { Pressable, StyleSheet, View } from 'react-native';

import { shortDay } from '@/dates';
import { ErrorText } from '@/ui/ErrorText';

import { DoseLine } from './DoseLine';
import { useGive } from './useLogDose';

/** A dose that comes later has its button from this long before. Until then a tap on its line logs it. */
const EARLY = 2 * 60 * 60_000;

/** The doses of a pet today, what is still open from before, and what it had besides. */
export function TodayMeds({ pet, now }: { pet: Pet; now: Date }) {
  const { colors } = useTheme();
  const { profile, newId } = useData();
  const zone = useZoneOf()(pet.householdId);
  const { data: medicines = [] } = useMedicines();
  const { data: schedules = [] } = useSchedules();
  const { data: doses = [] } = useDoses();
  const { give, giving, problem } = useGive();
  const { due, extras } = dosesToday(pet.id, medicines, schedules, doses, now, zone);
  if (due.length + extras.length === 0) return null;
  const today = dayIn(zone, now);
  const hasButton = ({ state, at }: DueDose) =>
    state === 'due' || state === 'late' || (state === 'later' && at.getTime() - now.getTime() <= EARLY);
  return (
    <View style={[styles.doses, { borderColor: colors.line }]}>
      {due.map((planned) => {
        const { slot, medicine, schedule, logged } = planned;
        return (
          <View key={`${slot.scheduleId} ${slot.day} ${slot.time}`} style={styles.dose}>
            <View style={styles.words}>
              {logged.length ? <Text>{nameOf(planned, today)}</Text> : <OpenDose planned={planned} today={today} pet={pet} />}
              {logged.map((dose) => <DoseLine key={dose.id} dose={dose} />)}
            </View>
            {hasButton(planned) ? (
              <Button
                variant="soft"
                label="Give"
                accessibilityLabel={`Give ${pet.name} ${schedule.dose} of ${medicine.name}, ${slot.time}`}
                disabled={giving}
                onPress={() => give({
                  id: newId(), householdId: pet.householdId, medicineId: medicine.id, slot, dose: schedule.dose,
                  status: 'given', at: new Date().toISOString(), givenBy: profile.userId,
                })}
              />
            ) : null}
          </View>
        );
      })}
      {extras.map(({ dose, medicine }) => <DoseLine key={dose.id} dose={dose} name={medicine.name} />)}
      {due.some(({ state }) => state === 'late' || state === 'missed') ? <Text variant="caption">{VET_ADVICE}</Text> : null}
      <ErrorText>{problem}</ErrorText>
    </View>
  );
}

const nameOf = ({ slot, medicine, schedule }: DueDose, today: string) =>
  `${slot.day === today ? '' : `${shortDay(slot.day)}, `}${slot.time} · ${medicine.name} · ${schedule.dose}`;

const STATES = { due: 'Due now', late: 'Late', missed: 'Missed', later: null, logged: null } as const;

/** Not logged yet. A tap opens the form, to say when it was or that it was skipped. */
function OpenDose({ planned, today, pet }: { planned: DueDose; today: string; pet: Pet }) {
  const router = useRouter();
  const { slot, medicine } = planned;
  const state = STATES[planned.state];
  const name = nameOf(planned, today);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[pet.name, name, state].filter(Boolean).join(', ')}
      accessibilityHint="Logs it as given or skipped"
      onPress={() => router.push({ pathname: '/doses/new', params: { medicineId: medicine.id, scheduleId: slot.scheduleId, day: slot.day, time: slot.time } })}
      style={({ pressed }) => [styles.open, { opacity: pressed ? 0.7 : 1 }]}
    >
      <Text>{name}</Text>
      {state ? <Text variant="caption" color={planned.state === 'due' ? 'accent' : 'danger'}>{state}</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  doses: { gap: spacing.sm, paddingTop: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth },
  // With large text the button goes below.
  dose: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm, minHeight: minTouch },
  words: { flexGrow: 1, flexShrink: 1, flexBasis: 160 },
  open: { minHeight: minTouch, justifyContent: 'center' },
});
