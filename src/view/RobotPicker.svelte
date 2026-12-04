<script lang="ts">
  import { Bot, Check, ChevronDown, FolderOpen } from "@lucide/svelte";
  import { updateRobot } from "../model/commands";
  import { cm } from "../config/units";
  import {
    ROBOTS,
    matchingProfile,
    robotImageKey,
    type RobotProfile,
  } from "../robots/catalog";
  import { useProject } from "../state/project.svelte";
  import type { Prefs } from "../state/prefs.svelte";
  import { showToast } from "../lib/toast";

  interface Props {
    prefs: Prefs;
  }

  let { prefs }: Props = $props();

  const project = useProject();
  let open = $state(false);
  let root = $state<HTMLElement>();

  /** The robot the project drives, if its numbers match one in the folder. */
  let current = $derived(matchingProfile(project.doc.robot));

  const size = (profile: RobotProfile) =>
    `${cm(profile.robot.rLength, 1)} × ${cm(profile.robot.rWidth, 1)} cm`;

  function choose(profile: RobotProfile) {
    open = false;
    project.apply(updateRobot(profile.robot));
    prefs.value = {
      ...prefs.value,
      robotImage: robotImageKey(profile) ?? "/robot.png",
    };
    showToast(`Robot: ${profile.name}`, "success");
  }

  function onWindowPointerDown(event: PointerEvent) {
    if (open && !root?.contains(event.target as Node)) open = false;
  }
</script>

<svelte:window
  onpointerdown={onWindowPointerDown}
  onkeydown={(event) => {
    if (open && event.key === "Escape") open = false;
  }}
/>

<div class="relative" bind:this={root}>
  <button
    type="button"
    class="flex max-w-80 items-center gap-2 rounded-lg border border-border bg-base/60 py-1 pr-2 pl-1 text-sm transition outline-none hover:border-primary/50 focus-visible:ring-2 focus-visible:ring-primary/40"
    aria-haspopup="listbox"
    aria-expanded={open}
    title="Choose the robot. Robots live in the robots folder."
    onclick={() => (open = !open)}
  >
    {#if current?.imageUrl}
      <img
        src={current.imageUrl}
        alt=""
        class="size-7 rounded bg-white/5 object-contain"
        draggable="false"
      />
    {:else}
      <span
        class="flex size-7 items-center justify-center rounded bg-white/5 text-body"
      >
        <Bot class="size-4" />
      </span>
    {/if}
    <span class="flex min-w-0 flex-col items-start leading-tight">
      <span class="truncate font-semibold text-heading">
        {current?.name ?? "Custom robot"}
      </span>
      <span class="font-mono text-[10px] text-body">
        {cm(project.doc.robot.rLength, 1)} × {cm(project.doc.robot.rWidth, 1)} cm
      </span>
    </span>
    <ChevronDown class="size-4 shrink-0 text-body" />
  </button>

  {#if open}
    <div
      class="absolute top-full left-1/2 z-110 mt-2 w-80 -translate-x-1/2 rounded-xl border border-border bg-surface p-1.5 shadow-xl"
      role="listbox"
      aria-label="Robots"
    >
      {#each ROBOTS as profile (profile.id)}
        {@const selected = current?.id === profile.id}
        <button
          type="button"
          role="option"
          aria-selected={selected}
          class={[
            "flex w-full items-center gap-3 rounded-lg p-2 text-left transition outline-none hover:bg-primary/10 focus-visible:bg-primary/10",
            selected && "bg-primary/15",
          ]}
          onclick={() => choose(profile)}
        >
          {#if profile.imageUrl}
            <img
              src={profile.imageUrl}
              alt=""
              class="size-12 shrink-0 rounded-md bg-white/5 object-contain"
              draggable="false"
            />
          {:else}
            <span
              class="flex size-12 shrink-0 items-center justify-center rounded-md bg-white/5 text-body"
            >
              <Bot class="size-5" />
            </span>
          {/if}
          <span class="flex min-w-0 flex-1 flex-col">
            <span class="truncate text-sm font-semibold text-heading">
              {profile.name}
            </span>
            <span class="font-mono text-[11px] text-body">{size(profile)}</span>
            {#if profile.description}
              <span class="truncate text-xs text-body">
                {profile.description}
              </span>
            {/if}
          </span>
          {#if selected}<Check class="size-4 shrink-0 text-primary" />{/if}
        </button>
      {:else}
        <p class="p-2 text-xs text-body">No robots in the robots folder yet.</p>
      {/each}
      <p
        class="mt-1 flex items-start gap-1.5 border-t border-border px-2 pt-2 pb-1 text-[11px] text-body"
      >
        <FolderOpen class="mt-px size-3.5 shrink-0" />
        <span>
          Add a robot: copy a folder in <code class="font-mono">robots/</code>
          and edit its <code class="font-mono">robot.json</code> and image. It shows
          up here by itself.
        </span>
      </p>
    </div>
  {/if}
</div>
