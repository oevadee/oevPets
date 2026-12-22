import { formatGrams, type Food } from '@oevpets/core';

import { shortDay } from '@/dates';

/** Such as `1.9 kg left, until about 4 Jan`. */
export function describeStock({ left }: Food, until: string | null): string {
  if (left === null) return 'No pack entered';
  if (left <= 0) return 'Used up, or a pack is missing here';
  return `${formatGrams(left)} left${until ? `, until about ${shortDay(until)}` : ''}`;
}
