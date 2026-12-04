<script lang="ts">
  import { gridSize } from "../../../stores";
  import { FIELD_SEAM_COLOR } from "../../../config";
  import { fromCm, toCm } from "../../../config/units";
  import { activeField } from "../../../model/field";
  import type { Axis } from "../../../view/viewport";

  interface Props {
    x: Axis;
    y: Axis;
  }

  let { x, y }: Props = $props();

  let field = $derived(activeField());
  /** Grid spacing in centimeters. */
  let spacing = $derived(Math.max(1, $gridSize || 30));

  /**
   * Distances in inches from the origin (the bottom-left corner):
   * every `spacing` cm, plus the far edge. The grid is metric, so snapped
   * points read as round X and Y centimeters.
   */
  function distancesAlong(lengthInches: number): number[] {
    const lengthCm = toCm(lengthInches);
    const distances: number[] = [];
    for (let k = 0; k * spacing < lengthCm - 1e-6; k++) {
      distances.push(fromCm(k * spacing));
    }
    distances.push(lengthInches);
    return distances;
  }

  // X runs right (vertical lines), Y runs up the field (horizontal lines).
  let xDistances = $derived(distancesAlong(field.width));
  let yDistances = $derived(distancesAlong(field.height));

  // Adjust label frequency and size based on grid density
  let labelInterval = $derived(
    spacing <= 5 ? 6 : spacing <= 10 ? 3 : spacing <= 15 ? 2 : 1,
  );
  let labelFontSize = $derived(
    spacing <= 5 ? "text-[9px]" : spacing <= 15 ? "text-[10px]" : "text-xs",
  );

  const lineIndex = (distance: number) => Math.round(toCm(distance) / spacing);
  const isMajor = (distance: number) =>
    lineIndex(distance) % labelInterval === 0;

  function showsLabel(distance: number, edge: number): boolean {
    return isMajor(distance) || distance === 0 || distance === edge;
  }

  const formatLabel = (distance: number) => Number(toCm(distance).toFixed(1));
</script>

<svg class="absolute top-0 left-0 w-full h-full pointer-events-none z-20">
  <!-- Vertical lines: constant X -->
  {#each xDistances as distance (distance)}
    {@const major = isMajor(distance)}
    {@const position = distance}
    <line
      x1={x(position)}
      y1={y(0)}
      x2={x(position)}
      y2={y(field.height)}
      stroke={major ? FIELD_SEAM_COLOR : "#9ca3af"}
      stroke-width={major ? "1.5" : "0.5"}
      opacity="0.3"
    />
    {#if showsLabel(distance, field.width)}
      <text
        x={x(position)}
        y={y(0) + 15}
        class="field-label {labelFontSize}"
        text-anchor="middle"
      >
        {formatLabel(distance)}
      </text>
    {/if}
  {/each}

  <!-- Horizontal lines: constant Y -->
  {#each yDistances as distance (distance)}
    {@const major = isMajor(distance)}
    <line
      x1={x(0)}
      y1={y(distance)}
      x2={x(field.width)}
      y2={y(distance)}
      stroke={major ? FIELD_SEAM_COLOR : "#9ca3af"}
      stroke-width={major ? "1.5" : "0.5"}
      opacity="0.3"
    />
    {#if showsLabel(distance, field.height)}
      <text
        x={x(0) - 5}
        y={y(distance) + 4}
        class="field-label {labelFontSize}"
        text-anchor="end"
      >
        {formatLabel(distance)}
      </text>
    {/if}
  {/each}
</svg>
