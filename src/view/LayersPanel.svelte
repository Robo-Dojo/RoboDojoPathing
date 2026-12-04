<script lang="ts">
  import { tick } from "svelte";
  import { Eye, EyeOff, PanelLeft, Plus, RotateCcw } from "@lucide/svelte";
  import type { Settings } from "../types";
  import { getDefaultShapes } from "../config/defaults";
  import {
    frameCoord,
    headingFromFrame,
    headingToFrame,
    patchFromFrame,
    type FrameAxis,
  } from "../model/frame";
  import {
    endHeadingLockedReason,
    setEndHeading,
    setStartHeading,
    startHeadingLockedReason,
  } from "../model/startPose";
  import { updatePoint } from "../model/commands";
  import { createTriangle } from "../utils";
  import {
    atomicSegments,
    flattenToAtomicSegments,
  } from "../utils/pathTraversal";
  import { optimizeBlocker } from "../lib/optimizer/optimizer";
  import { setShapes } from "../model/commands";
  import { useEditor } from "../state/editor.svelte";
  import { useProject } from "../state/project.svelte";
  import { usePlayback } from "../state/playback.svelte";
  import type { Overlays } from "../state/overlays.svelte";
  import IconButton from "../lib/components/ui/IconButton.svelte";
  import PanelSection from "../lib/components/ui/PanelSection.svelte";
  import OptimizeButton from "../lib/components/OptimizeButton.svelte";
  import { surfaceClass } from "../lib/components/ui/styles";
  import PathTree from "./layers/PathTree.svelte";
  import ObstacleList from "./layers/ObstacleList.svelte";
  import OverlayList from "./layers/OverlayList.svelte";

  interface Props {
    settings: Settings;
    overlays: Overlays;
    hidden?: boolean;
    onHide: () => void;
    onToggleObstacles: () => void;
  }

  let {
    settings,
    overlays,
    hidden = false,
    onHide,
    onToggleObstacles,
  }: Props = $props();

  const project = useProject();
  const editor = useEditor();
  const playback = usePlayback();

  /**
   * The point the robot stands on, which its X, Y and heading inputs edit:
   * the start pose, or the end of the path it has just driven. Null while it
   * is partway along a path.
   */
  type Anchor = { kind: "start" } | { kind: "end"; lineId: string };
  const ON_POINT = 0.02; // inches

  let anchor: Anchor | null = $derived.by(() => {
    const pose = playback.robotPose;
    const doc = project.doc;
    const near = (point: { x: number; y: number }) =>
      Math.hypot(point.x - pose.x, point.y - pose.y) < ON_POINT;
    if (playback.seconds <= 0 && near(doc.startPoint)) return { kind: "start" };
    const ends = flattenToAtomicSegments(doc.startPoint, doc.lines);
    // The path being driven (or just driven) first, then any other.
    const timeline = playback.prediction.timeline;
    const event = timeline.find(
      (entry) =>
        playback.seconds >= entry.startTime &&
        playback.seconds <= entry.endTime,
    );
    const ordered = event?.lineId
      ? [
          ...ends.filter((entry) => entry.line.id === event.lineId),
          ...ends.filter((entry) => entry.line.id !== event.lineId),
        ]
      : ends;
    const hit = ordered.find((entry) => near(entry.line.endPoint));
    if (hit && (pose.t === null || pose.t > 0.5)) {
      return { kind: "end", lineId: hit.line.id };
    }
    if (near(doc.startPoint)) return { kind: "start" };
    if (hit) return { kind: "end", lineId: hit.line.id };
    return null;
  });

  let anchorLocked = $derived.by(() => {
    if (!anchor) return true;
    if (anchor.kind === "start") return !!project.doc.startPoint.locked;
    const id = anchor.lineId;
    const segment = atomicSegments(project.doc.lines).find(
      (line) => line.id === id,
    );
    return !segment || !!segment.locked || !!segment.endPoint.locked;
  });

  let headingReason = $derived.by(() => {
    if (!anchor) return null;
    return anchor.kind === "start"
      ? startHeadingLockedReason(project.doc)
      : endHeadingLockedReason(project.doc, anchor.lineId);
  });

  const MID_PATH =
    "The robot is partway along a path. Move it to the start or to the end of a path to edit its position and heading.";

  /** Keep the robot standing on the point it was moved to. */
  async function stayOn(target: Anchor) {
    await tick();
    if (target.kind === "start") playback.seek(0);
    else playback.seekToEndOf(target.lineId);
  }

  function setCoordinate(axis: FrameAxis, input: HTMLInputElement) {
    const value = parseFloat(input.value);
    const target = anchor;
    if (Number.isNaN(value) || !target || anchorLocked) return;
    const patch = patchFromFrame(axis, value);
    project.apply(
      updatePoint(
        target.kind === "start"
          ? { kind: "start" }
          : { kind: "path", lineId: target.lineId, index: 0 },
        patch,
      ),
      {
        coalesce: `robot.${target.kind === "start" ? "start" : target.lineId}.${axis}`,
      },
    );
    void stayOn(target);
  }

  function setHeading(input: HTMLInputElement) {
    const value = parseFloat(input.value);
    const target = anchor;
    if (Number.isNaN(value) || !target || anchorLocked || headingReason) return;
    const degrees = headingFromFrame(value);
    project.apply(
      target.kind === "start"
        ? setStartHeading(degrees)
        : setEndHeading(target.lineId, degrees),
      {
        coalesce: `robot.${target.kind === "start" ? "start" : target.lineId}.heading`,
      },
    );
    void stayOn(target);
  }

  function setT(input: HTMLInputElement) {
    const value = parseFloat(input.value);
    if (Number.isNaN(value)) return;
    playback.pause();
    playback.seekToSegmentParameter(value);
  }

  const readoutInputClass =
    "w-full min-w-0 bg-transparent font-mono text-sm text-heading tabular-nums outline-none [appearance:textfield] disabled:cursor-not-allowed disabled:text-body [&::-webkit-inner-spin-button]:appearance-none";

  let overlaysOpen = $state(false);
  let obstaclesOn = $derived(Boolean(settings.experimentalFeatures?.obstacles));
  let canOptimize = $derived(
    flattenToAtomicSegments(project.doc.startPoint, project.doc.lines).some(
      (segment) => !optimizeBlocker(segment, settings),
    ),
  );

  function addObstacle() {
    const shape = createTriangle();
    project.apply(setShapes([...project.doc.shapes, shape]));
    editor.selectShape(shape.id);
  }

  function resetObstacles() {
    project.apply(setShapes(getDefaultShapes(settings.fieldMap)));
  }
</script>

<aside
  class={[
    surfaceClass,
    "flex min-h-0 flex-col gap-1 overflow-hidden p-2",
    hidden && "pointer-events-none invisible",
  ]}
  aria-label="Layers"
>
  <div class="flex items-center justify-between px-1 pb-1">
    <h2 class="text-sm font-semibold text-heading">Layers</h2>
    <IconButton label="Hide layers" size="sm" onclick={onHide}>
      <PanelLeft />
    </IconButton>
  </div>

  <div class="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto">
    <PanelSection
      title="Paths"
      count={atomicSegments(project.doc.lines).length}
    >
      {#snippet actions()}
        <OptimizeButton
          label={canOptimize
            ? "Optimize all paths"
            : "No path the optimizer can take"}
          size="sm"
          disabled={!canOptimize}
          onclick={() => editor.optimizeAll(settings)}
        />
        <IconButton label="Add path" size="sm" onclick={() => editor.addPath()}>
          <Plus />
        </IconButton>
      {/snippet}
      <PathTree />
    </PanelSection>

    <PanelSection
      title="Obstacles"
      count={obstaclesOn ? project.doc.shapes.length : undefined}
    >
      {#snippet actions()}
        {#if obstaclesOn}
          <IconButton label="Add obstacle" size="sm" onclick={addObstacle}>
            <Plus />
          </IconButton>
        {/if}
        <!-- Last, so it stays put when the buttons beside it appear. -->
        <IconButton
          label={obstaclesOn ? "Turn obstacles off" : "Turn obstacles on"}
          size="sm"
          active={obstaclesOn}
          onclick={onToggleObstacles}
        >
          {#if obstaclesOn}<Eye />{:else}<EyeOff />{/if}
        </IconButton>
      {/snippet}
      {#if obstaclesOn}
        <ObstacleList />
        <button
          type="button"
          class="mt-1 flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-body transition hover:bg-body/10 hover:text-heading [&_svg]:size-3.5"
          onclick={resetObstacles}
        >
          <RotateCcw />
          Reset to field default
        </button>
      {/if}
    </PanelSection>

    <PanelSection
      title="Overlays"
      count={overlays.items.length || undefined}
      bind:open={overlaysOpen}
    >
      <OverlayList {overlays} />
    </PanelSection>

    <PanelSection title="Robot">
      {@const pose = playback.robotPose}
      {@const positionLocked = !anchor || anchorLocked}
      {@const positionTitle = !anchor
        ? MID_PATH
        : anchorLocked
          ? "This point is locked."
          : anchor.kind === "start"
            ? "Moves the start."
            : "Moves the end of this path."}
      <div class="grid grid-cols-2 gap-1.5 px-1" aria-label="Drivetrain pose">
        {#each ["x", "y"] as const as axis (axis)}
          <label
            class="flex flex-col gap-0.5 rounded-lg border border-border bg-base/60 px-2.5 py-1.5 focus-within:border-primary/60"
            title={positionTitle}
          >
            <span
              class="text-[10px] font-medium tracking-wide text-body uppercase"
            >
              {axis}
            </span>
            <span class="flex items-baseline gap-1">
              <input
                class={readoutInputClass}
                type="number"
                step="0.1"
                aria-label={`Robot ${axis.toUpperCase()} (cm)`}
                value={frameCoord(pose, axis, 1)}
                disabled={positionLocked}
                oninput={(event) => setCoordinate(axis, event.currentTarget)}
              />
              <span class="text-[10px] text-body">cm</span>
            </span>
          </label>
        {/each}
        <label
          class="flex flex-col gap-0.5 rounded-lg border border-border bg-base/60 px-2.5 py-1.5 focus-within:border-primary/60"
          title={!anchor
            ? MID_PATH
            : anchorLocked
              ? "This point is locked."
              : (headingReason ?? "0 faces right, 90 up the field, -90 down.")}
        >
          <span
            class="text-[10px] font-medium tracking-wide text-body uppercase"
          >
            Heading
          </span>
          <span class="flex items-baseline gap-1">
            <input
              class={readoutInputClass}
              type="number"
              step="1"
              min="-180"
              max="180"
              aria-label="Robot heading (degrees)"
              value={Number(headingToFrame(pose.heading).toFixed(1))}
              disabled={positionLocked || headingReason !== null}
              oninput={(event) => setHeading(event.currentTarget)}
            />
            <span class="text-[10px] text-body">°</span>
          </span>
        </label>
        <label
          class="flex flex-col gap-0.5 rounded-lg border border-border bg-base/60 px-2.5 py-1.5 focus-within:border-primary/60"
          title={pose.t === null
            ? "The robot is waiting, not driving a path."
            : "Where the robot is along this path segment: 0 at its start, 1 at its end. Type to move it there."}
        >
          <span
            class="text-[10px] font-medium tracking-wide text-body uppercase"
          >
            t
          </span>
          <input
            class={readoutInputClass}
            type="number"
            step="0.01"
            min="0"
            max="1"
            aria-label="Progress along the path segment"
            value={pose.t === null ? "" : Number(pose.t.toFixed(3))}
            placeholder="–"
            disabled={pose.t === null}
            oninput={(event) => setT(event.currentTarget)}
          />
        </label>
      </div>
      <!-- The padding widens the hover target beyond the thin bar. -->
      <div
        class="mx-1 mt-0.5 cursor-help py-1.5"
        role="progressbar"
        title="t: how far the robot is along the current path segment, from 0 (start) to 1 (end)"
        aria-label="Progress along the current segment"
        aria-valuemin={0}
        aria-valuemax={1}
        aria-valuenow={pose.t ?? 0}
      >
        <div class="h-1 overflow-hidden rounded-full bg-border">
          <div
            class="h-full rounded-full bg-primary"
            style={`width: ${(pose.t ?? 0) * 100}%`}
          ></div>
        </div>
      </div>
    </PanelSection>
  </div>
</aside>
