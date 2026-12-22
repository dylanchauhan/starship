# [SpaceX Starship Flight 15](https://dylanchauhan.github.io/starship/)

<details>
<summary>Controls</summary>

| Key | Action |
| --- | --- |
| 1 · 2 · 3 · 4 | Film · Orbit · Rocket · Ride Arm |
| Click | Lock or unlock the camera |
| Space | Play or pause |
| M | Mute or unmute |
| ← · → | Skip 5 seconds |
| C | Catch |
| R | Restart |
| Esc | Close or exit |

Outside Film, move the pointer or drag to look around. Scroll or pinch to zoom.

</details>

<details>
<summary>Render on Mac</summary>

From a fresh clone on Apple silicon with Python 3 and FFmpeg installed, run

```sh
mkdir player
git archive origin/gh-pages | tar -x -C player
mv player/Flight15-Nose.mp4 player/original.mp4
python3 render/encode.py
```

Open [the renderer](http://127.0.0.1:49165/produce) in Chrome and keep the tab open until it says **Complete**. Stop the server with Control-C, then run `python3 render/verify.py` to check all 1,980 frames of the 4K 60 fps film.

</details>
