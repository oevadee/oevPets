'use client';

import { useData, useHouseholds, usePets, type Home } from '@oevpets/data';
import { Loading, Page } from 'oev-design-system/web';
import type { ReactNode } from 'react';

import { HouseholdStart } from './HouseholdStart';
import { Problem } from './Problem';

export type WithHomeProps = {
  /** Makes it a whole page with this title, there from the start. `HouseholdStart` greets in its place. */
  title?: string;
  /** Beside the title. */
  actions?: (home: Home) => ReactNode;
  children: (home: Home) => ReactNode;
};

/** Loads the households and pets. Somebody without a household starts one here first. */
export function WithHome({ title, actions, children }: WithHomeProps) {
  const { profile } = useData();
  const households = useHouseholds();
  const pets = usePets();
  const failed = households.isLoadingError ? households : pets.isLoadingError ? pets : null;
  const page = (content: ReactNode, { heading = title, beside }: { heading?: string; beside?: ReactNode } = {}) =>
    (heading && title ? <Page title={heading} actions={beside}>{content}</Page> : content);
  if (failed) return page(<Problem error={failed.error!} onRetry={failed.refetch} />);
  if (!households.data || !pets.data) return page(<Loading />);
  const [first, ...others] = households.data;
  if (!first) return page(<HouseholdStart />, { heading: `Hi ${profile.displayName}` });
  const home: Home = { households: [first, ...others], pets: pets.data };
  return page(children(home), { beside: actions?.(home) });
}
