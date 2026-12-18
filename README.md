# Starship Flight 15

[**Explore in 3D or watch in 4K**](https://dylanchauhan.github.io/starship/) · [ChatGPT Sites mirror](https://starship-flight-15.creamyblossom5.chatgpt.site/)

Follow Ship 42 through the final 33 seconds of descent. Orbit the ship, watch from the tower, or ride the moving catch arm. For a quick look at the catch, open **Explore in 3D**, press **4**, then **C**.

![Ship 42 approaching the tower in the simulated Flight 15 sequence](frames.jpg)

## Browser controls

Move the pointer to look around in Orbit, Tower or Ride Arm. On a touchscreen, drag instead. Scroll or pinch to zoom. Film follows the edited camera sequence.

| Key | Action |
| --- | --- |
| 1 / 2 / 3 / 4 | Film / Orbit / Tower / Ride Arm |
| Space | Play or pause |
| M | Mute or unmute |
| ← / → | Skip 5 seconds backward or forward |
| C | Catch |
| R | Restart |
| Esc | Close the controls panel or exit the player |

The [web player source](https://github.com/dylanchauhan/starship/tree/gh-pages) lives on the `gh-pages` branch. The desktop build and rendering tools are below.

## Build the Mac app

Use an Apple silicon Mac with Python 3, Xcode Command Line Tools and Blender 5.3 in `/Applications`. Run these commands from the repository root.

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

### Mac controls

| Key | Action |
| --- | --- |
| 1 | Edited sequence |
| 2 | Orbit Ship 42. Drag to rotate and scroll to change distance |
| 3 | Upper tower lookout at 141.65 m |
| 4 | Ride the moving south catch arm at 128.66 m |
| F | Switch free flight on or return to the edited cameras |
| W, A, S, D and E, Q | Move horizontally and vertically in free flight. Hold Shift for speed |
| T | Follow the ship in free flight |
| H | Hide or show the instrument panel |
| Space, left and right arrows | Play or pause, skip one second backward or forward |
| R, M, Escape | Restart, mute or close |

The tower views follow the vehicle. Drag to offset the view and scroll to zoom. To start with the catch, pause, seek to T+22:32:30 and press 4, then resume. Press 3 to see the approach from above.

## Rendering

**Blender scene.** The build generates `Ship42.blend` with 1,980 frames at 60 fps, animated cameras and arms, tile courses, steel materials and three emissive engine proxies. For a full Cycles render, set a new output path, adjust samples and choose **Render Animation**.

**4K cinematic.** Run `bash render.sh` for the hybrid render. Metal projects 13 Cycles lighting views onto the moving geometry. The close tower view uses a 4K lighting image and the others use 1536 × 864 images. Metal renders geometry at 4K each frame and adds clouds, exhaust, atmospheric effects and gauges. Lighting can shift between views. Interactive cameras use real-time shading.

## Reconstruction notes

The edit starts at T+22:32:10. The [Flight 15 timeline](https://www.spacex.com/launches/starship-flight-15) informed the landing burn and catch timing. The vehicle, tower, terrain and motion are approximations based on reference imagery.

The readouts are simulated. Speed follows the modeled trajectory, altitude uses an engine reference point and G-force estimates vertical support and deceleration. The cinematic and replay use generated stereo audio.
