'use client';

import type { Dose, Household } from '@oevpets/core';
import { useState } from 'react';

import { useData, useRecordDose, useWriteLog, type Recorded } from './index';

/** What the form for one dose does, for both apps. Each draws its own boxes and says what came back. */
export function useDoseForm({ start, isNew, households, onSaved, onNotLogged }: {
  start: Dose;
  isNew: boolean;
  households: Household[];
  onSaved: () => void;
  onNotLogged: (why: Exclude<Recorded, 'logged'>, dose: Dose) => void;
}) {
  const { profile } = useData();
  const record = useRecordDose();
  const write = useWriteLog();
  const [dose, setDose] = useState(start);
  const [error, setError] = useState<string | null>(null);

  return {
    dose,
    /** What is wrong with the time. */
    error,
    edit: (change: Partial<Dose>) => setDose((now) => ({ ...now, ...change })),
    people: households.find(({ id }) => id === dose.householdId)?.people ?? [{ ...profile, role: 'member' as const }],
    submit() {
      const at = Date.parse(dose.at);
      const wrong = Number.isNaN(at) ? 'Enter when it was.' : at > Date.now() ? 'This cannot be in the future.' : null;
      setError(wrong);
      if (wrong) return;
      if (!isNew) return write.mutate({ type: 'change', dose }, { onSuccess: onSaved });
      record.mutate(dose, { onSuccess: (result) => (result === 'logged' ? onSaved() : onNotLogged(result, dose)) });
    },
    saving: record.isPending || write.isPending,
    problem: record.error?.message ?? write.error?.message,
  };
}
