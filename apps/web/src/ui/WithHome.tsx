'use client';

import { useHouseholds, usePets, type Home } from '@oevpets/data';
import { Loading } from 'oev-design-system/web';
import type { ReactNode } from 'react';

import { HouseholdStart } from './HouseholdStart';
import { PageHead } from './PageHead';
import { Problem } from './Problem';

export type WithHomeProps = {
  /** Of a list page. There from the start, except above `HouseholdStart`, which has its own. */
  title?: string;
  /** Beside the title. */
  actions?: (home: Home) => ReactNode;
  children: (home: Home) => ReactNode;
};

/** Loads the households and pets. Somebody without a household starts one here first. */
export function WithHome({ title, actions, children }: WithHomeProps) {
  const households = useHouseholds();
  const pets = usePets();
  const failed = households.isLoadingError ? households : pets.isLoadingError ? pets : null;
  const head = (beside?: ReactNode) => (title ? <PageHead title={title}>{beside}</PageHead> : null);
  if (failed) return <>{head()}<Problem error={failed.error!} onRetry={failed.refetch} /></>;
  if (!households.data || !pets.data) return <>{head()}<Loading /></>;
  const [first, ...others] = households.data;
  if (!first) return <HouseholdStart />;
  const home: Home = { households: [first, ...others], pets: pets.data };
  return <>{head(actions?.(home))}{children(home)}</>;
}
