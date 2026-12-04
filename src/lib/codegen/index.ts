import type { Path, SequenceItem, StartPose } from "../../types";
import { emitSource } from "./emit";
import { javaSpec } from "./languages/java";
import { kotlinSpec } from "./languages/kotlin";
import type { LanguageSpec } from "./languages/spec";
import { buildExportModel } from "./model";
import type { ExportMode, PoseOutput } from "./types";

export { buildExportModel } from "./model";
export { emitSource, pathExpression } from "./emit";
export { javaSpec } from "./languages/java";
export { kotlinSpec } from "./languages/kotlin";
export { PEDRO_API } from "./pedroApi";
export { generatePointsArray } from "./points";
export { generateWaypointTrajectoryCode } from "./waypoints";
export type { LanguageSpec } from "./languages/spec";
export type * from "./types";

function generate(
  spec: LanguageSpec,
  startPoint: StartPose,
  lines: Path[],
  exportMode: ExportMode,
  mirrorHorizontally: boolean,
  output: PoseOutput,
): string {
  const model = buildExportModel({
    startPoint,
    lines,
    mirrorHorizontally,
    output,
  });
  return emitSource(model, spec, exportMode);
}

/** `output` scales lengths (1 inches, 2.54 cm) or rewrites each pose. */
export function generateJavaCode(
  startPoint: StartPose,
  lines: Path[],
  exportMode: ExportMode = "class",
  mirrorHorizontally = false,
  output: PoseOutput = 1,
): string {
  return generate(
    javaSpec,
    startPoint,
    lines,
    exportMode,
    mirrorHorizontally,
    output,
  );
}

export function generateKotlinCode(
  startPoint: StartPose,
  lines: Path[],
  exportMode: ExportMode = "class",
  mirrorHorizontally = false,
  output: PoseOutput = 1,
): string {
  return generate(
    kotlinSpec,
    startPoint,
    lines,
    exportMode,
    mirrorHorizontally,
    output,
  );
}

export function generateSequentialCommandCode(
  startPoint: StartPose,
  lines: Path[],
  className: string | null = null,
  sequence?: SequenceItem[],
  output: PoseOutput = 1,
): string {
  const model = buildExportModel({
    startPoint,
    lines,
    sequence,
    className,
    output,
  });
  return emitSource(model, javaSpec, "full");
}
