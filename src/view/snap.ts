import type { BasePoint } from "../types";
import { fromCm, toCm } from "../config/units";
import { fromFrame, toFrame } from "../model/frame";
import { clampFieldPoint } from "../utils/math";

export interface GridSnapOptions {
  snapToGrid: boolean;
  showGrid: boolean;
  /** Grid spacing in centimeters. */
  gridSize: number;
}

/** Round a length to the nearest multiple of the grid spacing. */
export function snapInches(inches: number, gridSizeCm: number): number {
  return fromCm(Math.round(toCm(inches) / gridSizeCm) * gridSizeCm);
}

/**
 * Clamp into the field, snapping to the nearest grid intersection when
 * snapping is on. The grid is metric and starts at the origin (the
 * bottom-left corner), so snapped points read as round X and Y centimeters.
 */
export function snapPoint(
  point: BasePoint,
  { snapToGrid, showGrid, gridSize }: GridSnapOptions,
): BasePoint {
  if (!(snapToGrid && showGrid && gridSize > 0)) {
    return clampFieldPoint({ x: point.x, y: point.y });
  }
  const frame = toFrame(point);
  const snap = (value: number) => Math.round(value / gridSize) * gridSize;
  return clampFieldPoint(fromFrame({ x: snap(frame.x), y: snap(frame.y) }));
}
