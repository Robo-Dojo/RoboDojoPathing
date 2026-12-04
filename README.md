# RoboDojo #23205 Pathing

The path planner of FTC team **RoboDojo #23205**: draw autonomous paths on the
field, watch the robot drive them, and export them for our robot.

**RoboDojo #23205 × Pedro Pathing.** Built on the
[Pedro Pathing Visualizer](https://github.com/Pedro-Pathing/Visualizer)
(Apache 2.0; see `LICENSE` and `NOTICE`). Thanks to #16166 Watt's Up for the
original visualizer.

## Features

- **Metric everywhere.** Coordinates, robot size, speeds, the grid, the ruler
  and every export are in centimeters. Headings can be typed in degrees or
  radians.
- **Coordinates:** origin (0, 0) in the bottom-left corner, X to the right,
  Y up the field. Headings: 0° faces right, 90° up the field, -90° down.
- **Robot size** in cm (length along the heading, width side to side), in the
  inspector's Robot section. The default is our robot: 44.6 × 35.6 cm.
- **Start:** the robot starts flush in the bottom-left corner facing up (90°) on every new project and every fresh load. Your last session is reopened only if you edited it or opened a file.
  The Start section sets the start heading, and its **Place robot** grid puts
  the robot flush in any corner, against the middle of a wall, or in the
  center, using its size and heading.
- **BIOBUZZ field** (2026-27) with its obstacles, plus earlier seasons.
- **Exports**, all in cm: **Waypoint Trajectory (RoboDojo)** (first in the
  Export menu), Java, Kotlin, sequential command and points array.
- Files saved by our previous visualizer (format 1.x, in cm) are converted
  when opened.

## Running it

Windows: double-click `start.bat` (stop it with `stop.bat`). Linux or Mac:
`./start.sh`. Or by hand:

```
pnpm install
pnpm dev
```

`pnpm test` runs the tests, `pnpm check` the type checks, `pnpm lint` the
linter and `pnpm build` a production build.
