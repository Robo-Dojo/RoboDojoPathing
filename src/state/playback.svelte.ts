import { getContext, setContext } from "svelte";
import type { Settings } from "../types";
import { findCollisions, type Collision } from "../model/collision";
import { robotPoseAt, type RobotPose } from "../sim/pose";
import { createAnimationController } from "../utils/animation";
import { calculateVisualizationPathTime } from "../utils/timeCalculator";
import type { Overlays } from "./overlays.svelte";
import type { ProjectStore } from "./project.svelte";

/**
 * The shared playback clock, and where every robot is on it. With overlays
 * shown, the clock runs for the longest overlay and the open project's robot
 * is hidden.
 */
export class Playback {
  percent = $state(0);
  playing = $state(false);
  loop = $state(true);

  #project: ProjectStore;
  #overlays: Overlays;
  #getSettings: () => Settings;
  #controller: ReturnType<typeof createAnimationController>;

  prediction = $derived.by(() =>
    calculateVisualizationPathTime(
      this.#project.doc.startPoint,
      this.#project.doc.lines,
      this.#getSettings(),
      this.#project.doc.sequence,
    ),
  );
  overlayPredictions = $derived.by(() =>
    this.#overlays.items.map((overlay) =>
      calculateVisualizationPathTime(
        overlay.doc.startPoint,
        overlay.doc.lines,
        this.#overlays.settingsFor(overlay),
        overlay.doc.sequence,
      ),
    ),
  );
  /** Seconds the clock runs for. */
  duration = $derived.by(() =>
    this.#overlays.active
      ? Math.max(0, ...this.overlayPredictions.map((p) => p.totalTime))
      : this.prediction.totalTime,
  );
  seconds = $derived((this.percent / 100) * this.duration);

  robotPose: RobotPose = $derived.by(() =>
    robotPoseAt(
      this.seconds,
      this.prediction.timeline,
      this.#project.doc.startPoint,
      this.#project.doc.lines,
      this.#getSettings(),
    ),
  );
  /** Each overlay's robot; one that finishes early waits at its end. */
  overlayPoses: RobotPose[] = $derived.by(() =>
    this.#overlays.items.map((overlay, index) => {
      const prediction = this.overlayPredictions[index];
      return robotPoseAt(
        Math.min(this.seconds, prediction.totalTime),
        prediction.timeline,
        overlay.doc.startPoint,
        overlay.doc.lines,
        this.#overlays.settingsFor(overlay),
      );
    }),
  );

  /** Where the open project's robot hits an obstacle or wall, when obstacles are on. */
  collisions: Collision[] = $derived.by(() =>
    this.#getSettings().experimentalFeatures?.obstacles
      ? findCollisions(this.#project.doc, this.prediction.timeline)
      : [],
  );

  constructor(
    project: ProjectStore,
    overlays: Overlays,
    getSettings: () => Settings,
  ) {
    this.#project = project;
    this.#overlays = overlays;
    this.#getSettings = getSettings;
    this.#controller = createAnimationController(
      this.duration,
      (percent) => (this.percent = percent),
      () => (this.playing = false),
    );
    $effect(() => this.#controller.setDuration(this.duration));
    $effect(() => this.#controller.setLoop(this.loop));
    $effect(() => () => this.#controller.pause());
  }

  play() {
    this.#controller.play();
    this.playing = true;
  }

  pause() {
    this.#controller.pause();
    this.playing = false;
  }

  toggle() {
    if (this.playing) this.pause();
    else this.play();
  }

  seek(percent: number) {
    this.#controller.seekToPercent(percent);
  }

  /** Put the robot at the end of path `lineId`'s drive, if it is driven. */
  seekToEndOf(lineId: string) {
    const event = this.prediction.timeline.find(
      (entry) => entry.type === "travel" && entry.lineId === lineId,
    );
    if (!event || this.duration <= 0) return;
    this.seek((event.endTime / this.duration) * 100);
  }

  /**
   * Put the robot at Bézier parameter `t` (0 to 1) of the segment it is
   * driving now. Does nothing while it waits.
   */
  seekToSegmentParameter(t: number) {
    const timeline = this.prediction.timeline;
    const seconds = this.seconds;
    const event =
      timeline.find(
        (entry) => seconds >= entry.startTime && seconds <= entry.endTime,
      ) ?? timeline[timeline.length - 1];
    if (!event || event.type !== "travel" || this.duration <= 0) return;
    const target = Math.min(Math.max(t, 0), 1);
    const { startPoint, lines } = this.#project.doc;
    const settings = this.#getSettings();
    const tAt = (time: number) =>
      robotPoseAt(time, timeline, startPoint, lines, settings).t ?? 0;
    // t rises along the drive, so bisect the drive's time for it.
    let low = event.startTime;
    let high = event.endTime;
    for (let i = 0; i < 40; i++) {
      const mid = (low + high) / 2;
      if (tAt(mid) < target) low = mid;
      else high = mid;
    }
    this.seek((high / this.duration) * 100);
  }

  reset() {
    this.#controller.reset();
    this.playing = false;
  }
}

const CONTEXT_KEY = Symbol("playback");

export function providePlayback(playback: Playback) {
  setContext(CONTEXT_KEY, playback);
}

export function usePlayback(): Playback {
  return getContext<Playback>(CONTEXT_KEY);
}
