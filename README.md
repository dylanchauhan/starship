# Starship Flight 15

[Explore in 3D · Watch in 4K](https://dylanchauhan.github.io/starship/)

[![Starship Flight 15 homepage with Ship 42 at the catch tower](homepage.jpg)](https://dylanchauhan.github.io/starship/)

<details>
<summary>Keybinds</summary>

| Key | Action |
| --- | --- |
| 1 / 2 / 3 / 4 | Film / Orbit / Tower / Ride Arm |
| Click | Lock or unlock the camera |
| Space | Play or pause |
| M | Mute or unmute |
| ← / → | Skip 5 seconds |
| C | Catch |
| R | Restart |
| Esc | Close panel or exit |

Outside Film, move the pointer or drag to look around. Scroll or pinch to zoom.

</details>

<details>
<summary>Web build & rendering</summary>

The [web player](https://github.com/dylanchauhan/starship/tree/gh-pages) uses Three.js and WebGL 2. From a fresh clone of `main`, run the following and open [localhost:8000](http://localhost:8000).

```sh
mkdir -p player
git archive origin/gh-pages | tar -x -C player
python3 -m http.server 8000 --bind 127.0.0.1 --directory player
```

The 33-second film uses the same scene and Film camera at 3840 × 2160, 60 fps. Flight data is simulated. [Terrain sources](https://dylanchauhan.github.io/starship/imagery.txt) include USGS aerial imagery and modified Copernicus Sentinel data 2026.

To render on Apple silicon with FFmpeg installed, stop the web server and run the commands below. Open [the renderer](http://127.0.0.1:49165/produce) and keep the tab open until it says **Complete**.

```sh
mv -n player/Flight15-Starbase.mp4 player/original.mp4
python3 render/encode.py
```

Stop the renderer and run `python3 render/verify.py` to check all 1,980 frames.

</details>
