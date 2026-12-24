import type { Profile } from '@oevpets/core';
import type { Person } from 'oev-design-system/tokens';

/** The person as the design system takes them. The id of the user gives them one color in every app. */
export const personOf = ({ userId, displayName, username, pictureUrl }: Profile): Person =>
  ({ id: userId, name: displayName, username, pictureUrl });
