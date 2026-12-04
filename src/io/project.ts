import { defaultStartPoint } from "../model/startPose";
import {
  getDefaultPaths,
  getDefaultShapes,
  fieldSpecFor,
} from "../config/defaults";
import type {
  FieldPoint,
  Path,
  RobotConfig,
  SequenceItem,
  Shape,
  StartPose,
} from "../types";
import {
  deriveSequence,
  normalizeFieldPoints,
  normalizePaths,
  normalizeShapes,
  normalizeStartPose,
  type StoredPath,
  type StoredStartPose,
} from "../utils/normalize";
import { compareVersions, isRecord, migrateProject } from "./migrations";
import { normalizeRobotConfig } from "./robot";
import { scaleDocPositions, scaleRobotRecord } from "./legacyUnits";
import { CM_PER_INCH } from "../config/units";

export const PROJECT_VERSION = "2.0.0";

/** Files from before this version may be in another unit; see `ParseOptions`. */
const INCH_FILES_SINCE = "2.0.0";

export interface ParseOptions {
  /**
   * The unit of files saved before 2.0.0. RoboDojo's previous visualizer
   * saved centimeters; upstream Pedro files are inches (the default).
   */
  legacyUnits?: "in" | "cm";
}

export interface ProjectDoc {
  startPoint: StartPose;
  lines: Path[];
  shapes: Shape[];
  sequence: SequenceItem[];
  fieldPoints: FieldPoint[];
  robot: RobotConfig;
  /** Other saved files shown alongside this one. */
  activePaths: string[];
}

export type LoadResult =
  | { ok: true; doc: ProjectDoc; warnings: string[] }
  | { ok: false; error: string };

/**
 * Read a saved project. `robotFallback` fills in robot settings that the file
 * doesn't record, which is every file written before 2.0.0.
 */
export function parseProject(
  text: string,
  robotFallback: RobotConfig,
  options: ParseOptions = {},
): LoadResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: "This file isn't valid JSON." };
  }
  return projectFromJson(raw, robotFallback, options);
}

export function projectFromJson(
  raw: unknown,
  robotFallback: RobotConfig,
  options: ParseOptions = {},
): LoadResult {
  if (!isRecord(raw) || !isRecord(raw.startPoint) || !raw.lines) {
    return {
      ok: false,
      error: "This isn't a path file: it has no start point or paths.",
    };
  }

  const warnings: string[] = [];
  if (
    typeof raw.version === "string" &&
    compareVersions(raw.version, PROJECT_VERSION) > 0
  ) {
    warnings.push(
      `This file was saved by a newer version of the visualizer (${raw.version}, this build writes ${PROJECT_VERSION}). Some settings may not load correctly.`,
    );
  }

  const legacyCm =
    options.legacyUnits === "cm" &&
    !(
      typeof raw.version === "string" &&
      compareVersions(raw.version, INCH_FILES_SINCE) >= 0
    );
  // Scale from centimeters to inches.
  const factor = 1 / CM_PER_INCH;

  const project = migrateProject(raw);
  if (legacyCm) project.robot = scaleRobotRecord(project.robot, factor);
  const lines = normalizePaths(project.lines as StoredPath[]);
  let doc: ProjectDoc = {
    startPoint: normalizeStartPose(project.startPoint as StoredStartPose),
    lines,
    shapes: normalizeShapes(project.shapes),
    sequence: deriveSequence(project, lines),
    fieldPoints: normalizeFieldPoints(project),
    robot: normalizeRobotConfig(project.robot, robotFallback),
    activePaths: Array.isArray(project.activePaths)
      ? project.activePaths.filter((path) => typeof path === "string")
      : [],
  };
  if (legacyCm) {
    doc = scaleDocPositions(doc, factor);
    warnings.push(
      "Opened a file from the previous RoboDojo visualizer; its centimeter coordinates were converted.",
    );
  }
  return { ok: true, doc, warnings };
}

export function serializeProject(
  doc: ProjectDoc,
  options: { pretty?: boolean } = {},
): string {
  return JSON.stringify(
    { version: PROJECT_VERSION, timestamp: new Date().toISOString(), ...doc },
    null,
    options.pretty ? 2 : undefined,
  );
}

export function createDefaultProject(
  robot: RobotConfig,
  fieldMap: string,
): ProjectDoc {
  const field = fieldSpecFor(fieldMap);
  const lines = normalizePaths(getDefaultPaths());
  return {
    startPoint: defaultStartPoint(robot, field),
    lines,
    shapes: getDefaultShapes(fieldMap),
    sequence: deriveSequence({}, lines),
    fieldPoints: [],
    robot,
    activePaths: [],
  };
}
