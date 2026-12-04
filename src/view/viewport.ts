import type { FieldSpec } from "../config/defaults";

/** Converts field inches to screen pixels along one axis, and back. */
export interface Axis {
  (inches: number): number;
  invert(pixels: number): number;
}

/** The field drawn `width` × `height` pixels with +y pointing up. */
export interface Viewport {
  width: number;
  height: number;
  x: Axis;
  y: Axis;
}

/** A viewport `width` pixels wide; its height follows the field's shape. */
export function createViewport(width: number, field: FieldSpec): Viewport {
  const scale = width / field.width;
  const height = field.height * scale;
  const x: Axis = Object.assign((inches: number) => inches * scale, {
    invert: (pixels: number) => pixels / scale,
  });
  const y: Axis = Object.assign((inches: number) => height - inches * scale, {
    invert: (pixels: number) => (height - pixels) / scale,
  });
  return { width, height, x, y };
}
