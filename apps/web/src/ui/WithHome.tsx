'use client';

import { useHouseholds, usePets, type Home } from '@oevpets/data';
import { Loading } from 'oev-design-system/web';
import type { ReactNode } from 'react';

import { HouseholdStart } from './HouseholdStart';
import { Problem } from './Problem';

/** Loads the households and pets. Somebody without a household starts one here first. */
export function WithHome({ children }: { children: (home: Home) => ReactNode }) {
  const households = useHouseholds();
  const pets = usePets();
  const failed = households.isLoadingError ? households : pets.isLoadingError ? pets : null;
  if (failed) return <Problem error={failed.error!} onRetry={failed.refetch} />;
  if (!households.data || !pets.data) return <Loading />;
  const [first, ...others] = households.data;
  return first ? children({ households: [first, ...others], pets: pets.data }) : <HouseholdStart />;
}
