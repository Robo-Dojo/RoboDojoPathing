<script lang="ts">
  import { angleUnit } from "../../../stores";
</script>

<button
  type="button"
  class={[
    "rounded-md border px-1.5 py-0.5 font-mono text-[10px] leading-none transition outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
    $angleUnit === "rad"
      ? "border-primary/40 bg-primary/15 text-primary"
      : "border-border text-body hover:text-heading",
  ]}
  title="Switch headings between degrees and radians"
  aria-label={`Headings in ${$angleUnit === "rad" ? "radians" : "degrees"}; switch`}
  onclick={() => angleUnit.update((unit) => (unit === "deg" ? "rad" : "deg"))}
>
  {$angleUnit}
</button>
