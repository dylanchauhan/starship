# Ship 42 · Flight 15

A 33-second cinematic reconstruction of the November 14, 2026 catch at Starbase. Built for Apple silicon with C++, Metal, AppKit and AVFoundation. All meshes, materials, camera moves and sounds are generated locally. The replay and film share a scene and timeline.

![Descent, landing burn and catch](frames.jpg)

## Run the replay

On a Mac with Xcode Command Line Tools, Python 3 and Metal, run these commands from the repository root.

```sh
python3 -m venv .venv
source .venv/bin/activate
python3 -m pip install numpy imageio-ffmpeg
python3 sound.py
bash package.sh
open "Flight 15.app"
```

| Control | Action |
| --- | --- |
| Space | Pause or resume |
| Left / right arrow | Seek by one second |
| F | Switch between free flight and the film cameras |
| Drag | Look around |
| W / S, A / D | Fly forward or back, strafe left or right |
| E / Q | Rise or descend |
| Shift | Fly faster |
| Scroll | Dolly along view direction |
| T | Follow the ship's translation while keeping independent camera control |
| R | Restart the edited sequence |
| M | Mute or unmute |
| Escape | Quit |

Pause near 24 seconds, drag to aim at a catch pin, then use W and S to inspect the arm. The sequence loops automatically.

## Export

After the build steps above, run `bash render.sh` in the same environment. This writes Flight15.mp4 with 1,980 frames at 3840 × 2160, 60 fps, HEVC and stereo AAC. The encoder requires VideoToolbox. The raw renderer also accepts width, start time, frame count and an optional time step in seconds. It writes BGRA frames to stdout.

## Scene notes

The three supplied reference stills guided the proportions, tower placement, dark heat shield and overcast coastal light. The [flight timeline](https://marsprogress.com/starship/flight-15/) provides mission context. No reference photography or webcast sound is embedded.

The edit starts in horizontal descent, with ignition at 9.15 seconds, flip recovery around 15 seconds, arm closure from 20 seconds, pin contact at 24 seconds and a closing aerial view at 28 seconds. The trajectory, dimensions, environment and camera paths are estimates. Motion follows a scripted curve in meters. The app permits camera control and replay, with no flight dynamics solver or live vehicle controls.

The renderer uses procedural tile shading, an approximate steel environment reflection, layered atmospheric noise, screen-space occlusion, motion blur and an analytic plume. The landscape is illustrative. Audio is synthesized from filtered noise, low-frequency transients and damped resonances. This is an independent visualization with visible computer-generated elements.
