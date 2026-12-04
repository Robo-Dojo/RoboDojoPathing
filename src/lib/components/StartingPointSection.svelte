<script lang="ts">
  import { Lock, LockOpen } from "@lucide/svelte";
  import type { StartPose } from "../../types";
  import { updateStartPoint } from "../../model/commands";
  import {
    placeStart,
    setStartHeading,
    startHeadingLockedReason,
    startHeadingOf,
    type PlacementCell,
  } from "../../model/startPose";
  import { useProject } from "../../state/project.svelte";
  import { activeField } from "../../model/field";
  import { angleUnit } from "../../stores";
  import { cm, degreesFromUnit, degreesToUnit } from "../../config/units";
  import {
    FRAME_DESCRIPTION,
    frameAxisLength,
    frameCoord,
    headingFromFrame,
    headingToFrame,
    patchFromFrame,
    type FrameAxis,
  } from "../../model/frame";
  import IconButton from "./ui/IconButton.svelte";
  import AngleUnitToggle from "./ui/AngleUnitToggle.svelte";
  import { fieldClass, labelClass } from "./ui/styles";

  const project = useProject();
  let startPoint = $derived(project.doc.startPoint);
  let field = $derived(activeField());
  /** The start heading (0° = right, 90° = up the field). */
  let headingDeg = $derived(headingToFrame(startHeadingOf(project.doc)));
  let headingLockedReason = $derived(startHeadingLockedReason(project.doc));

  function update(patch: Partial<StartPose>, field?: string) {
    project.apply(updateStartPoint(patch), {
      coalesce: field && `start.${field}`,
    });
  }

  function setHeading(input: HTMLInputElement) {
    const value = parseFloat(input.value);
    if (Number.isNaN(value)) return;
    const frameDegrees = degreesFromUnit(value, $angleUnit);
    project.apply(setStartHeading(headingFromFrame(frameDegrees)), {
      coalesce: "start.heading",
    });
  }

  /** Typed RoboDojo-frame centimeters onto the start pose. */
  function setCoordinate(axis: FrameAxis, input: HTMLInputElement) {
    const value = parseFloat(input.value);
    if (Number.isNaN(value)) return;
    update(patchFromFrame(axis, value, field), axis);
  }

  const CELLS: {
    label: string;
    title: string;
    column: PlacementCell;
    row: PlacementCell;
  }[] = [
    { label: "↖", title: "Top-left corner", column: 0, row: 0 },
    { label: "↑", title: "Middle of the top wall", column: 1, row: 0 },
    { label: "↗", title: "Top-right corner", column: 2, row: 0 },
    { label: "←", title: "Middle of the left wall", column: 0, row: 1 },
    { label: "·", title: "Center of the field", column: 1, row: 1 },
    { label: "→", title: "Middle of the right wall", column: 2, row: 1 },
    { label: "↙", title: "Bottom-left corner", column: 0, row: 2 },
    { label: "↓", title: "Middle of the bottom wall", column: 1, row: 2 },
    { label: "↘", title: "Bottom-right corner", column: 2, row: 2 },
  ];
</script>

<div class="grid grid-cols-[1fr_1fr_auto] items-end gap-2 px-1">
  <label class="col-span-2 flex flex-col gap-1">
    <span class={labelClass}>Name</span>
    <input
      class={fieldClass}
      value={startPoint.name ?? ""}
      placeholder="start"
      disabled={startPoint.locked}
      oninput={(event) => update({ name: event.currentTarget.value }, "name")}
    />
  </label>
  <IconButton
    label={startPoint.locked ? "Unlock the start" : "Lock the start"}
    active={startPoint.locked}
    onclick={() => update({ locked: !startPoint.locked })}
  >
    {#if startPoint.locked}<Lock />{:else}<LockOpen />{/if}
  </IconButton>

  {#each ["x", "y"] as const as axis (axis)}
    <label class="flex flex-col gap-1">
      <span class={labelClass} title={FRAME_DESCRIPTION}>
        {axis.toUpperCase()} (cm)
      </span>
      <input
        class={[fieldClass, "font-mono"]}
        type="number"
        min="0"
        max={cm(frameAxisLength(axis, field))}
        step="0.1"
        value={frameCoord(startPoint, axis, 2, field)}
        disabled={startPoint.locked}
        oninput={(event) => setCoordinate(axis, event.currentTarget)}
      />
    </label>
  {/each}
  <span></span>

  <label class="col-span-2 flex flex-col gap-1">
    <span class="flex items-center gap-2 {labelClass}">
      Heading ({$angleUnit})
      <AngleUnitToggle />
    </span>
    <input
      class={[fieldClass, "font-mono"]}
      type="number"
      step={$angleUnit === "rad" ? 0.01 : 1}
      value={degreesToUnit(headingDeg, $angleUnit)}
      disabled={startPoint.locked || headingLockedReason !== null}
      title={headingLockedReason ??
        "The heading the robot starts with: 0 faces right, 90 up the field, -90 down. The first path starts with it too."}
      oninput={(event) => setHeading(event.currentTarget)}
    />
  </label>
  <span></span>

  <div class="col-span-3 flex flex-col gap-1.5 pt-1">
    <div class="flex items-baseline justify-between gap-2">
      <span class={labelClass}>Place robot</span>
      <span class="font-mono text-[10px] text-body">
        {cm(field.width, 1)} × {cm(field.height, 1)} cm field
      </span>
    </div>
    <div class="flex items-start gap-3">
      <div
        class="grid w-fit shrink-0 grid-cols-3 gap-1"
        role="group"
        aria-label="Place the robot against the walls"
      >
        {#each CELLS as cell (cell.title)}
          <button
            type="button"
            class="flex size-8 items-center justify-center rounded-md border border-border bg-base text-sm font-semibold text-body transition outline-none hover:border-primary/50 hover:bg-primary/15 hover:text-primary focus-visible:ring-2 focus-visible:ring-primary/40 disabled:cursor-not-allowed disabled:opacity-40"
            title={`Place the robot: ${cell.title.toLowerCase()}`}
            aria-label={`Place the robot: ${cell.title.toLowerCase()}`}
            disabled={startPoint.locked}
            onclick={() =>
              project.apply(placeStart(cell.column, cell.row, field))}
          >
            {cell.label}
          </button>
        {/each}
      </div>
      <p class="text-xs text-body">
        Puts the robot flush against the walls (or centered), using its size and
        the start heading.
      </p>
    </div>
  </div>
</div>
