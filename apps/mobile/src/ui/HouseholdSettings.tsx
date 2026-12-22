import { formatCode, isOwner, LAST_OWNER, type Household, type Person } from '@oevpets/core';
import { useData, useHouseholds, useInvite, useRemovePerson } from '@oevpets/data';
import { Button, SettingsCard, spacing, Text } from 'oev-design-system/native';
import { Alert, Share, StyleSheet, View } from 'react-native';

import { Avatar } from './Avatar';
import { ErrorText } from './ErrorText';
import { JoinForm } from './JoinForm';
import { Loading } from './Loading';
import { Problem } from './Problem';

export function HouseholdSettings() {
  const { data, error, isLoadingError, refetch } = useHouseholds();
  if (isLoadingError) return <Problem error={error} onRetry={refetch} />;
  if (!data) return <Loading />;
  return (
    <>
      {data.map((household) => <HouseholdCard key={household.id} household={household} />)}
      <SettingsCard title={data.length ? 'Join another household' : 'Join a household'} icon="person.badge.plus">
        <JoinForm />
      </SettingsCard>
    </>
  );
}

function HouseholdCard({ household }: { household: Household }) {
  const { profile } = useData();
  const remove = useRemovePerson();
  const owner = isOwner(household, profile.userId);

  function ask(person: Person) {
    const isMe = person.userId === profile.userId;
    Alert.alert(
      isMe ? `Leave ${household.name}?` : `Remove ${person.displayName}?`,
      isMe ? 'You will no longer see its pets. A new code lets you back in.' : 'They will no longer see the pets of this household.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: isMe ? 'Leave' : 'Remove',
          style: 'destructive',
          onPress: () => remove.mutate({ householdId: household.id, userId: person.userId }),
        },
      ],
    );
  }

  return (
    <SettingsCard title={household.name} icon="house.fill">
      {household.people.map((person) => (
        <View key={person.userId} style={styles.row}>
          <Avatar name={person.displayName} seed={person.userId} />
          <View style={styles.grow}>
            <Text>{person.displayName}</Text>
            <Text variant="caption" color="textMuted">@{person.username}{person.role === 'owner' ? ' · Owner' : ''}</Text>
          </View>
          {person.userId === profile.userId ? (
            <Button variant="danger" label="Leave" accessibilityLabel={`Leave ${household.name}`} disabled={remove.isPending} onPress={() => ask(person)} />
          ) : owner ? (
            <Button variant="danger" label="Remove" accessibilityLabel={`Remove ${person.displayName}`} disabled={remove.isPending} onPress={() => ask(person)} />
          ) : null}
        </View>
      ))}
      <ErrorText>{remove.data === 'last-owner' ? LAST_OWNER : remove.error?.message}</ErrorText>
      {owner ? <Invite household={household} /> : null}
    </SettingsCard>
  );
}

function Invite({ household }: { household: Household }) {
  const invite = useInvite();
  const made = invite.data && {
    code: formatCode(invite.data.code),
    until: new Date(invite.data.expiresAt).toLocaleDateString(undefined, { day: 'numeric', month: 'long' }),
  };
  return (
    <>
      {made ? (
        <>
          <Text variant="heading" selectable style={styles.code}>{made.code}</Text>
          <Text variant="caption" color="textMuted">It lets one person in, until {made.until}.</Text>
          <Button
            variant="soft"
            icon="square.and.arrow.up"
            label="Share code"
            onPress={() =>
              void Share.share({ message: `Join ${household.name} in oevPets with the code ${made.code}. It works until ${made.until}.` }).catch(() => {})
            }
          />
        </>
      ) : null}
      <ErrorText>{invite.error?.message}</ErrorText>
      <Button
        variant={made ? 'quiet' : 'soft'}
        label={made ? 'Make another code' : 'Invite somebody'}
        loading={invite.isPending}
        onPress={() => invite.mutate(household.id)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  grow: { flex: 1 },
  code: { letterSpacing: 2 },
});
