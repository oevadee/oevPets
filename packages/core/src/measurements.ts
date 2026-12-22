export type MeasurementKind = 'weight' | 'neck' | 'chest' | 'back';

/** `step` is how many of the stored unit are in one shown unit: grams in a kg, millimetres in a cm. */
const kinds: Record<MeasurementKind, { name: string; unit: string; step: number; max: number }> = {
  weight: { name: 'Weight', unit: 'kg', step: 1000, max: 200 },
  neck: { name: 'Neck', unit: 'cm', step: 10, max: 150 },
  chest: { name: 'Chest', unit: 'cm', step: 10, max: 250 },
  back: { name: 'Back', unit: 'cm', step: 10, max: 200 },
};

export const measurementName = (kind: MeasurementKind): string => kinds[kind].name;
export const measurementUnit = (kind: MeasurementKind): string => kinds[kind].unit;

/** 12500 as `12.5 kg`. */
export function formatMeasurement(kind: MeasurementKind, value: number): string {
  const { unit, step } = kinds[kind];
  return `${Number((value / step).toFixed(3))} ${unit}`;
}

/** What was typed, in grams or millimetres. Null when it is no sensible number. Takes a comma too. */
export function parseMeasurement(kind: MeasurementKind, text: string): number | null {
  const typed = text.trim().replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(typed)) return null;
  const { step, max } = kinds[kind];
  const value = Math.round(Number(typed) * step);
  return value > 0 && value <= max * step ? value : null;
}
