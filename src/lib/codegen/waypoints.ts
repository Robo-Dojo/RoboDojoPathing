import type { Path, StartPose } from "../../types";
import type { FieldSpec } from "../../config/defaults";
import { activeField } from "../../model/field";
import { headingToFrame, toFrame } from "../../model/frame";
import { segmentHeadingAt } from "../../utils/headingInterpolation";
import { flattenToAtomicSegments } from "../../utils/pathTraversal";
import { round } from "./numbers";

/** How close the RoboDojo follower must get before a waypoint counts as reached. */
export const WAYPOINT_ADMISSIBLE_ERROR = { x: 1.5, y: 1.5, headingDeg: 4.5 };

interface Waypoint {
  x: number;
  y: number;
  headingDeg: number;
}

/**
 * The path as the RoboDojo follower's `Waypoint[] Trajectory`: the start pose,
 * then every segment's end pose, with the heading the robot actually has
 * there. Poses are in centimeters in Pedro's frame: from the bottom-left
 * corner, X right, Y up the field, 0° facing right. Every
 * waypoint but the last is a stop point with speed 0; the last has speed 1
 * and is not a stop point.
 */
export function generateWaypointTrajectoryCode(
  startPoint: StartPose,
  lines: Path[],
  field: FieldSpec = activeField(),
): string {
  const segments = flattenToAtomicSegments(startPoint, lines);
  const waypoints: Waypoint[] = [
    {
      ...toFrame(startPoint, field),
      headingDeg: headingToFrame(
        segments.length > 0
          ? segmentHeadingAt(segments, 0, 0)
          : startPoint.headingDeg,
      ),
    },
    ...segments.map((segment) => ({
      ...toFrame(segment.line.endPoint, field),
      headingDeg: headingToFrame(segmentHeadingAt(segments, segment.index, 1)),
    })),
  ];

  const {
    x: errorX,
    y: errorY,
    headingDeg: errorHeading,
  } = WAYPOINT_ADMISSIBLE_ERROR;
  const entries = waypoints.map((point, index) => {
    const isLast = index === waypoints.length - 1;
    const speed = isLast ? 1 : 0;
    const isStopPoint = !isLast;
    const pose = `new Pose2D(${point.x.toFixed(4)}, ${point.y.toFixed(4)}, Math.toRadians(${round(point.headingDeg)}))`;
    return `    new Waypoint(${pose}, ${speed}, new AdmissibleError(${errorX}, ${errorY}, Math.toRadians(${errorHeading})), ${isStopPoint})`;
  });

  return `public Waypoint[] Trajectory = {\n${entries.join(",\n")}\n};`;
}
