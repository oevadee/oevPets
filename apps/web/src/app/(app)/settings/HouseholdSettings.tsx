'use client';

import { formatCode, isOwner, LAST_OWNER, type Household, type Person } from '@oevpets/core';
import { useData, useHouseholds, useInvite, useRemovePerson } from '@oevpets/data';
import { Button, Card, Chip, ConfirmDialog, Loading } from 'oev-design-system/web';
import { useState } from 'react';

import { JoinForm } from '@/ui/JoinForm';
import { PersonAvatar } from '@/ui/PersonAvatar';
import { Problem } from '@/ui/Problem';

export function HouseholdSettings() {
  const { data, error, isLoadingError, refetch } = useHouseholds();
  if (isLoadingError) return <Problem error={error} onRetry={refetch} />;
  if (!data) return <Loading />;
  return (
    <>
      {data.map((household) => <HouseholdCard key={household.id} household={household} />)}
      <Card title={data.length ? 'Join another household' : 'Join a household'}>
        <JoinForm />
      </Card>
    </>
  );
}

function HouseholdCard({ household }: { household: Household }) {
  const { profile } = useData();
  const invite = useInvite();
  const remove = useRemovePerson();
  const [leaving, setLeaving] = useState<Person | null>(null);
  const owner = isOwner(household, profile.userId);
  const people = household.people.map((person) => (person.userId === profile.userId ? { ...person, ...profile } : person)); // The own name can be newer.
  const isMe = leaving?.userId === profile.userId;
  const close = () => {
    setLeaving(null);
    remove.reset();
  };
  return (
    <Card title={household.name}>
      <ul className="people">
        {people.map((person) => (
          <li key={person.userId} className="row">
            <PersonAvatar of={person} />
            <span className="grow">
              {person.displayName}
              <span className="oev-note">@{person.username}</span>
            </span>
            {person.role === 'owner' ? <Chip label="Owner" /> : null}
            {person.userId === profile.userId ? (
              <Button small variant="danger" label="Leave" onPress={() => setLeaving(person)} />
            ) : owner ? (
              <Button small variant="danger" label="Remove" aria-label={`Remove ${person.displayName}`} onPress={() => setLeaving(person)} />
            ) : null}
          </li>
        ))}
      </ul>
      {owner ? (
        <div className="stack">
          {invite.data ? (
            <p role="status" className="oev-muted">
              Code: <strong className="code">{formatCode(invite.data.code)}</strong>. It lets one person in, until{' '}
              {new Date(invite.data.expiresAt).toLocaleDateString(undefined, { day: 'numeric', month: 'long' })}.
            </p>
          ) : null}
          {invite.error ? <p role="alert" className="oev-error">{invite.error.message}</p> : null}
          <Button
            variant="secondary"
            label={invite.data ? 'Make another code' : 'Invite somebody'}
            loading={invite.isPending}
            onPress={() => invite.mutate(household.id)}
          />
        </div>
      ) : null}
      <ConfirmDialog
        open={leaving !== null}
        title={isMe ? `Leave ${household.name}?` : `Remove ${leaving?.displayName ?? ''}?`}
        message={
          remove.data === 'last-owner'
            ? LAST_OWNER
            : remove.error?.message ??
              (isMe ? 'You will no longer see its pets. A new code lets you back in.' : 'They will no longer see the pets of this household.')
        }
        confirmLabel={isMe ? 'Leave' : 'Remove'}
        destructive
        loading={remove.isPending}
        onConfirm={() =>
          remove.mutate(
            { householdId: household.id, userId: leaving!.userId },
            { onSuccess: (result) => result === 'ok' && close() },
          )
        }
        onCancel={close}
      />
    </Card>
  );
}
