'use client';

import {
  checkMedicine, dayIn, earliestChange, momentIn, nextDose, readSchedule,
  type Medicine, type MedicineErrors, type Pet, type Schedule, type ScheduleErrors, type ScheduleFields,
} from '@oevpets/core';
import { useState } from 'react';

import { useAddMedicine, useData, useDoses, useSaveSchedule, useZoneOf } from './index';

function useScheduleFields(begin: () => ScheduleFields, earliest: string) {
  const [fields, setFields] = useState(begin);
  const [errors, setErrors] = useState<ScheduleErrors>({});
  const edit = (change: Partial<ScheduleFields>) => setFields((now) => ({ ...now, ...change }));
  return {
    fields,
    errors,
    /** The first day that it can begin. */
    earliest,
    edit,
    setTime: (index: number, time: string) => edit({ times: fields.times.map((old, i) => (i === index ? time : old)) }),
    addTime: () => edit({ times: [...fields.times, '20:00'] }),
    removeTime: (index: number) => edit({ times: fields.times.filter((_, i) => i !== index) }),
    read() {
      const read = readSchedule(fields, earliest);
      setErrors('errors' in read ? read.errors : {});
      return 'schedule' in read ? read.schedule : null;
    },
  };
}

export type ScheduleForm = Omit<ReturnType<typeof useScheduleFields>, 'read'>;

const useToday = (householdId: string) => dayIn(useZoneOf()(householdId), new Date());

const empty = (id: string, householdId: string, medicineId: string, startsOn: string): ScheduleFields => ({
  id, householdId, medicineId, dose: '', repeat: 'days', every: '1', times: ['08:00'], startsOn, endsOn: null,
});

/** A new medicine with its first schedule, for both apps. Each draws its own boxes. */
export function useMedicineForm({ pet, onSaved }: { pet: Pet; onSaved: (medicine: Medicine) => void }) {
  const { newId } = useData();
  const add = useAddMedicine();
  const today = useToday(pet.householdId);
  const [medicine, setMedicine] = useState<Medicine>(() => ({
    id: newId(), householdId: pet.householdId, petId: pet.id, name: '', note: '', archived: false,
  }));
  const [errors, setErrors] = useState<MedicineErrors>({});
  const { read, ...schedule } = useScheduleFields(() => empty(newId(), pet.householdId, medicine.id, today), today);

  return {
    medicine,
    errors,
    edit: (change: Partial<Medicine>) => setMedicine((now) => ({ ...now, ...change })),
    schedule,
    submit() {
      const wrong = checkMedicine(medicine);
      setErrors(wrong);
      const first = read();
      if (first && Object.keys(wrong).length === 0) {
        add.mutate({ medicine, schedule: first }, { onSuccess: () => onSaved(medicine) });
      }
    },
    saving: add.isPending,
    problem: add.error?.message,
  };
}

/** One more schedule of a medicine, or a new one in place of `old`. */
export function useScheduleForm({ medicine, old, onSaved }: { medicine: Medicine; old: Schedule | null; onSaved: () => void }) {
  const { newId } = useData();
  const save = useSaveSchedule(old);
  const { data: doses = [] } = useDoses();
  const zone = useZoneOf()(medicine.householdId);
  const today = dayIn(zone, new Date());
  const earliest = old ? earliestChange(old, doses, today) : today;
  const { read, ...schedule } = useScheduleFields(() => {
    // On the day of the next planned dose, so that a monthly one keeps its day.
    const next = old && nextDose(old, new Date(momentIn(zone, earliest, '00:00').getTime() - 1), zone);
    const fields = empty(newId(), medicine.householdId, medicine.id, next?.slot.day ?? earliest);
    return old ? { ...fields, dose: old.dose, repeat: old.repeat, every: String(old.every), times: old.times, endsOn: old.endsOn } : fields;
  }, earliest);

  return {
    schedule,
    submit() {
      const next = read();
      if (next) save.mutate(next, { onSuccess: onSaved });
    },
    saving: save.isPending,
    problem: save.error?.message,
  };
}
