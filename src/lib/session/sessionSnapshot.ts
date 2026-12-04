import type { Settings } from "../../types";
import { DEFAULT_SETTINGS, FIELD_SIZE } from "../../config/defaults";
import { fromCm } from "../../config/units";
import {
  PROJECT_VERSION,
  projectFromJson,
  robotConfigOf,
  type ProjectDoc,
} from "../../io";
import { normalizeLegacyFieldMap } from "../../utils/settingsPersistence";

export const SESSION_RECOVERY_KEY = "pedro_session_recovery_v1";

export interface SessionSnapshot {
  project: ProjectDoc;
  settings: Settings;
  currentFilePath: string | null;
  /**
   * Whether the session holds the user's work: a project they edited or
   * opened. An untouched default project is not restored, so a fresh start
   * always puts the robot at the default start.
   */
  edited: boolean;
}

/** Stored with the project's fields at the top level, like a project file. */
export function saveSessionSnapshot(snapshot: SessionSnapshot): void {
  try {
    const { project, ...rest } = snapshot;
    localStorage.setItem(
      SESSION_RECOVERY_KEY,
      JSON.stringify({
        version: PROJECT_VERSION,
        ...project,
        ...rest,
        timestamp: new Date().toISOString(),
      }),
    );
  } catch (error) {
    console.error("Session snapshot save failed:", error);
  }
}

/** The recovery snapshot, or null when absent or unusable. */
export function loadSessionSnapshot(): SessionSnapshot | null {
  try {
    const raw = localStorage.getItem(SESSION_RECOVERY_KEY);
    if (!raw) return null;

    const parsed = JSON.parse(raw);
    const settings = normalizeLegacyFieldMap({
      ...DEFAULT_SETTINGS,
      ...(parsed?.settings || {}),
    });

    const primary = projectFromJson(parsed, robotConfigOf(settings));
    if (!primary.ok) return null;

    const currentFilePath = parsed.currentFilePath || null;
    return {
      project: primary.doc,
      settings,
      currentFilePath,
      // Snapshots from before this flag: treat a lone straight default-looking
      // path as untouched.
      edited:
        typeof parsed.edited === "boolean"
          ? parsed.edited
          : currentFilePath !== null || !looksLikeDefault(primary.doc),
    };
  } catch (error) {
    console.error("Session restore failed:", error);
    return null;
  }
}

/**
 * Whether a project from before the `edited` flag is an untouched default:
 * one straight path ending where one of the visualizer's defaults ends, and
 * nothing else added.
 */
function looksLikeDefault(doc: ProjectDoc): boolean {
  if (doc.lines.length !== 1 || doc.fieldPoints.length > 0) return false;
  const [line] = doc.lines;
  if (line.kind !== "atomic" || line.controlPoints.length > 0) return false;
  const DEFAULT_ENDS = [
    { x: 56, y: 36 }, // upstream Pedro
    { x: FIELD_SIZE - fromCm(60), y: fromCm(90) }, // earlier RoboDojo builds
    { x: fromCm(60), y: fromCm(90) }, // this build
  ];
  return DEFAULT_ENDS.some(
    (end) =>
      Math.abs(line.endPoint.x - end.x) < 1e-6 &&
      Math.abs(line.endPoint.y - end.y) < 1e-6,
  );
}
