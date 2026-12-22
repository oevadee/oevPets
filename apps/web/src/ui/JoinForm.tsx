'use client';

import { joinMessages } from '@oevpets/core';
import { useJoinHousehold } from '@oevpets/data';
import { Button, TextField } from 'oev-design-system/web';
import { useState, type FormEvent } from 'react';

export function JoinForm() {
  const join = useJoinHousehold();
  const [code, setCode] = useState('');
  const refused = join.data && join.data !== 'ok' ? joinMessages[join.data] : null;

  function submit(event: FormEvent) {
    event.preventDefault();
    if (code.trim()) join.mutate(code, { onSuccess: (result) => result === 'ok' && setCode('') });
  }

  return (
    <form className="stack" onSubmit={submit} noValidate>
      <TextField
        label="Code"
        placeholder="ABCD-2345"
        autoComplete="off"
        value={code}
        onChangeText={(text) => {
          setCode(text);
          join.reset();
        }}
        note="Ask an owner of the household for a code. They find it in Settings."
        error={refused ?? join.error?.message}
      />
      <Button type="submit" variant="secondary" label="Join household" loading={join.isPending} />
    </form>
  );
}
