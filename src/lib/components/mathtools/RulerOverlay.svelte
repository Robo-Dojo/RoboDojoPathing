<script lang="ts">
  import { formatCm } from "../../../config/units";
  import { activeField } from "../../../model/field";
  import { clampFieldPoint } from "../../../utils/math";
  import type { Axis } from "../../../view/viewport";

  interface Props {
    x: Axis;
    y: Axis;
    fieldElement: HTMLDivElement;
  }

  let { x, y, fieldElement }: Props = $props();

  // Starts across the middle of whichever field is shown.
  const field = activeField();
  let rulerStart = $state({ x: field.width * 0.15, y: field.height / 2 });
  let rulerEnd = $state({ x: field.width * 0.55, y: field.height / 2 });
  let dragging: "start" | "end" | null = null;

  let rulerLength = $derived(
    Math.hypot(rulerEnd.x - rulerStart.x, rulerEnd.y - rulerStart.y),
  );

  function handleMouseDown(event: MouseEvent, which: "start" | "end") {
    event.stopPropagation();
    dragging = which;
  }

  function handleMouseMove(event: MouseEvent) {
    if (!dragging) return;

    const rect = fieldElement.getBoundingClientRect();
    const point = clampFieldPoint({
      x: x.invert(event.clientX - rect.left),
      y: y.invert(event.clientY - rect.top),
    });

    if (dragging === "start") rulerStart = point;
    else rulerEnd = point;
  }

  function handleMouseUp() {
    dragging = null;
  }
</script>

<svelte:window onmousemove={handleMouseMove} onmouseup={handleMouseUp} />

<svg class="absolute top-0 left-0 w-full h-full z-40 pointer-events-none">
  <!-- Ruler line -->
  <line
    x1={x(rulerStart.x)}
    y1={y(rulerStart.y)}
    x2={x(rulerEnd.x)}
    y2={y(rulerEnd.y)}
    stroke="#3b82f6"
    stroke-width="3"
    class="pointer-events-none"
  />

  <!-- Start handle -->
  <circle
    cx={x(rulerStart.x)}
    cy={y(rulerStart.y)}
    r="8"
    fill="#3b82f6"
    class="cursor-move pointer-events-auto"
    role="button"
    tabindex="0"
    aria-label="Ruler start point"
    onmousedown={(e) => handleMouseDown(e, "start")}
  />

  <!-- End handle -->
  <circle
    cx={x(rulerEnd.x)}
    cy={y(rulerEnd.y)}
    r="8"
    fill="#3b82f6"
    class="cursor-move pointer-events-auto"
    role="button"
    tabindex="0"
    aria-label="Ruler end point"
    onmousedown={(e) => handleMouseDown(e, "end")}
  />

  <!-- Length label -->
  <text
    x={(x(rulerStart.x) + x(rulerEnd.x)) / 2}
    y={(y(rulerStart.y) + y(rulerEnd.y)) / 2 - 10}
    class="field-label pointer-events-none font-semibold"
    text-anchor="middle"
  >
    {formatCm(rulerLength)}
  </text>
</svg>
