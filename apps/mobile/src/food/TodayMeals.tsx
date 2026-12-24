import { dayIn, feedAsPlanned, formatGrams, mealsOf, type Feeding, type Pet } from '@oevpets/core';
import { loggedId, useData, useFeedings, useFoods, useHouseholds, usePlans, useUnsent, useWriteLog, useZoneOf } from '@oevpets/data';
import { useRouter } from 'expo-router';
import { Button, minTouch, spacing, Text, useTheme } from 'oev-design-system/native';
import { Pressable, StyleSheet, View } from 'react-native';

import { timeOf } from '@/dates';
import { DoneLine } from '@/ui/DoneLine';

/** The meals of a pet today, each fed with one tap, and what it had besides. */
export function TodayMeals({ pet, today }: { pet: Pet; today: string }) {
  const { colors } = useTheme();
  const zoneOf = useZoneOf();
  const { profile, newId } = useData();
  const { data: foods = [] } = useFoods();
  const { data: plans = [] } = usePlans();
  const { data: feedings = [] } = useFeedings();
  const write = useWriteLog();
  const { meals, extras } = mealsOf(pet.id, plans, feedings, today, ({ fedAt }) => dayIn(zoneOf(pet.householdId), fedAt));
  const foodName = (id: string) => foods.find((food) => food.id === id)?.name ?? 'Removed food';
  if (meals.length + extras.length === 0) return null;
  return (
    <View style={[styles.meals, { borderColor: colors.line }]}>
      {meals.map(({ plan, fed }) => (
        <View key={plan.id} style={styles.meal}>
          <View style={styles.words}>
            <Text>{plan.at} · {foodName(plan.foodId)}</Text>
            {fed.map((feeding) => <FedLine key={feeding.id} feeding={feeding} what="Fed" pet={pet} />)}
          </View>
          {fed.length === 0 ? (
            <Button
              variant="soft"
              label={`Feed ${formatGrams(plan.grams)}`}
              accessibilityLabel={`Feed ${pet.name} ${formatGrams(plan.grams)} of ${foodName(plan.foodId)}, ${plan.at}`}
              disabled={write.isPending}
              onPress={() => write.mutate({
                type: 'add',
                feeding: feedAsPlanned(plan, { id: newId(), fedAt: new Date().toISOString(), fedBy: profile.userId }, today),
              })}
            />
          ) : null}
        </View>
      ))}
      {extras.map((feeding) => <FedLine key={feeding.id} feeding={feeding} what={foodName(feeding.foodId)} pet={pet} />)}
    </View>
  );
}

function FedLine({ feeding, what, pet }: { feeding: Feeding; what: string; pet: Pet }) {
  const router = useRouter();
  const { data: households = [] } = useHouseholds();
  const waiting = useUnsent().some(({ write }) => loggedId(write) === feeding.id);
  const people = households.find(({ id }) => id === pet.householdId)?.people ?? [];
  const by = people.length > 1 && people.find(({ userId }) => userId === feeding.fedBy)?.displayName;
  const line = `${what} ${formatGrams(feeding.grams)} at ${timeOf(feeding.fedAt)}${by ? ` by ${by}` : ''}`;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={waiting ? `${line}, not sent yet` : line}
      accessibilityHint="Changes it"
      onPress={() => router.push(`/feedings/${feeding.id}`)}
      style={({ pressed }) => [styles.fed, { opacity: pressed ? 0.7 : 1 }]}
    >
      <DoneLine>{waiting ? `${line} · not sent yet` : line}</DoneLine>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  meals: { gap: spacing.sm, paddingTop: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth },
  // With large text the button goes below.
  meal: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm, minHeight: minTouch },
  words: { flexGrow: 1, flexShrink: 1, flexBasis: 160 },
  fed: { minHeight: minTouch, justifyContent: 'center' },
});
