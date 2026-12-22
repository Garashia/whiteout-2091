# Blender assets for WHITEOUT 2091

[Game and controls](../README.md) · [日本語](README.ja.md)

## Open the models

Download a Blender file from [editable](editable/). The images are packed into each document. If you unpack them, Blender uses the adjacent `textures/` directory. The browser loads the matching [GLBs](../web/assets/) with embedded textures.

| Blender document | What to inspect | Generator |
| --- | --- | --- |
| [architecture.blend](editable/architecture.blend) | Station frontage, clock hands, skylights, six Chikaho entrances, shops, projecting signs, snow and lit winter trees | [architecture.py](architecture.py), [district_atlas.py](district_atlas.py), [winter_tree.py](winter_tree.py) |
| [street.blend](editable/street.blend) | Curved street lamps with snow markers, vertical traffic signals, vending machines and bus shelters | [street.py](street.py), [street_texture.py](street_texture.py) |
| [tram.blend](editable/tram.blend) | Articulated streetcar, bogies, cab glass, illuminated destination and route lights | [tram.py](tram.py), [tram_texture.py](tram_texture.py) |
| [courier.blend](editable/courier.blend) | Original adult courier, winter clothing, face, hair and scarf | [courier.py](courier.py) · [portrait.py](portrait.py) · [face.py](face.py) |

The game combines textured Blender models with procedural city blocks. [district.js](../web/district.js) places repeated meshes near the player, manages lights and contact shadows, and selects winter details. [courier.js](../web/courier.js) animates the courier and [toon.js](../web/toon.js) applies the ink contours and shading. The browser handles the animation, so a still pose in Blender is expected. The boardable station trains are generated in [station.js](../web/station.js). The tram model is for the separate street routes.

## Editing Mio

![Matching camera and lighting, revised head above the previous version](../docs/screenshots/angles.jpg)

This earlier comparison shows the revised head above the original. The cameras are at 0°, 35°, 65°, 90° and −40°. The [turntable](https://garashia.github.io/whiteout-2091/docs/screenshots/mio-orbit.mp4) uses the current GLB, shaders, idle pose and walk cycle. The [in-game portrait](../docs/screenshots/mio.jpg) also includes the city and post-processing.

- In [face.py](face.py), each `PROFILE` row gives the height above the chin, half-width, front depth, depth at maximum width and back depth in millimetres. The `depth` function sculpts the eye sockets, cheeks, nose and lips. The eyelids and brows follow the same surface.
- In Blender, preview `ThreeQuarter`, `LookUp` and `LookDown` on `RelayHead`. The game blends them continuously using the camera direction in head space. The independent `Smile` key raises the mouth corners. The `Blink` key on `RelayEyes` closes the lids. The browser shader keeps the irises from stretching during the blink.
- In [portrait.py](portrait.py), `swept_cap` creates a continuous surface from the crown to the tie. The fringe and side locks use the same position-based gradient in `hair_uv`. Edit `locks` to change the painted fibres.
- After editing the bangs, run the courier build again. `fringe_occlusion` in [face.py](face.py) casts seven short rays from each relevant vertex on the face and eyes towards the actual hair. Blender stores this shading in `Fringe shade`, which exports as glTF `COLOR_0`.
- For the [jacket](../docs/screenshots/tailoring.jpg), edit `COAT` in [courier.py](courier.py). The `jacket` function interpolates 43 cross sections. The braid shares the cloth surface and `fit` controls the curvature of both the cloth and the inset at the neckline. Adjust `hollow` in `neckline` to change the depth at the centre. Changes in vertical hip velocity during ground contact drive the neckline, jacket, braid and clasp in [coat-motion.js](../web/coat-motion.js). Travel is limited to 3.35 mm in either direction. The effect is disabled under reduced motion.
- The [full-length comparison](../docs/screenshots/stance.jpg) shows the current model on top, at 0°, 35°, 90° and 180°. Edit `RISE` and `peplum` to adjust the lower coat. Preview `StrideL` and `StrideR` on `RelayPelvis` in Blender. In the game, [courier.js](../web/courier.js) drives each side of the hem from the corresponding leg angle.

[Portrait mode](https://garashia.github.io/whiteout-2091/?camera=portrait) draws Mio to a separate render target with up to four MSAA samples. [city.js](../web/city.js) limits its size to roughly 0.82, 1.10 or 1.45 megapixels depending on the quality setting, composites it over a blurred city, then frees the target on exit. The layers do not share depth, so nearby flakes or props can appear behind Mio in this view.

Mio's GLB contains 19 meshes, 69,644 triangles and seven embedded images. The redesign draws on an [artist’s notes about profile, outer eyelids and lip corners](https://hiroki-online.com/tutorial/CGW_Event_2021/html/Balance.html) and [Cygames’ account of multi-view character sheets and camera-driven adjustments in Granblue Fantasy: Relink](https://magazine.cygames.co.jp/ja/archives/41937337).

Design references include [building the body, head and hair separately](https://note.com/tripoaijp/n/n34160927b806), [control points for anime hair](https://arxiv.org/abs/2509.21114) and [MToon shading and outlines](https://vrm.dev/univrm/shaders/shader_mtoon/). The geometry and textures come from the Python sources here. The build requires no hosted generation service or model weights.

## Rebuild all four sets

The Linux build uses Bash, Blender 4.3 with the glTF exporter, and Python 3. Install Pillow and NumPy for both system Python and Blender's Python. The lettering uses Noto Sans CJK Bold, Noto Serif CJK Bold and DejaVu Sans. The default paths follow Debian's `fonts-noto-cjk` and `fonts-dejavu-core` packages. Set `BLENDER` to the executable path if Blender is outside your PATH.

From the repository root, check the Python environments and build the models.

```sh
python3 -c 'import PIL, numpy'
"${BLENDER:-blender}" -b --factory-startup --python-exit-code 1 --python-expr 'import PIL, numpy'
bash art/build.sh
```

[build.sh](build.sh) runs the generators in a temporary directory, reopens each packed Blender document and checks the GLB headers, meshes and embedded images. It writes four `.blend` and four `.glb` files to `build/art/`. For a different destination, use `bash art/build.sh /path/to/output`. Existing files of the same names in that directory are replaced.

The build reads the Python sources. Save any manual Blender edits separately. To update the checked-in files after reviewing the default build, run the following from the repository root.

```sh
cp build/art/*.blend art/editable/
cp build/art/*.glb web/assets/
python3 -m http.server 8080
```

Open [localhost:8080](http://localhost:8080/), reload and check the station, winter trees, streetcars and courier in both views. In the browser console, `JSON.parse(document.body.dataset.models)` shows each model's load status. A failed request can leave simplified geometry or missing decorations.

## Editing conventions

- One world unit is one metre. Blender uses Z up and the exported GLB uses Y up.
- Architecture and street props are laid out for inspection in Blender. Their game exports use local anchors. Preserve the expected mesh names, origins and courier joint hierarchy when replacing assets.
- Textures include baked lettering, wear and emission. Street signs, the bus timetable and signal colours are fixed artwork. The station's departure boards are driven by the game.
- For a lasting change, update the relevant generator or maintain a separate manual export. The next scripted build will regenerate that set from code.

## Editing the station and streetcars

[Station assembly](../web/terminal.js) uses metre-scale placements and collision volumes. The renderer batches nearby components by material. Edit the [arcade](../web/underground.js) or [ticket gates](../web/terminal-hall.js) in their own modules. Streetcar motion, rails and contact tests share a [route](../web/tram-loop.js). The [cabin shader](../web/tram-cabin.js) depends on local coordinates and the window UV range of the GLB. Run `python3 export.py` from the root to refresh Classic after editing shared modules.

## Checks

Run `node tests/assets.mjs`, `node tests/coat-motion.mjs`, `node tests/chikaho.mjs`, `node tests/boarding.mjs`, `node tests/snow.mjs`, `node tests/terminal.mjs` and `node tests/tram-loop.mjs` with Node.js 24. With Playwright, Chromium and Three.js 0.160.0 available, `node tests/scene.mjs` also checks a phone-sized viewport and failed GLB loads. Set `CHROMIUM_PATH` for a custom Chromium executable.
