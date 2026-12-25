'use client';

import { useRouter } from 'next/navigation';
import { CancelButton as Cancel } from 'oev-design-system/web';
import { useState } from 'react';

/** Leaves a form. Asks first when `form`, what is in it, is not what it was when the form opened. */
export function CancelButton({ form }: { form: unknown }) {
  const router = useRouter();
  const now = JSON.stringify(form);
  const [start] = useState(now);
  return <Cancel isChanged={now !== start} onCancel={() => router.back()} />;
}
