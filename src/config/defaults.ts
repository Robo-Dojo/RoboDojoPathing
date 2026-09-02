import type { Point, Line, Shape, Settings } from "../types";
import { getRandomColor } from "../utils";

/**
 * Default robot dimensions (cm)
 */
export const DEFAULT_ROBOT_WIDTH = 36;
export const DEFAULT_ROBOT_HEIGHT = 30;

/**
 * Default canvas drawing settings (cm)
 */
export const POINT_RADIUS = 2.921;
export const LINE_WIDTH = 1.45;
export const FIELD_SIZE = 359.41;

/**
 * Available field maps. fieldWidth/fieldHeight are in cm.
 */
export const AVAILABLE_FIELD_MAPS = [
  { value: "decode.webp", label: "DECODE Field (2025-2026)", fieldWidth: FIELD_SIZE, fieldHeight: FIELD_SIZE },
  { value: "intothedeep.webp", label: "Into The Deep Field (2024-2025)", fieldWidth: FIELD_SIZE, fieldHeight: FIELD_SIZE },
  { value: "centerstage.webp", label: "Centerstage (2023-2024)", fieldWidth: FIELD_SIZE, fieldHeight: FIELD_SIZE },
  { value: "orig2026.webp", label: "ORIG 2026 Field (2025-2026)", fieldWidth: 358, fieldHeight: 597.5 },
  { value: "custom", label: "Custom Field (Upload)", fieldWidth: FIELD_SIZE, fieldHeight: FIELD_SIZE },
];

export function getFieldDimensions(fieldMap: string): { fieldWidth: number; fieldHeight: number } {
  const entry = AVAILABLE_FIELD_MAPS.find((f) => f.value === fieldMap);
  return entry
    ? { fieldWidth: entry.fieldWidth, fieldHeight: entry.fieldHeight }
    : { fieldWidth: FIELD_SIZE, fieldHeight: FIELD_SIZE };
}

/**
 * Default settings (all units in cm and cm/s)
 */
export const DEFAULT_SETTINGS: Settings = {
  xVelocity: 190,
  yVelocity: 165,
  aVelocity: Math.PI,
  kFriction: 0.1,
  rWidth: DEFAULT_ROBOT_WIDTH,
  rHeight: DEFAULT_ROBOT_HEIGHT,
  safetyMargin: 2.54,
  maxVelocity: 102,
  maxAcceleration: 76,
  maxDeceleration: 76,
  fieldMap: "decode.webp",
  robotImage: "/robot.png",
  theme: "auto",
  showGhostPaths: false,
  showOnionLayers: false,
  onionLayerSpacing: 8,
  onionColor: "#dc2626",
  onionNextPointOnly: false,
  showHeadingArrow: false,
  headingArrowLength: 50,
  headingArrowColor: "#ffffff",
  headingArrowThickness: 2,
  pathOpacity: 1,
};

/**
 * Get default starting point
 */
export function getDefaultStartPoint(): Point {
  return {
    x: 142,
    y: 20,
    heading: "linear",
    startDeg: 90,
    endDeg: 180,
    locked: false,
  };
}

/**
 * Get default initial path lines
 */
export function getDefaultLines(): Line[] {
  return [
    {
      id: `line-${Math.random().toString(36).slice(2)}`,
      name: "Path 1",
      endPoint: { x: 142, y: 91, heading: "linear", startDeg: 90, endDeg: 180 },
      controlPoints: [],
      color: "#ffc516",
      locked: false,
      waitBeforeMs: 0,
      waitAfterMs: 0,
      waitBeforeName: "",
      waitAfterName: "",
    },
  ];
}

/**
 * Get default shapes (ORIG 2026 field obstacles, all units in cm)
 * Left wall obstacles: 12x12 cm, snapped to x=0, centers at y=146, 207, 257
 * Right wall obstacles: 12x12 cm, snapped to x=358, centers at y=151, 212, 268
 * Left wall thin: 1x20 cm, snapped to x=0, center at y=102.5
 * Right wall thin: 1x20 cm, snapped to x=358, center at y=104
 */
export function getDefaultShapes(): Shape[] {
  return [
    {
      id: "left-wall-1",
      name: "Left Wall Obstacle 1",
      vertices: [
        { x: 0, y: 140 },
        { x: 12, y: 140 },
        { x: 12, y: 152 },
        { x: 0, y: 152 },
      ],
      color: "#2563eb",
      fillColor: "#60a5fa",
    },
    {
      id: "left-wall-2",
      name: "Left Wall Obstacle 2",
      vertices: [
        { x: 0, y: 201 },
        { x: 12, y: 201 },
        { x: 12, y: 213 },
        { x: 0, y: 213 },
      ],
      color: "#2563eb",
      fillColor: "#60a5fa",
    },
    {
      id: "left-wall-3",
      name: "Left Wall Obstacle 3",
      vertices: [
        { x: 0, y: 251 },
        { x: 12, y: 251 },
        { x: 12, y: 263 },
        { x: 0, y: 263 },
      ],
      color: "#2563eb",
      fillColor: "#60a5fa",
    },
    {
      id: "right-wall-1",
      name: "Right Wall Obstacle 1",
      vertices: [
        { x: 346, y: 145 },
        { x: 358, y: 145 },
        { x: 358, y: 157 },
        { x: 346, y: 157 },
      ],
      color: "#dc2626",
      fillColor: "#ff6b6b",
    },
    {
      id: "right-wall-2",
      name: "Right Wall Obstacle 2",
      vertices: [
        { x: 346, y: 206 },
        { x: 358, y: 206 },
        { x: 358, y: 218 },
        { x: 346, y: 218 },
      ],
      color: "#dc2626",
      fillColor: "#ff6b6b",
    },
    {
      id: "right-wall-3",
      name: "Right Wall Obstacle 3",
      vertices: [
        { x: 346, y: 262 },
        { x: 358, y: 262 },
        { x: 358, y: 274 },
        { x: 346, y: 274 },
      ],
      color: "#dc2626",
      fillColor: "#ff6b6b",
    },
    {
      id: "blue-wall-thin",
      name: "Blue Wall Thin",
      vertices: [
        { x: 0, y: 92.5 },
        { x: 1, y: 92.5 },
        { x: 1, y: 112.5 },
        { x: 0, y: 112.5 },
      ],
      color: "#2563eb",
      fillColor: "#60a5fa",
    },
    {
      id: "red-wall-thin",
      name: "Red Wall Thin",
      vertices: [
        { x: 357, y: 94 },
        { x: 358, y: 94 },
        { x: 358, y: 114 },
        { x: 357, y: 114 },
      ],
      color: "#dc2626",
      fillColor: "#ff6b6b",
    },
  ];
}
