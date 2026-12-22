import { describeTaken, OFFLINE_DOSE, type Dose } from '@oevpets/core';
import { useHouseholds, useRecordDose, useWriteLog, type Recorded } from '@oevpets/data';
import { Alert } from 'react-native';

import { timeOf } from '@/dates';

/** What to do when a dose was not logged: says who already gave it, or asks before it waits on this phone. */
export function useNotLogged(onDone?: () => void) {
  const { data: households = [] } = useHouseholds();
  const write = useWriteLog(onDone);
  return (why: Exclude<Recorded, 'logged'>, dose: Dose) => {
    const people = households.find(({ id }) => id === dose.householdId)?.people ?? [];
    if (why !== 'offline') {
      const name = people.find(({ userId }) => userId === why.taken.givenBy)?.displayName;
      return Alert.alert(describeTaken(why.taken, name, timeOf(why.taken.at)), 'Nothing more was logged.', [{ text: 'OK', onPress: onDone }]);
    }
    const keep = () => write.mutate({ type: 'add', dose });
    if (people.length === 1) return keep(); // There is nobody else.
    Alert.alert('No connection', `${OFFLINE_DOSE} Log it anyway?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Log it', onPress: keep },
    ]);
  };
}

/** One tap: given right now, as planned. */
export function useGive() {
  const record = useRecordDose();
  const notLogged = useNotLogged();
  return {
    give: (dose: Dose) => record.mutate(dose, { onSuccess: (result) => void (result !== 'logged' && notLogged(result, dose)) }),
    giving: record.isPending,
    problem: record.error?.message,
  };
}
