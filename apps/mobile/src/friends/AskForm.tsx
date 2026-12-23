import { requestMessages } from '@oevpets/core';
import { useData, useRequestFriend } from '@oevpets/data';
import { Button, SettingsCard, Text } from 'oev-design-system/native';
import { useState } from 'react';

import { Field } from '@/ui/Field';

export function AskForm() {
  const { profile } = useData();
  const ask = useRequestFriend();
  const [username, setUsername] = useState('');
  const asked = ask.data === 'sent' || ask.data === 'friend';

  function submit() {
    if (username.trim()) ask.mutate(username, { onSuccess: (result) => (result === 'sent' || result === 'friend') && setUsername('') });
  }

  return (
    <SettingsCard title="Add a friend" icon="plus">
      <Field
        label="Their username"
        autoCapitalize="none"
        autoComplete="off"
        value={username}
        onChangeText={(text) => {
          setUsername(text);
          ask.reset();
        }}
        note={`Yours is ${profile.username}.`}
        error={ask.data && !asked ? requestMessages[ask.data] : ask.error?.message}
      />
      {asked ? <Text color="accent">{requestMessages[ask.data!]}</Text> : null}
      <Button variant="soft" label="Send request" loading={ask.isPending} onPress={submit} />
    </SettingsCard>
  );
}
