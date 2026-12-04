/**
 * RoboDojo shows and exports every length in centimeters.
 *
 * Internally the visualizer still works in inches, as upstream Pedro Pathing
 * does: the simulation, collision checks, optimizer and saved `.pp` files all
 * keep their inch values, so upstream fixes keep applying cleanly. Lengths are
 * converted only where a person reads or types them, and where code is
 * exported.
 */
export const CM_PER_INCH = 2.54;

/** The unit label shown next to lengths. */
export const LENGTH_UNIT = "cm";
export const SPEED_UNIT = "cm/s";
export const ACCEL_UNIT = "cm/s²";

/** Inches (internal) to centimeters (shown). */
export function toCm(inches: number): number {
  return inches * CM_PER_INCH;
}

/** Centimeters (typed) to inches (internal). */
export function fromCm(cm: number): number {
  return cm / CM_PER_INCH;
}

/**
 * An internal inch value as centimeters, rounded for display. Rounding hides
 * the float noise of the round trip, so 30 cm typed in shows as 30, not
 * 29.999999999999996.
 */
export function cm(inches: number, digits = 2): number {
  const value = Number(toCm(inches).toFixed(digits));
  return Object.is(value, -0) ? 0 : value;
}

/** A centimeter value as text with the unit, e.g. "142.2 cm". */
export function formatCm(inches: number, digits = 1): string {
  return `${cm(inches, digits).toFixed(digits)} ${LENGTH_UNIT}`;
}

/** Parse typed centimeters into inches; null for anything that isn't a number. */
export function inchesFromCmInput(text: string): number | null {
  const value = parseFloat(text);
  return Number.isNaN(value) ? null : fromCm(value);
}

/**
 * Project files from before format 2.0.0 were saved by RoboDojo's previous
 * visualizer, which stored centimeters, so they are converted when opened.
 */
export const LEGACY_PROJECT_UNITS = "cm" as const;

export type AngleUnit = "deg" | "rad";

export function degreesToUnit(degrees: number, unit: AngleUnit): number {
  return unit === "rad"
    ? Number(((degrees * Math.PI) / 180).toFixed(4))
    : Number(degrees.toFixed(2));
}

export function degreesFromUnit(value: number, unit: AngleUnit): number {
  return unit === "rad" ? (value * 180) / Math.PI : value;
}
