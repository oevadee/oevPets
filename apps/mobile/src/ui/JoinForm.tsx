import { joinMessages } from '@oevpets/core';
import { useJoinHousehold } from '@oevpets/data';
import { Button, spacing } from 'oev-design-system/native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Field } from './Field';

export function JoinForm() {
  const join = useJoinHousehold();
  const [code, setCode] = useState('');
  const refused = join.data && join.data !== 'ok' ? joinMessages[join.data] : null;

  function submit() {
    if (code.trim()) join.mutate(code, { onSuccess: (result) => result === 'ok' && setCode('') });
  }

  return (
    <View style={styles.form}>
      <Field
        label="Code"
        placeholder="ABCD-2345"
        autoCapitalize="characters"
        autoComplete="off"
        value={code}
        onChangeText={(text) => {
          setCode(text);
          join.reset();
        }}
        note="Ask an owner of the household for a code. They find it in Settings."
        error={refused ?? join.error?.message}
      />
      <Button variant="soft" label="Join household" loading={join.isPending} onPress={submit} />
    </View>
  );
}

const styles = StyleSheet.create({ form: { gap: spacing.md } });
