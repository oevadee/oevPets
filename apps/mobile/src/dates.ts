export const timeOf = (iso: string): string => new Date(iso).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });

/** `08:00` of a moment picked on this phone, and back. */
export const clockOf = (date: Date): string =>
  [date.getHours(), date.getMinutes()].map((value) => String(value).padStart(2, '0')).join(':');
export const fromClock = (clock: string): Date => new Date(2000, 0, 1, ...(clock.split(':').map(Number) as [number, number]));

/** Such as `4 Jan`. */
export const shortDay = (day: string): string =>
  new Date(`${day}T12:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

/** Such as `Tue, 22 Dec, 18:05`. */
export const momentOf = (iso: string): string =>
  new Date(iso).toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
