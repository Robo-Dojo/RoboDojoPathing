import type { ProjectDoc } from "../io/project";
import type { BasePoint, Heading, StartPose } from "../types";
import type { FieldSpec } from "../config/defaults";
import { robotBodyCenter } from "../utils/geometry";
import { segmentHeadingAt } from "../utils/headingInterpolation";
import { normalizeAngleDegrees } from "../utils/math";
import { flattenToAtomicSegments, updatePath } from "../utils/pathTraversal";
import type { Command } from "./commands";
import { headingFromFrame } from "./frame";

/**
 * The heading the robot actually starts with. The first path's heading rule
 * decides it (the simulation starts the robot on the path's own start
 * heading), so the start pose's stored heading only matters with no paths.
 */
export function startHeadingOf(doc: ProjectDoc): number {
  const segments = flattenToAtomicSegments(doc.startPoint, doc.lines);
  if (segments.length === 0) return doc.startPoint.headingDeg;
  return normalizeAngleDegrees(segmentHeadingAt(segments, 0, 0));
}

/** The path or group whose heading rule sets the start heading. */
function startHeadingOwner(
  doc: ProjectDoc,
): { id: string; heading: Heading } | null {
  const segments = flattenToAtomicSegments(doc.startPoint, doc.lines);
  const first = segments[0];
  if (!first) return null;
  const group = first.ancestors.find((ancestor) => ancestor.heading);
  if (group?.heading) return { id: group.id, heading: group.heading };
  return { id: first.line.id, heading: first.line.heading };
}

/**
 * Why the start heading can't be typed in, or null when it can. A linear
 * first path takes it as its start angle and a constant one as its angle;
 * with any other rule the path's direction decides it.
 */
export function startHeadingLockedReason(doc: ProjectDoc): string | null {
  const owner = startHeadingOwner(doc);
  if (!owner) return null;
  switch (owner.heading.type) {
    case "linear":
    case "constant":
      return null;
    case "tangential":
      return "The first path is tangential, so it faces along the path. Switch it to linear or constant to set the start heading.";
    case "piecewise":
      return "The first path uses a piecewise heading; set the start heading in its first piece.";
  }
}

/**
 * Face the robot `degrees` at the start: the start pose and the first path's
 * heading rule both take it, so the robot sits, drives and exports with it.
 */
export const setStartHeading =
  (degrees: number): Command =>
  (doc) => {
    const owner = startHeadingOwner(doc);
    const startPoint = { ...doc.startPoint, headingDeg: degrees };
    if (!owner) return { ...doc, startPoint };

    let heading: Heading | null = null;
    if (owner.heading.type === "linear") {
      heading = { ...owner.heading, startDeg: degrees };
    } else if (owner.heading.type === "constant") {
      heading = { ...owner.heading, degrees };
    }
    if (!heading) return { ...doc, startPoint };
    const next = heading;
    return {
      ...doc,
      startPoint,
      lines: updatePath(doc.lines, owner.id, (path) => ({
        ...path,
        heading: next,
      })),
    };
  };

/** Columns run left to right and rows top (far wall) to bottom. */
export type PlacementCell = 0 | 1 | 2;

/**
 * Where the drivetrain must sit for the robot's body to touch the walls the
 * cell names: a corner, the middle of a wall, or the field's center. It
 * accounts for the robot's size, its heading and the drivetrain offset.
 */
export function placementPoint(
  column: PlacementCell,
  row: PlacementCell,
  headingDeg: number,
  robot: ProjectDoc["robot"],
  field: FieldSpec,
): BasePoint {
  const radians = (headingDeg * Math.PI) / 180;
  const cos = Math.abs(Math.cos(radians));
  const sin = Math.abs(Math.sin(radians));
  // Half the size of the rotated body's bounding box.
  const halfX = (robot.rLength * cos + robot.rWidth * sin) / 2;
  const halfY = (robot.rLength * sin + robot.rWidth * cos) / 2;

  // The body's center relative to the drivetrain point.
  const body = robotBodyCenter({ x: 0, y: 0, heading: headingDeg }, robot);

  const bodyX = [halfX, field.width / 2, field.width - halfX][column];
  const bodyY = [field.height - halfY, field.height / 2, halfY][row];
  return { x: bodyX - body.x, y: bodyY - body.y };
}

/** Move the start so the robot sits in `column`, `row` of the field. */
export const placeStart =
  (column: PlacementCell, row: PlacementCell, field: FieldSpec): Command =>
  (doc) => {
    const point = placementPoint(
      column,
      row,
      startHeadingOf(doc),
      doc.robot,
      field,
    );
    return { ...doc, startPoint: { ...doc.startPoint, ...point } };
  };

/** RoboDojo's start heading: 90°, facing up the field. */
export const DEFAULT_START_HEADING = 90;

/** Where a new project starts: flush in the bottom-left corner, facing up. */
export function defaultStartPoint(
  robot: ProjectDoc["robot"],
  field: FieldSpec,
): StartPose {
  const headingDeg = headingFromFrame(DEFAULT_START_HEADING);
  return {
    ...placementPoint(0, 2, headingDeg, robot, field),
    headingDeg,
    locked: false,
  };
}

/**
 * Why a path's end heading can't be typed, or null when it can: a linear path
 * takes it as its end angle and a constant one as its angle.
 */
export function endHeadingLockedReason(
  doc: ProjectDoc,
  lineId: string,
): string | null {
  const segment = flattenToAtomicSegments(doc.startPoint, doc.lines).find(
    (entry) => entry.line.id === lineId,
  );
  if (!segment) return "That path no longer exists.";
  if (segment.ancestors.some((ancestor) => ancestor.heading)) {
    return "This path takes its heading from its group; edit the group's heading.";
  }
  switch (segment.line.heading.type) {
    case "linear":
    case "constant":
      return null;
    case "tangential":
      return "This path is tangential, so it faces along the path. Switch it to linear or constant to set the heading.";
    case "piecewise":
      return "This path uses a piecewise heading; set it in its last piece.";
  }
}

/** Face the robot `degrees` at the end of path `lineId` (linear or constant). */
export const setEndHeading =
  (lineId: string, degrees: number): Command =>
  (doc) => {
    if (endHeadingLockedReason(doc, lineId) !== null) return doc;
    return {
      ...doc,
      lines: updatePath(doc.lines, lineId, (path) => {
        if (path.kind !== "atomic") return path;
        const heading = path.heading;
        if (heading.type === "linear") {
          return { ...path, heading: { ...heading, endDeg: degrees } };
        }
        if (heading.type === "constant") {
          return { ...path, heading: { ...heading, degrees } };
        }
        return path;
      }),
    };
  };
