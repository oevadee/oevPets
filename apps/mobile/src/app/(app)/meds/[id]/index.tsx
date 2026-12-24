import {
  addDays, checkMedicine, dayIn, dosesOf, DOSE_DAYS, VET_ADVICE,
  type Medicine, type MedicineErrors, type Schedule,
} from '@oevpets/core';
import { useArchiveMedicine, useChangeMedicine, useDoses, useEndSchedule, useNow, usePet, useZoneOf } from '@oevpets/data';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button, Screen, SettingsCard, spacing, Text } from 'oev-design-system/native';
import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { shortDay } from '@/dates';
import { DoseLine } from '@/meds/DoseLine';
import { describeSchedule, isOver } from '@/meds/Medicines';
import { WithMedicine } from '@/meds/WithMedicine';
import { ReminderHint } from '@/reminders/ReminderSettings';
import { DetailHead } from '@/ui/DetailHead';
import { ErrorText } from '@/ui/ErrorText';
import { Field } from '@/ui/Field';
import { Loading } from '@/ui/Loading';
import { Problem } from '@/ui/Problem';
import { Rows } from '@/ui/Rows';

export default function MedicineScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <Screen scroll style={styles.screen}>
      <WithMedicine id={id}>{(medicine, schedules) => <Details medicine={medicine} schedules={schedules} />}</WithMedicine>
    </Screen>
  );
}

function Details({ medicine, schedules }: { medicine: Medicine; schedules: Schedule[] }) {
  const router = useRouter();
  const { data: pet } = usePet(medicine.petId);
  const archive = useArchiveMedicine(() => router.back());

  const ask = () =>
    Alert.alert(`Stop ${medicine.name}?`, 'It is no longer due, and its reminders end. What was given stays in the history.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Stop', style: 'destructive', onPress: () => archive.mutate(medicine.id) },
    ]);

  return (
    <>
      <DetailHead title={medicine.name} line={[pet && `For ${pet.name}`, medicine.archived && 'No longer given'].filter(Boolean).join(' · ')} />
      {medicine.archived ? null : (
        <>
          <ReminderHint />
          <Schedules medicine={medicine} schedules={schedules} />
        </>
      )}
      <History medicine={medicine} schedules={schedules} />
      {medicine.archived ? null : (
        <>
          <NameAndNote medicine={medicine} />
          <Button variant="danger" label="Stop this medicine" loading={archive.isPending} onPress={ask} />
          <ErrorText>{archive.error?.message}</ErrorText>
        </>
      )}
    </>
  );
}

function Schedules({ medicine, schedules }: { medicine: Medicine; schedules: Schedule[] }) {
  const router = useRouter();
  const end = useEndSchedule();
  const today = dayIn(useZoneOf()(medicine.householdId), new Date());
  const change = (old?: string) => router.push({ pathname: '/meds/[id]/schedule', params: { id: medicine.id, ...(old && { old }) } });

  const ask = (schedule: Schedule) =>
    Alert.alert('End this schedule?', `${describeSchedule(schedule)} is not due any more, also not today.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'End it', style: 'destructive', onPress: () => end.mutate(schedule) },
    ]);

  return (
    <SettingsCard title="Schedule" icon="calendar">
      <Rows>
        {schedules.filter((schedule) => !isOver(schedule, today)).map((schedule) => {
          const name = describeSchedule(schedule);
          const days = [
            schedule.startsOn > today && `from ${shortDay(schedule.startsOn)}`,
            schedule.endsOn && `until ${shortDay(schedule.endsOn)}`,
          ].filter(Boolean).join(' ');
          return (
            <View key={schedule.id} style={styles.schedule}>
              <Text>{name}</Text>
              {days ? <Text variant="caption" color="textMuted">{days}</Text> : null}
              <View style={styles.actions}>
                <Button
                  variant="soft"
                  label={schedule.repeat === 'as_needed' ? 'Log a dose' : 'Log an extra dose'}
                  onPress={() => router.push({ pathname: '/doses/new', params: { medicineId: medicine.id, scheduleId: schedule.id } })}
                />
                <Button variant="secondary" label="Change" accessibilityLabel={`Change ${name}`} onPress={() => change(schedule.id)} />
                <Button variant="danger" label="End" accessibilityLabel={`End ${name}`} disabled={end.isPending} onPress={() => ask(schedule)} />
              </View>
            </View>
          );
        })}
      </Rows>
      <ErrorText>{end.error?.message}</ErrorText>
      <Button variant="quiet" label="Add a schedule" onPress={() => change()} />
    </SettingsCard>
  );
}

/** How many entries the history starts with. */
const PAGE = 20;

/** What was given and skipped, and what was missed in between. */
function History({ medicine, schedules }: { medicine: Medicine; schedules: Schedule[] }) {
  const { data, error, isLoadingError, refetch } = useDoses();
  const zone = useZoneOf()(medicine.householdId);
  const now = useNow();
  const [count, setCount] = useState(PAGE);
  if (isLoadingError) return <Problem error={error} onRetry={refetch} />;
  if (!data) return <Loading />;
  const today = dayIn(zone, now);
  const missed = dosesOf(medicine, schedules, data, addDays(today, 2 - DOSE_DAYS), today, now, zone)
    // Nobody waits for a dose after the medicine was stopped, but the day of that is not known here.
    .filter(({ state }) => state === 'missed' && !medicine.archived);
  const entries = [
    ...data.filter(({ medicineId }) => medicineId === medicine.id).map((dose) => ({ key: dose.id, at: Date.parse(dose.at), dose, slot: null })),
    ...missed.map(({ slot, at }) => ({ key: `${slot.scheduleId} ${slot.day} ${slot.time}`, at: at.getTime(), dose: null, slot })),
  ].sort((a, b) => b.at - a.at);
  return (
    <SettingsCard title="History" icon="clock.fill">
      {entries.length === 0 ? <Text color="textMuted">Nothing here yet.</Text> : null}
      {entries.slice(0, count).map(({ key, dose, slot }) => (dose
        ? <DoseLine key={key} dose={dose} withDay />
        : <Text key={key} variant="caption" color="danger">{`Missed ${shortDay(slot!.day)}, ${slot!.time}`}</Text>))}
      {entries.length > count ? <Button label="Show more" variant="quiet" onPress={() => setCount(count + PAGE)} /> : null}
      {missed.length ? <Text variant="caption">{VET_ADVICE}</Text> : null}
    </SettingsCard>
  );
}

function NameAndNote({ medicine }: { medicine: Medicine }) {
  const save = useChangeMedicine();
  const [{ name, note }, setFields] = useState(medicine);
  const [errors, setErrors] = useState<MedicineErrors>({});
  const edit = (change: Partial<Medicine>) => {
    save.reset();
    setFields((now) => ({ ...now, ...change }));
  };

  function submit() {
    const wrong = checkMedicine({ name, note });
    setErrors(wrong);
    if (Object.keys(wrong).length === 0) save.mutate({ ...medicine, name, note });
  }

  return (
    <SettingsCard title="Details" icon="pencil">
      <Field label="Name" autoCapitalize="sentences" value={name} onChangeText={(text) => edit({ name: text })} error={errors.name} />
      <Field label="Notes" autoCapitalize="sentences" multiline value={note} onChangeText={(text) => edit({ note: text })} error={errors.note ?? save.error?.message} />
      <Button variant="soft" label={save.isSuccess ? 'Saved' : 'Save'} loading={save.isPending} onPress={submit} />
    </SettingsCard>
  );
}

const styles = StyleSheet.create({
  screen: { gap: spacing.md },
  schedule: { gap: spacing.sm },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
