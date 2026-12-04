# RoboDojo robots

Every robot the visualizer can drive lives here, one folder per robot. The
visualizer finds them on its own: add a folder and it shows up in the robot
list in the middle of the top bar (while `pnpm dev` runs it appears straight
away; a production build picks up the folders present when it is built).

## Adding a robot

1. Copy a robot's folder, e.g. `robodojo-biobuzz-v1/`, to a new name such as
   `robodojo-biobuzz-v2/`. The folder name is the robot's id; use lowercase
   letters, digits and dashes.
2. Replace `robot.png` with a top view of the new robot, **front pointing to
   the right**, cropped to the robot. PNG with a transparent background looks
   best; `.jpg`, `.webp` and `.svg` work too.
3. Edit `robot.json`.

## robot.json

| Key                 | Unit    | Meaning                                     |
| ------------------- | ------- | ------------------------------------------- |
| `name`              |         | Shown in the list. Required.                |
| `description`       |         | One line shown under the name.              |
| `image`             |         | Image file in this folder.                  |
| `length`            | cm      | Front to back, along the heading. Required. |
| `width`             | cm      | Side to side. Required.                     |
| `drivetrainOffsetX` | cm      | Drivetrain center ahead of the body center. |
| `drivetrainOffsetY` | cm      | Drivetrain center left of the body center.  |
| `safetyMargin`      | cm      | Buffer kept around obstacles.               |
| `forwardVelocity`   | cm/s    | Top speed driving forward.                  |
| `strafeVelocity`    | cm/s    | Top speed strafing.                         |
| `maxAcceleration`   | cm/s²   |                                             |
| `maxDeceleration`   | cm/s²   |                                             |
| `turnRate`          | π rad/s | 1 is half a turn per second.                |
| `friction`          |         | Friction coefficient.                       |

Keys left out take the visualizer's defaults.
