# SpaceX's Starship Flight 15

The second edition follows an orbital ship back to Starbase through a flip, burn and tower catch. The film runs 33 seconds at 3840 × 2160 and 60 fps.

![Flight 15 camera sequence](frames.jpg)

## Watch and explore

On an Apple silicon Mac with Python 3, Xcode Command Line Tools and Blender 5.3 installed in Applications, run the commands below from the repository root. The Cycles export generates the Blender file and lighting views. A prebuilt app can run independently.

```sh
python3 -m venv .venv
source .venv/bin/activate
python3 -m pip install numpy imageio-ffmpeg
python3 sound.py
bash build.sh
EXPORT_SCENE=1 ./Flight
/Applications/Blender.app/Contents/MacOS/Blender -b -P cycles.py
bash package.sh
open "Flight 15 II.app"
```

| Key | Camera |
| --- | --- |
| 1 | Edited sequence |
| 2 | Orbit Ship 42. Drag to rotate and scroll to change distance |
| 3 | Upper tower lookout at 141.65 m |
| 4 | Ride the moving south catch arm at 128.66 m |
| F | Switch free flight on or return to the edited cameras |
| W, A, S, D and E, Q | Move horizontally and vertically in free flight. Hold Shift for speed |
| T | Follow the ship in free flight |
| H | Hide or show the instrument panel |
| Space, left and right arrows | Pause or seek by one second |
| R, M, Escape | Restart, mute or close |

The tower views follow the vehicle. Drag to offset the view and scroll to zoom. To start with the catch, pause, seek to T+22:32:30 and press 4, then resume. Press 3 to see the approach from above.

## Production

The [SpaceX Flight 15 timeline](https://www.spacex.com/launches/starship-flight-15) lists landing burn start at T+22:32:16 and shutdown and catch at T+22:32:34. The edit begins six seconds before ignition. The three vehicle and tower references and the two broadcast screenshots guided the design. The readouts are estimates. Speed follows the modeled center trajectory, altitude follows a nominal engine datum and G-force approximates vertical support and deceleration. No flight telemetry or webcast sound is embedded.

Open Ship42.blend for the editable Cycles animation. Its 1,980 frames have an animated camera, catch arms, tile courses, steel materials and three emissive engine proxies. The standalone Blender scene uses its own world and terrain materials. For an offline beauty render, raise samples as needed in Cycles and use Render Animation with a new output path.

Run `bash render.sh` for the hybrid movie. It uses 13 Cycles camera renders reprojected onto the moving mesh in Metal. The close tower view uses a 4K lighting image and the others use 1536 × 864 images. The movie renders geometry at 4K on every frame. The Metal pass handles clouds, animated exhaust, atmospheric effects and gauges. Interactive viewpoints use real-time shading to avoid stretching camera projections. The movie and replay use the generated stereo mix. Geometry, coastal terrain, material response, engine effects and kinematics are approximate. Lighting can shift between projection views.
