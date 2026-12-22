import { today } from '@oevpets/core';

/** ISO text as a `datetime-local` box wants it, in the time of this computer. */
export function toLocal(iso: string): string {
  const date = new Date(iso);
  const two = (value: number) => String(value).padStart(2, '0');
  return `${today(date)}T${two(date.getHours())}:${two(date.getMinutes())}`;
}

/** What was chosen in such a box as ISO text. Empty when it is no moment. */
export function fromLocal(local: string): string {
  const date = new Date(local);
  return Number.isNaN(date.getTime()) ? '' : date.toISOString();
}

export const timeOf = (iso: string): string => new Date(iso).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });

/** Such as `4 Jan`. */
export const shortDay = (day: string): string =>
  new Date(`${day}T12:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

/** Such as `Tue, 22 Dec, 18:05`. */
export const momentOf = (iso: string): string =>
  new Date(iso).toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
