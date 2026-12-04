import type { BasePoint } from "../types";
import type { FieldSpec } from "../config/defaults";
import { cm, fromCm, toCm } from "../config/units";
import { normalizeAngleDegrees } from "../utils/math";
import { activeField } from "./field";

/**
 * RoboDojo's field frame, the one every coordinate and heading is shown,
 * typed and exported in. It is Pedro Pathing's own frame, in centimeters:
 *
 * - the origin is the bottom-left corner of the field;
 * - X runs to the right, Y runs up the field;
 * - headings are degrees counter-clockwise from +X, so 0° faces right,
 *   90° faces up the field and -90° faces down.
 *
 * Internally the visualizer keeps Pedro's frame in inches, so the
 * simulation, the drawing and saved `.pp` files are unchanged. Convert only
 * where a person reads or types a value, and where code is exported.
 */
export const FRAME_DESCRIPTION = "X right, Y up, from the bottom-left corner";

/** Pedro's heading of the RoboDojo frame's 0°: the frames match. */
export const FRAME_HEADING_OFFSET = 0;

export type FrameAxis = "x" | "y";

/** A point in the RoboDojo frame, in centimeters. */
export interface FramePoint {
  x: number;
  y: number;
}

/** An internal point (inches, Pedro frame) in the RoboDojo frame (cm). */
export function toFrame(
  point: BasePoint,
  field: FieldSpec = activeField(),
): FramePoint {
  void field;
  return { x: toCm(point.x), y: toCm(point.y) };
}

/** A RoboDojo-frame point (cm) as an internal point (inches, Pedro frame). */
export function fromFrame(
  point: FramePoint,
  field: FieldSpec = activeField(),
): BasePoint {
  void field;
  return { x: fromCm(point.x), y: fromCm(point.y) };
}

/** One RoboDojo-frame coordinate of an internal point, in cm, rounded for display. */
export function frameCoord(
  point: BasePoint,
  axis: FrameAxis,
  digits = 2,
  field: FieldSpec = activeField(),
): number {
  void field;
  return cm(point[axis], digits);
}

/** The internal change for typing `cmValue` as a RoboDojo-frame coordinate. */
export function patchFromFrame(
  axis: FrameAxis,
  cmValue: number,
  field: FieldSpec = activeField(),
): Partial<BasePoint> {
  void field;
  return { [axis]: fromCm(cmValue) };
}

/** How long the field is along a frame axis, in inches. */
export function frameAxisLength(
  axis: FrameAxis,
  field: FieldSpec = activeField(),
): number {
  return axis === "x" ? field.width : field.height;
}

/** An internal (Pedro) heading in the RoboDojo frame, in (-180, 180]. */
export function headingToFrame(degrees: number): number {
  return normalizeAngleDegrees(degrees - FRAME_HEADING_OFFSET);
}

/** A RoboDojo-frame heading as an internal (Pedro) heading, in (-180, 180]. */
export function headingFromFrame(degrees: number): number {
  return normalizeAngleDegrees(degrees + FRAME_HEADING_OFFSET);
}

/** A whole internal pose (inches, Pedro degrees) in the RoboDojo frame. */
export function poseToFrame(
  pose: { x: number; y: number; headingDeg: number },
  field: FieldSpec = activeField(),
): { x: number; y: number; headingDeg: number } {
  return {
    ...toFrame(pose, field),
    headingDeg: headingToFrame(pose.headingDeg),
  };
}
