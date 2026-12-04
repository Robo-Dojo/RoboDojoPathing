import type { Heading, Path, PiecewiseHeadingSegment } from "../types";
import type { ProjectDoc } from "./project";

/**
 * RoboDojo's previous visualizer kept every coordinate in centimeters. Files
 * it saved (format 1.x, before the robot block existed) are scaled into this
 * build's inches when they are opened.
 */

/** Robot settings that are lengths, speeds or accelerations. */
const ROBOT_LENGTH_KEYS = [
  "forwardVelocity",
  "strafeVelocity",
  "rLength",
  "rWidth",
  "drivetrainOffsetX",
  "drivetrainOffsetY",
  "safetyMargin",
  "maxAcceleration",
  "maxDeceleration",
] as const;

type Scalable = { x: number; y: number };

const scalePoint = <T extends Scalable>(point: T, factor: number): T => ({
  ...point,
  x: point.x * factor,
  y: point.y * factor,
});

function scalePiecewiseSegment(
  segment: PiecewiseHeadingSegment,
  factor: number,
): PiecewiseHeadingSegment {
  const point = segment.parameters?.point;
  if (!point) return segment;
  return {
    ...segment,
    parameters: { ...segment.parameters, point: scalePoint(point, factor) },
  };
}

function scaleHeading(heading: Heading, factor: number): Heading {
  if (heading.type !== "piecewise") return heading;
  return {
    ...heading,
    piecewiseHeading: {
      ...heading.piecewiseHeading,
      segments: heading.piecewiseHeading.segments.map((segment) =>
        scalePiecewiseSegment(segment, factor),
      ),
    },
  };
}

function scalePath(path: Path, factor: number): Path {
  if (path.kind === "compound") {
    return {
      ...path,
      ...(path.heading && { heading: scaleHeading(path.heading, factor) }),
      segments: path.segments.map((segment) => scalePath(segment, factor)),
    };
  }
  return {
    ...path,
    heading: scaleHeading(path.heading, factor),
    endPoint: scalePoint(path.endPoint, factor),
    controlPoints: path.controlPoints.map((point) => scalePoint(point, factor)),
    ...(path.throughPoints && {
      throughPoints: path.throughPoints.map((point) =>
        scalePoint(point, factor),
      ),
    }),
  };
}

/** Every position in the document multiplied by `factor`; the robot is left as is. */
export function scaleDocPositions(doc: ProjectDoc, factor: number): ProjectDoc {
  return {
    ...doc,
    startPoint: scalePoint(doc.startPoint, factor),
    lines: doc.lines.map((path) => scalePath(path, factor)),
    shapes: doc.shapes.map((shape) => ({
      ...shape,
      vertices: shape.vertices.map((vertex) => scalePoint(vertex, factor)),
    })),
    fieldPoints: doc.fieldPoints.map((point) => scalePoint(point, factor)),
  };
}

/** The robot settings a file recorded, with its lengths multiplied by `factor`. */
export function scaleRobotRecord(robot: unknown, factor: number): unknown {
  if (typeof robot !== "object" || robot === null || Array.isArray(robot)) {
    return robot;
  }
  const scaled: Record<string, unknown> = { ...robot };
  for (const key of ROBOT_LENGTH_KEYS) {
    const value = scaled[key];
    if (typeof value === "number") scaled[key] = value * factor;
  }
  return scaled;
}
