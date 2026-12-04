import type { RobotConfig } from "../types";
import { DEFAULT_SETTINGS } from "../config/defaults";
import { fromCm } from "../config/units";
import { robotConfigOf } from "../io/robot";

/**
 * RoboDojo's robots, one folder each under `/robots` at the project root:
 * `robots/<id>/robot.json` plus the image it names. Vite finds them at build
 * time, and while `pnpm dev` runs a new folder shows up without a restart.
 * See `robots/README.md` for the format.
 */
const CONFIGS = import.meta.glob<unknown>("/robots/*/robot.json", {
  eager: true,
  import: "default",
});
const IMAGES = import.meta.glob<string>(
  "/robots/*/*.{png,jpg,jpeg,webp,gif,svg}",
  { eager: true, query: "?url", import: "default" },
);

/** Settings' `robotImage` for a catalog robot: stable across builds. */
const IMAGE_PREFIX = "robot:";

export interface RobotProfile {
  /** The folder name. */
  id: string;
  name: string;
  description: string;
  /** URL of the robot's top view, or null when it has none. */
  imageUrl: string | null;
  /** The robot as the project stores it (inches, Pedro's units). */
  robot: RobotConfig;
}

/** The raw `robot.json`, lengths in centimeters. */
interface RobotFile {
  name?: unknown;
  description?: unknown;
  image?: unknown;
  length?: unknown;
  width?: unknown;
  drivetrainOffsetX?: unknown;
  drivetrainOffsetY?: unknown;
  safetyMargin?: unknown;
  forwardVelocity?: unknown;
  strafeVelocity?: unknown;
  maxAcceleration?: unknown;
  maxDeceleration?: unknown;
  turnRate?: unknown;
  friction?: unknown;
}

const number = (value: unknown): number | undefined =>
  typeof value === "number" && Number.isFinite(value) ? value : undefined;

const positive = (value: unknown): number | undefined => {
  const n = number(value);
  return n !== undefined && n > 0 ? n : undefined;
};

/**
 * One robot from its folder's `robot.json`, or a reason it can't be used.
 * Lengths and speeds in the file are centimeters; the project keeps inches.
 */
export function parseRobotFile(
  id: string,
  raw: unknown,
  images: Record<string, string> = {},
): RobotProfile | string {
  if (!raw || typeof raw !== "object") return "robot.json is not an object";
  const file = raw as RobotFile;
  const name = typeof file.name === "string" ? file.name.trim() : "";
  if (!name) return 'robot.json needs a "name"';
  const length = positive(file.length);
  const width = positive(file.width);
  if (length === undefined || width === undefined) {
    return 'robot.json needs a positive "length" and "width" in cm';
  }

  const defaults = robotConfigOf(DEFAULT_SETTINGS);
  const cmOr = (value: unknown, fallback: number) => {
    const n = number(value);
    return n === undefined ? fallback : fromCm(n);
  };
  const positiveCmOr = (value: unknown, fallback: number) => {
    const n = positive(value);
    return n === undefined ? fallback : fromCm(n);
  };
  const turnRate = positive(file.turnRate);
  const friction = number(file.friction);

  const robot: RobotConfig = {
    ...defaults,
    rLength: fromCm(length),
    rWidth: fromCm(width),
    drivetrainOffsetX: cmOr(
      file.drivetrainOffsetX,
      defaults.drivetrainOffsetX ?? 0,
    ),
    drivetrainOffsetY: cmOr(
      file.drivetrainOffsetY,
      defaults.drivetrainOffsetY ?? 0,
    ),
    safetyMargin: cmOr(file.safetyMargin, defaults.safetyMargin),
    forwardVelocity: positiveCmOr(
      file.forwardVelocity,
      defaults.forwardVelocity,
    ),
    strafeVelocity: positiveCmOr(file.strafeVelocity, defaults.strafeVelocity),
    maxAcceleration: positiveCmOr(
      file.maxAcceleration,
      defaults.maxAcceleration,
    ),
    maxDeceleration: positiveCmOr(
      file.maxDeceleration,
      defaults.maxDeceleration ?? defaults.maxAcceleration,
    ),
    aVelocity: turnRate === undefined ? defaults.aVelocity : turnRate * Math.PI,
    kFriction:
      friction === undefined || friction < 0 ? defaults.kFriction : friction,
  };

  const imageName = typeof file.image === "string" ? file.image : "";
  const imageUrl = imageName
    ? (images[`/robots/${id}/${imageName}`] ?? null)
    : null;

  return {
    id,
    name,
    description:
      typeof file.description === "string" ? file.description.trim() : "",
    imageUrl,
    robot,
  };
}

function loadCatalog(): RobotProfile[] {
  const profiles: RobotProfile[] = [];
  for (const [path, raw] of Object.entries(CONFIGS)) {
    const id = path.split("/")[2];
    const parsed = parseRobotFile(id, raw, IMAGES);
    if (typeof parsed === "string") {
      console.warn(`Skipped robots/${id}: ${parsed}`);
    } else {
      profiles.push(parsed);
    }
  }
  return profiles.sort((a, b) => a.name.localeCompare(b.name));
}

/** Every robot in `/robots`, by name. */
export const ROBOTS: RobotProfile[] = loadCatalog();

export function robotProfile(id: string): RobotProfile | undefined {
  return ROBOTS.find((profile) => profile.id === id);
}

/** What settings store as the robot image for a catalog robot. */
export function robotImageKey(profile: RobotProfile): string | undefined {
  return profile.imageUrl ? `${IMAGE_PREFIX}${profile.id}` : undefined;
}

/**
 * The URL to draw for a stored robot image: catalog robots are stored by id,
 * since their URLs change between builds; anything else is used as is.
 */
export function resolveRobotImage(
  stored: string | undefined,
  fallback = "/robot.png",
): string {
  if (!stored) return fallback;
  if (stored.startsWith(IMAGE_PREFIX)) {
    return (
      robotProfile(stored.slice(IMAGE_PREFIX.length))?.imageUrl ?? fallback
    );
  }
  return stored;
}

/** The catalog robot whose numbers the project's robot matches, if any. */
export function matchingProfile(robot: RobotConfig): RobotProfile | undefined {
  const same = (a: number | undefined, b: number | undefined) =>
    Math.abs((a ?? 0) - (b ?? 0)) < 1e-6;
  return ROBOTS.find((profile) =>
    (Object.keys(profile.robot) as (keyof RobotConfig)[]).every((key) =>
      same(profile.robot[key], robot[key]),
    ),
  );
}
