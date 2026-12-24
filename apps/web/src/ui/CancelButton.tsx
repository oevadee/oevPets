'use client';

import { useRouter } from 'next/navigation';
import { Button, ConfirmDialog } from 'oev-design-system/web';
import { useState } from 'react';

/** Leaves a form. Asks first when `form`, what is in it, is not what it was when the form opened. */
export function CancelButton({ form }: { form: unknown }) {
  const router = useRouter();
  const now = JSON.stringify(form);
  const [start] = useState(now);
  const [asking, setAsking] = useState(false);
  return (
    <>
      <Button variant="quiet" label="Cancel" onPress={() => (now === start ? router.back() : setAsking(true))} />
      <ConfirmDialog
        open={asking}
        title="Discard your changes?"
        message="What you entered here is not saved."
        confirmLabel="Discard"
        cancelLabel="Keep editing"
        destructive
        onConfirm={() => router.back()}
        onCancel={() => setAsking(false)}
      />
    </>
  );
}
