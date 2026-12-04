export type ExportMode = "full" | "class" | "coordinates";

/** A pose as written: position and heading in degrees. */
export interface PoseValue {
  x: number;
  y: number;
  headingDeg: number;
}

/**
 * How poses are written: a number scales lengths from internal inches (1
 * writes inches, 2.54 centimeters); a function rewrites the whole pose, e.g.
 * into the RoboDojo frame.
 */
export type PoseOutput = number | ((pose: PoseValue) => PoseValue);

export interface ExportOptions {
  mirrorHorizontally: boolean;
  /** Where mirroring reflects, in inches: the middle of the field. */
  mirrorAxis: number;
  /**
   * Exported length per internal inch: 1 writes inches, 2.54 centimeters.
   * Poses are kept in inches in the model and scaled as they are written.
   */
  lengthScale: number;
  /** Rewrites each pose as it is written; mirroring is off when set. */
  poseTransform: ((pose: PoseValue) => PoseValue) | null;
  className: string;
  packageName: string;
}

export interface PoseDecl {
  varName: string;
  x: number;
  y: number;
  headingDeg: number;
}

export type InterpolatorRef =
  | { kind: "constant"; poseVar: string }
  | { kind: "linear"; startPoseVar: string; endPoseVar: string }
  | { kind: "tangent" }
  | { kind: "facingPoint"; poseVar: string };

export interface PiecewiseNode {
  untilT: number;
  interpolator: InterpolatorRef;
  reversed: boolean;
}

export type HeadingCall =
  | { kind: "tangential"; reversed: boolean }
  | { kind: "constant"; poseVar: string }
  | { kind: "linear"; startPoseVar: string; endPoseVar: string }
  | { kind: "facingPoint"; poseVar: string }
  | { kind: "piecewise"; nodes: PiecewiseNode[] }
  | { kind: "unsupported"; reason: string };

/**
 * A path expression. A group becomes Pedro's `path(...)`, which takes the
 * child paths; its heading is null unless the group overrides its children's.
 */
export type PathExpr =
  | {
      kind: "segment";
      startPoseVar: string;
      controlPoseVars: string[];
      throughPoseVars: string[];
      endPoseVar: string;
      heading: HeadingCall | null;
    }
  | { kind: "group"; children: PathExpr[]; heading: HeadingCall | null };

export interface PathDecl {
  methodName: string;
  expression: PathExpr;
  note?: string;
}

export type SequenceStep =
  | { kind: "path"; methodName: string }
  | { kind: "wait"; durationMs: number }
  | { kind: "command"; expression: string };

export interface ExportModel {
  options: ExportOptions;
  startPoseVar: string;
  poses: PoseDecl[];
  paths: PathDecl[];
  sequence: SequenceStep[];
  warnings: string[];
  usesInterpolator: boolean;
}
