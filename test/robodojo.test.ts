import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  AVAILABLE_FIELD_MAPS,
  DEFAULT_SETTINGS,
  FIELD_SIZE,
  fieldSpecFor,
  type FieldSpec,
} from "../src/config/defaults";
import {
  CM_PER_INCH,
  cm,
  degreesFromUnit,
  degreesToUnit,
  fromCm,
  toCm,
} from "../src/config/units";
import {
  createDefaultProject,
  parseProject,
  robotConfigOf,
  serializeProject,
  type ProjectDoc,
} from "../src/io";
import {
  generateJavaCode,
  generatePointsArray,
  generateWaypointTrajectoryCode,
} from "../src/lib/codegen";
import { findCollisions } from "../src/model/collision";
import { mirrorAxis } from "../src/model/mirror";
import {
  endHeadingLockedReason,
  placementPoint,
  setEndHeading,
  placeStart,
  setStartHeading,
  startHeadingLockedReason,
  startHeadingOf,
} from "../src/model/startPose";
import { activeField, setFieldSource, useFieldMap } from "../src/model/field";
import {
  frameCoord,
  fromFrame,
  headingFromFrame,
  headingToFrame,
  poseToFrame,
  toFrame,
} from "../src/model/frame";
import type { AtomicPath, Heading } from "../src/types";
import { clampFieldPoint } from "../src/utils/math";
import { calculatePathTime } from "../src/utils/timeCalculator";
import { migrateSettings } from "../src/utils/settingsPersistence";
import { snapInches, snapPoint } from "../src/view/snap";
import { createViewport } from "../src/view/viewport";
import { DEFAULT_ROBOT } from "./support/fixtures";
import {
  SESSION_RECOVERY_KEY,
  loadSessionSnapshot,
  saveSessionSnapshot,
} from "../src/lib/session/sessionSnapshot";
import {
  ROBOTS,
  matchingProfile,
  parseRobotFile,
  resolveRobotImage,
  robotProfile,
} from "../src/robots/catalog";

afterEach(() => useFieldMap(DEFAULT_SETTINGS.fieldMap));

const project = (): ProjectDoc =>
  createDefaultProject(robotConfigOf(DEFAULT_SETTINGS), "decode.webp");

/** The default project with its first path running straight up the field. */
function straightUp(doc: ProjectDoc): ProjectDoc {
  const [first, ...rest] = doc.lines as AtomicPath[];
  const endPoint = { x: doc.startPoint.x, y: doc.startPoint.y + fromCm(70) };
  return { ...doc, lines: [{ ...first, endPoint }, ...rest] };
}

function withFirstHeading(doc: ProjectDoc, heading: Heading): ProjectDoc {
  const [first, ...rest] = doc.lines as AtomicPath[];
  return { ...doc, lines: [{ ...first, heading }, ...rest] };
}

describe("units", () => {
  it("round-trips centimeters through internal inches", () => {
    expect(toCm(1)).toBe(CM_PER_INCH);
    expect(cm(fromCm(30))).toBe(30);
    expect(cm(fromCm(142.24))).toBe(142.24);
    expect(cm(-0)).toBe(0);
  });

  it("converts headings between degrees and radians", () => {
    expect(degreesToUnit(90, "rad")).toBe(1.5708);
    expect(degreesFromUnit(Math.PI, "rad")).toBeCloseTo(180);
    expect(degreesToUnit(45, "deg")).toBe(45);
  });

  it("defaults to the RoboDojo robot, 44.6 cm long and 35.6 cm wide", () => {
    expect(cm(DEFAULT_SETTINGS.rLength)).toBe(44.6);
    expect(cm(DEFAULT_SETTINGS.rWidth)).toBe(35.6);
  });
});

describe("fields", () => {
  it("uses the BIOBUZZ field, and every field is FTC's 359.41 cm square", () => {
    expect(DEFAULT_SETTINGS.fieldMap).toBe("biobuzz.webp");
    expect(cm(FIELD_SIZE)).toBe(359.41);
    for (const { value } of AVAILABLE_FIELD_MAPS) {
      expect(fieldSpecFor(value).width).toBe(FIELD_SIZE);
      expect(fieldSpecFor(value).height).toBe(FIELD_SIZE);
    }
    expect(AVAILABLE_FIELD_MAPS.map((entry) => entry.value)).not.toContain(
      "orig2026.webp",
    );
  });

  it("moves saved settings off the removed ORIG 2026 field", () => {
    const settings = migrateSettings({
      settings: { ...DEFAULT_SETTINGS, fieldMap: "orig2026.webp" },
    });
    expect(settings.fieldMap).toBe("biobuzz.webp");
  });
});

describe("field size plumbing", () => {
  // No shipped field is anything but square, but nothing assumes it.
  const TALL: FieldSpec = {
    width: fromCm(358),
    height: fromCm(597.5),
    imageOverhang: 0,
  };

  it("clamps, mirrors and draws to the active field's own size", () => {
    setFieldSource(() => TALL);
    const far = clampFieldPoint({ x: 1000, y: 1000 });
    expect(cm(far.x)).toBe(358);
    expect(cm(far.y)).toBe(597.5);
    expect(cm(mirrorAxis())).toBe(179);

    const viewport = createViewport(358, TALL);
    expect(viewport.height).toBeCloseTo(597.5);
    expect(viewport.y(0)).toBeCloseTo(597.5);
    expect(viewport.x.invert(179)).toBeCloseTo(TALL.width / 2);
  });

  it("puts the walls where the field ends", () => {
    const doc = project();
    const tall: ProjectDoc = {
      ...doc,
      shapes: [],
      startPoint: { ...doc.startPoint, x: fromCm(179), y: fromCm(100) },
      lines: [
        {
          ...(doc.lines[0] as AtomicPath),
          endPoint: { x: fromCm(179), y: fromCm(500) },
          heading: { type: "constant", degrees: 90 },
        },
      ],
    };
    const timeline = calculatePathTime(
      tall.startPoint,
      tall.lines,
      { ...DEFAULT_SETTINGS, ...tall.robot },
      tall.sequence,
    ).timeline;

    // 500 cm is past an FTC field's far wall but inside the tall one's.
    expect(findCollisions(tall, timeline).length).toBeGreaterThan(0);
    setFieldSource(() => TALL);
    expect(findCollisions(tall, timeline)).toEqual([]);
  });
});

describe("RoboDojo frame", () => {
  it("is Pedro's frame in centimeters: origin bottom-left, X right, Y up", () => {
    expect(toFrame({ x: 0, y: 0 })).toEqual({ x: 0, y: 0 });
    const p = toFrame({ x: fromCm(90), y: fromCm(60) });
    expect([p.x, p.y].map((v) => Number(v.toFixed(6)))).toEqual([90, 60]);
    const back = fromFrame({ x: 90, y: 60 });
    expect([cm(back.x), cm(back.y)]).toEqual([90, 60]);
  });

  it("keeps Pedro's headings: 0° right, 90° up the field", () => {
    expect(headingToFrame(90)).toBe(90);
    expect(headingToFrame(-90)).toBe(-90);
    expect(headingFromFrame(-90)).toBe(-90);
  });

  it("snaps to round X and Y centimeters from the bottom-left corner", () => {
    expect(cm(snapInches(fromCm(44), 30))).toBe(30);
    expect(cm(snapInches(fromCm(46), 30))).toBe(60);
    const point = snapPoint(fromFrame({ x: 101, y: -20 }), {
      snapToGrid: true,
      showGrid: true,
      gridSize: 10,
    });
    expect([frameCoord(point, "x"), frameCoord(point, "y")]).toEqual([100, 0]);
  });

  it("starts new projects in the bottom-left corner, facing up (90°)", () => {
    const doc = project();
    // Facing up the field, the 44.6 cm length runs up the field and the
    // 35.6 cm width across it.
    expect(frameCoord(doc.startPoint, "x")).toBe(17.8);
    expect(frameCoord(doc.startPoint, "y")).toBe(22.3);
    expect(startHeadingOf(doc)).toBe(90);
  });
});

describe("start heading", () => {
  it("is the first path's start heading, and setting it moves both", () => {
    const doc = project();
    expect(startHeadingOf(doc)).toBe(90);
    const turned = setStartHeading(45)(doc);
    expect(startHeadingOf(turned)).toBe(45);
    expect(turned.startPoint.headingDeg).toBe(45);
    expect((turned.lines[0] as AtomicPath).heading).toEqual({
      type: "linear",
      startDeg: 45,
      endDeg: 90,
    });
  });

  it("sets a constant first path's angle", () => {
    const doc = withFirstHeading(project(), { type: "constant", degrees: 0 });
    const turned = setStartHeading(-30)(doc);
    expect((turned.lines[0] as AtomicPath).heading).toEqual({
      type: "constant",
      degrees: -30,
    });
    expect(startHeadingLockedReason(turned)).toBeNull();
  });

  it("can't be typed for a tangential first path", () => {
    const doc = withFirstHeading(straightUp(project()), {
      type: "tangential",
      reverse: false,
    });
    expect(startHeadingLockedReason(doc)).toMatch(/tangential/);
    // The path still drives straight up the field.
    expect(startHeadingOf(doc)).toBeCloseTo(90);
  });
});

describe("end heading", () => {
  it("sets a linear path's end angle and a constant path's angle", () => {
    const doc = project();
    const id = doc.lines[0].id;
    expect(endHeadingLockedReason(doc, id)).toBeNull();
    const turned = setEndHeading(id, 45)(doc);
    expect((turned.lines[0] as AtomicPath).heading).toEqual({
      type: "linear",
      startDeg: 90,
      endDeg: 45,
    });
    const constant = withFirstHeading(doc, { type: "constant", degrees: 0 });
    expect(
      (setEndHeading(id, 30)(constant).lines[0] as AtomicPath).heading,
    ).toEqual({ type: "constant", degrees: 30 });
  });

  it("leaves a tangential path alone and says why", () => {
    const doc = withFirstHeading(project(), {
      type: "tangential",
      reverse: false,
    });
    const id = doc.lines[0].id;
    expect(endHeadingLockedReason(doc, id)).toMatch(/tangential/);
    expect(setEndHeading(id, 45)(doc)).toBe(doc);
  });
});

describe("robot placement", () => {
  const robot = { ...DEFAULT_ROBOT, rLength: fromCm(40), rWidth: fromCm(36) };

  it("puts the robot flush in each corner of the BIOBUZZ field", () => {
    const field = activeField();
    // Facing +x, the 40 cm length runs along x.
    const bottomLeft = placementPoint(0, 2, 0, robot, field);
    expect([cm(bottomLeft.x), cm(bottomLeft.y)]).toEqual([20, 18]);
    const topRight = placementPoint(2, 0, 0, robot, field);
    expect([cm(topRight.x), cm(topRight.y)]).toEqual([339.41, 341.41]);
    // Facing up the field, it's 36 cm across and 40 cm deep.
    const facingUp = placementPoint(0, 2, 90, robot, field);
    expect([cm(facingUp.x), cm(facingUp.y)]).toEqual([18, 20]);
    const center = placementPoint(1, 1, 0, robot, field);
    expect(cm(center.x)).toBeCloseTo(179.705);
    expect(cm(center.y)).toBeCloseTo(179.705);
  });

  it("moves the drivetrain point so the body, not the drivetrain, meets the wall", () => {
    const offset = { ...robot, drivetrainOffsetX: fromCm(5) };
    const point = placementPoint(0, 2, 0, offset, activeField());
    // The drivetrain sits 5 cm ahead of the body's center.
    expect(cm(point.x)).toBe(25);
  });

  it("places the start using its effective heading", () => {
    const doc = project();
    const placed = placeStart(0, 2, activeField())(doc);
    // The default start faces the bottom wall, so the 35.6 cm width runs
    // across the field and the 44.6 cm length up it.
    expect(cm(placed.startPoint.x)).toBe(17.8);
    expect(cm(placed.startPoint.y)).toBe(22.3);
  });
});

describe("code export in centimeters", () => {
  it("writes the RoboDojo Waypoint[] trajectory", () => {
    const doc = project();
    expect(generateWaypointTrajectoryCode(doc.startPoint, doc.lines)).toBe(
      [
        "public Waypoint[] Trajectory = {",
        "    new Waypoint(new Pose2D(17.8000, 22.3000, Math.toRadians(90)), 0, new AdmissibleError(1.5, 1.5, Math.toRadians(4.5)), true),",
        "    new Waypoint(new Pose2D(60.0000, 90.0000, Math.toRadians(90)), 1, new AdmissibleError(1.5, 1.5, Math.toRadians(4.5)), false)",
        "};",
      ].join("\n"),
    );
  });

  it("uses the heading the robot really has at each waypoint", () => {
    const doc = withFirstHeading(straightUp(project()), {
      type: "tangential",
      reverse: true,
    });
    const code = generateWaypointTrajectoryCode(doc.startPoint, doc.lines);
    // Driving straight up the field backwards faces down it: -90°.
    expect(code).toContain("Math.toRadians(-90)), 1,");
  });

  it("writes Pedro code in centimeters, matching what is shown", () => {
    const doc = project();
    const java = generateJavaCode(
      doc.startPoint,
      doc.lines,
      "coordinates",
      false,
      (pose) => poseToFrame(pose),
    );
    expect(java).toMatch(/poseFactory\.of\(17\.8\d*, 22\.3\d*, 90\)/);
    expect(java).toMatch(/poseFactory\.of\(60(\.0+\d*)?, 90(\.0+\d*)?, 90\)/);
    expect(
      generatePointsArray(doc.startPoint, doc.lines, (point) => toFrame(point)),
    ).toBe("[(17.800, 22.300), (60.0, 90.0)]");
  });

  it("scales Pedro's mirror axis to centimeters", () => {
    const doc = project();
    const java = generateJavaCode(
      doc.startPoint,
      doc.lines,
      "coordinates",
      true,
      CM_PER_INCH,
    );
    // Half of FTC's 141.5" floor is 179.705 cm.
    expect(java).toContain("PoseFactory.degrees().mirrorX(179.705)");
  });
});

describe("files from the previous RoboDojo visualizer", () => {
  const legacy = JSON.stringify({
    version: "1.2.1",
    startPoint: {
      x: 142.24,
      y: 20.32,
      heading: "linear",
      startDeg: 90,
      endDeg: 180,
    },
    lines: [
      {
        endPoint: {
          x: 142.24,
          y: 91.44,
          heading: "linear",
          startDeg: 90,
          endDeg: 180,
        },
        controlPoints: [{ x: 50.8, y: 50.8 }],
        color: "#ffc516",
      },
    ],
    shapes: [
      {
        id: "s",
        vertices: [
          { x: 0, y: 0 },
          { x: 25.4, y: 0 },
          { x: 25.4, y: 25.4 },
        ],
        color: "#000",
        fillColor: "#000",
      },
    ],
  });

  it("converts their centimeters to inches", () => {
    const result = parseProject(legacy, DEFAULT_ROBOT, { legacyUnits: "cm" });
    if (!result.ok) throw new Error(result.error);
    const line = result.doc.lines[0] as AtomicPath;
    expect(result.doc.startPoint.x).toBeCloseTo(56);
    expect(result.doc.startPoint.y).toBeCloseTo(8);
    expect(line.endPoint.y).toBeCloseTo(36);
    expect(line.controlPoints[0].x).toBeCloseTo(20);
    expect(result.doc.shapes[0].vertices[1].x).toBeCloseTo(10);
    // The robot came from the fallback, already in inches.
    expect(result.doc.robot.rLength).toBe(DEFAULT_ROBOT.rLength);
    expect(result.warnings.join()).toMatch(/centimeter/);
  });

  it("leaves files this build saved alone", () => {
    const result = parseProject(legacy, DEFAULT_ROBOT, { legacyUnits: "cm" });
    if (!result.ok) throw new Error(result.error);
    const resaved = parseProject(serializeProject(result.doc), DEFAULT_ROBOT, {
      legacyUnits: "cm",
    });
    if (!resaved.ok) throw new Error(resaved.error);
    expect(resaved.doc.startPoint).toEqual(result.doc.startPoint);
    expect(resaved.warnings).toEqual([]);
  });

  it("reads legacy files as inches unless asked", () => {
    const result = parseProject(legacy, DEFAULT_ROBOT);
    if (!result.ok) throw new Error(result.error);
    expect(result.doc.startPoint.x).toBe(142.24);
  });
});

describe("robots folder", () => {
  it("finds RoboDojo Biobuzz v1 with its image and numbers in cm", () => {
    const v1 = robotProfile("robodojo-biobuzz-v1");
    expect(v1?.name).toBe("RoboDojo Biobuzz v1");
    expect(v1?.imageUrl).toBeTruthy();
    expect(cm(v1!.robot.rLength)).toBe(44.6);
    expect(cm(v1!.robot.rWidth)).toBe(35.6);
    expect(ROBOTS.map((robot) => robot.id)).toContain("robodojo-biobuzz-v1");
  });

  it("is the robot a new project drives, image included", () => {
    expect(matchingProfile(project().robot)?.id).toBe("robodojo-biobuzz-v1");
    expect(resolveRobotImage(DEFAULT_SETTINGS.robotImage)).toBe(
      robotProfile("robodojo-biobuzz-v1")?.imageUrl,
    );
    expect(resolveRobotImage(undefined)).toBe("/robot.png");
    expect(resolveRobotImage("robot:missing")).toBe("/robot.png");
  });

  it("reads robot.json in cm and fills in what it leaves out", () => {
    const parsed = parseRobotFile("test", {
      name: "Test bot",
      length: 50.8,
      width: 25.4,
      forwardVelocity: 254,
      turnRate: 2,
    });
    if (typeof parsed === "string") throw new Error(parsed);
    expect(parsed.robot.rLength).toBeCloseTo(20);
    expect(parsed.robot.rWidth).toBeCloseTo(10);
    expect(parsed.robot.forwardVelocity).toBeCloseTo(100);
    expect(parsed.robot.aVelocity).toBeCloseTo(2 * Math.PI);
    expect(parsed.robot.strafeVelocity).toBe(DEFAULT_SETTINGS.strafeVelocity);
    expect(parsed.imageUrl).toBeNull();
  });

  it("explains a robot.json it can't use", () => {
    expect(parseRobotFile("x", { length: 10, width: 10 })).toMatch(/name/);
    expect(parseRobotFile("x", { name: "No size" })).toMatch(/length/);
    expect(parseRobotFile("x", null)).toMatch(/object/);
  });
});

describe("session restore", () => {
  const store = new Map<string, string>();
  beforeEach(() => {
    store.clear();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => void store.set(key, value),
      removeItem: (key: string) => void store.delete(key),
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  const save = (doc: ProjectDoc, edited: boolean, file: string | null = null) =>
    saveSessionSnapshot({
      project: doc,
      settings: { ...DEFAULT_SETTINGS },
      currentFilePath: file,
      edited,
    });

  it("restores a session the user worked on", () => {
    save(straightUp(project()), true);
    expect(loadSessionSnapshot()?.edited).toBe(true);
  });

  it("does not restore an untouched default project", () => {
    save(project(), false);
    expect(loadSessionSnapshot()?.edited).toBe(false);
  });

  it("judges sessions saved before the flag by their content", () => {
    const legacy = (doc: ProjectDoc, file: string | null = null) => {
      save(doc, false, file);
      const raw = JSON.parse(store.get(SESSION_RECOVERY_KEY)!);
      delete raw.edited;
      store.set(SESSION_RECOVERY_KEY, JSON.stringify(raw));
      return loadSessionSnapshot()?.edited;
    };
    expect(legacy(project())).toBe(false);
    expect(legacy(straightUp(project()))).toBe(true);
    expect(legacy(project(), "auto.pp")).toBe(true);
  });
});
