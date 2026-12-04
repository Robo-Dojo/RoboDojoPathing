import { writable } from "svelte/store";
import type { AngleUnit } from "./config/units";

// Math tools stores
export const showRuler = writable(false);
export const showProtractor = writable(false);
export const showGrid = writable(false);
export const protractorLockToRobot = writable(true);
/** Grid spacing in centimeters. */
const MAX_GRID_SIZE_CM = 60;

function createGridSizeStore() {
  const { subscribe, set, update } = writable(30);

  return {
    subscribe,
    set: (value: number) => {
      const n = Number(value) || 0;
      const clamped = Math.max(0, Math.min(MAX_GRID_SIZE_CM, n));
      set(clamped);
    },
    update: (fn: (v: number) => number) =>
      update((curr) => {
        const next = fn(curr);
        const n = Number(next) || 0;
        return Math.max(0, Math.min(MAX_GRID_SIZE_CM, n));
      }),
  };
}

export const gridSize = createGridSizeStore();
export const currentFilePath = writable<string | null>(null);
export const snapToGrid = writable(true);

// Multiple paths visualization stores
export const activePaths = writable<string[]>([]);

/** Whether headings are typed in degrees or radians. Stored values stay degrees. */
export const angleUnit = writable<AngleUnit>("deg");
