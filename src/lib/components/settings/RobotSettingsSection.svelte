<script lang="ts">
  import type { RobotConfig, Settings } from "../../../types";
  import NumberField from "../ui/NumberField.svelte";
  import RobotImagePicker from "./RobotImagePicker.svelte";
  import { clampNumberInput } from "../../settings/numericSetting";
  import { updateRobot } from "../../../model/commands";
  import { cm, fromCm } from "../../../config/units";
  import { useProject } from "../../../state/project.svelte";

  interface Props {
    /** Display preferences: the robot image. */
    settings: Settings;
  }

  let { settings = $bindable() }: Props = $props();

  const project = useProject();
  let robot = $derived(project.doc.robot);

  /** Lengths are typed in centimeters and stored in inches. */
  function setLength(
    value: string,
    property: keyof RobotConfig,
    minCm?: number,
    maxCm?: number,
  ) {
    project.apply(
      updateRobot({
        [property]: fromCm(clampNumberInput(value, minCm, maxCm)),
      }),
      { coalesce: `robot.${property}` },
    );
  }
</script>

<div class="flex flex-col gap-3 px-1">
  <div class="grid grid-cols-2 gap-2">
    <NumberField
      id="robot-length"
      label="Length (cm)"
      description="Front to back, along the heading."
      value={cm(robot.rLength)}
      min={1}
      max={92}
      step={0.5}
      onInput={(v) => setLength(v, "rLength", 1, 92)}
    />
    <NumberField
      id="robot-width"
      label="Width (cm)"
      description="Side to side."
      value={cm(robot.rWidth)}
      min={1}
      max={92}
      step={0.5}
      onInput={(v) => setLength(v, "rWidth", 1, 92)}
    />
  </div>

  <div class="grid grid-cols-2 gap-2">
    <NumberField
      id="robot-pivot-forward"
      label="Drivetrain X offset (cm)"
      value={cm(robot.drivetrainOffsetX ?? 0)}
      step={0.1}
      onInput={(v) => setLength(v, "drivetrainOffsetX")}
    />
    <NumberField
      id="robot-pivot-left"
      label="Drivetrain Y offset (cm)"
      value={cm(robot.drivetrainOffsetY ?? 0)}
      step={0.1}
      onInput={(v) => setLength(v, "drivetrainOffsetY")}
    />
  </div>

  <NumberField
    id="safety-margin"
    label="Safety margin (cm)"
    description="Buffer kept around obstacles."
    value={cm(robot.safetyMargin)}
    min={0}
    max={61}
    step={0.5}
    onInput={(v) => setLength(v, "safetyMargin", 0, 61)}
  />

  <RobotImagePicker bind:settings />
</div>
