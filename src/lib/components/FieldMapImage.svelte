<script lang="ts">
  import type { FieldSpec } from "../../config/defaults";

  interface Props {
    src: string;
    fieldMapName: string | undefined;
    /** The floor the image shows; its overhang is cropped away. */
    field: FieldSpec;
    onSettled?: () => void;
  }

  let { src, fieldMapName, field, onSettled = () => {} }: Props = $props();

  const FALLBACK_FIELD_MAP = "/fields/decode.webp";
  // The parent clips to the floor; the image's edge tiles run under the walls.
  let left = $derived(`${(-field.imageOverhang / field.width) * 100}%`);
  let top = $derived(`${(-field.imageOverhang / field.height) * 100}%`);
  let width = $derived(
    `${((field.width + 2 * field.imageOverhang) / field.width) * 100}%`,
  );
  let height = $derived(
    `${((field.height + 2 * field.imageOverhang) / field.height) * 100}%`,
  );
</script>

<img
  {src}
  alt="Field"
  class="pointer-events-none absolute z-10 max-w-none select-none"
  style={`left: ${left}; top: ${top}; width: ${width}; height: ${height}; -webkit-user-drag: none;`}
  draggable="false"
  onload={onSettled}
  onerror={(event) => {
    console.error("Failed to load field map:", fieldMapName);
    onSettled();
    (event.currentTarget as HTMLImageElement).src = FALLBACK_FIELD_MAP;
  }}
/>
