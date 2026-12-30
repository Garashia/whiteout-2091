# Blender assets for WHITEOUT 2091

[Game and controls](../README.md) · [日本語](README.ja.md)

## Open the models

Download a Blender file from [editable](editable/). The images are packed into each document. If you unpack them, Blender uses the adjacent `textures/` directory. The browser loads the matching [GLBs](../web/assets/) with embedded textures.

| Blender document | What to inspect | Generator |
| --- | --- | --- |
| [architecture.blend](editable/architecture.blend) | Station frontage, clock hands, skylights, six Chikaho entrances, shops, projecting signs, snow and lit winter trees | [architecture.py](architecture.py), [district_atlas.py](district_atlas.py), [winter_tree.py](winter_tree.py) |
| [street.blend](editable/street.blend) | Curved street lamps with snow markers, vertical traffic signals, vending machines and bus shelters | [street.py](street.py), [street_texture.py](street_texture.py) |
| [tram.blend](editable/tram.blend) | Articulated streetcar, bogies, cab glass, illuminated destination and route lights | [tram.py](tram.py), [tram_texture.py](tram_texture.py) |
| [heritage/](editable/heritage/) | University museum, former court, quantum beer hall and stack, brewery stores, symphony hall, conservatory | [heritage.py](heritage.py) |
| [heritage/akarenga.blend](editable/heritage/akarenga.blend), [akarenga-hall.blend](editable/heritage/akarenga-hall.blend) | Red Brick Office outside and inside: entrance hall, stairs, exhibition, reading room and offices | [akarenga.py](akarenga.py) |
| [viaduct/](editable/viaduct/) | Standard span of the four-track line, canal arches, depot | [viaduct.py](viaduct.py) |
| [flora.blend](editable/flora.blend) | Elm, ginkgo and Ezo spruce, two of each at three levels of detail | [flora.py](flora.py), [foliage.py](foliage.py) |
| [fittings.blend](editable/fittings.blend) | Shop fittings, goods, furniture and plants | [fittings.py](fittings.py), [relief.py](relief.py) |
| [ground.blend](editable/ground.blend) | Kerb stones with dropped, sloped and rounded pieces, light bollards, benches, tree grates, ploughed snow | [ground.py](ground.py) |
| [cars.blend](editable/cars.blend), [mountains.blend](editable/mountains.blend) | Parked cars, and the ridge from Moiwa to Teine | [cars.py](cars.py), [mountains.py](mountains.py) |

The last seven rows carry no textures. Meshes in heritage, viaduct, ground and fittings are named `PREFIX.GROUP.KIND`, and [kit.js](../web/kit.js) assigns the finishes from [surfaces.py](surfaces.py) by kind. Groups are `shell` (drawn far away), `detail` (nearby only) and `inside` (indoors only). In fittings, `shell1` and `shell2` are lighter copies for the middle and far distance, and `summer` and `winter` parts follow the season. The `neon` kind is dark by day and lit at night. The `window` kind draws the room behind the glass in its shader, so none has to be modelled. [forge.py](forge.py) holds the modelling tools and [pack.py](pack.py) compresses the exported GLB. To rebuild one set in place, run for example `blender -b --factory-startup -P art/heritage.py`, which updates `web/assets/` and `art/editable/` directly.

### The ground

[paving.py](paving.py) draws the street in metres as height fields: 11 pavings, 12 picture manhole covers, and the lettering and signs of the road. It writes five sheets to `web/assets/surfaces`, which [paving.js](../web/paving.js) stacks into one array texture, because phones allow only sixteen textures at a time. Which block gets which paving, street and cover is decided in [paving-plan.js](../web/paving-plan.js), and [street.js](../web/street.js) draws it. Kerbs and street furniture are placed by [kerbs.js](../web/kerbs.js). `node tests/ground.mjs` checks that the sheets, the plan and the shader agree.

### Goods on the shelves

Six fittings (gondola, wall shelf, chiller, shoes, bags and books) model their stock in the group `goods`. [relief.py](relief.py) photographs it from the front into three sheets, `web/assets/surfaces/goods*.webp`, for colour, direction and depth, then replaces it with a single pane in the GLB. In the game [relief.js](../web/relief.js) follows the line of sight through the depth picture, so nearer goods hide those behind. Boards and frames stay real geometry. To change the stock, edit fittings.py and run it again. The pictures are rendered with Cycles and take one to two minutes on a CPU.

The game combines textured Blender models with procedural city blocks. [district.js](../web/district.js) places repeated meshes near the player, manages lights and contact shadows, and selects winter details. The boardable station trains are generated in [station.js](../web/station.js). The tram model is for the separate street routes.

## Pictures in the interface

[goods.py](goods.py) models and renders the 86 things on sale; [goods_sheet.py](goods_sheet.py) lays them out by kind (`web/assets/ui/goods-*.webp`) and writes the table of places (`web/goods.js`). A sheet is fetched when the first card on it is shown.

```sh
uv run --with bpy --with pillow python art/goods.py OUT
python3 art/goods_sheet.py OUT WORN
```

Clothes, accessories and haircuts are photographs of the visitor wearing them in the game (`WORN/duffle.0.png`, `WORN/cut_long.png`). Leave the second folder out to make the other sheets only. [keyart.py](keyart.py) finishes the pictures for the loading screen, [frost.py](frost.py) draws the frost in the corners of the panels.

## Making people

[figures.py](figures.py) builds the visitor, eleven outfits, seven haircuts, the small things and the townspeople (seven heads, eleven heads of hair, eighteen sets of clothes) straight from numbers, without Blender.

```sh
pip install numpy scipy pillow
npm install --no-save meshoptimizer@1.3.0
python3 art/figures.py                    # everything, about a minute on four cores; or name hero worn cuts extras surfaces town
```

[figure/](figure/) holds the workshop: `body.py` and `rig.py` (joints, a tailor's dummy, 52 bones with the same names and order in everybody), `head.py` and `face.py` (outline, lids, lashes, mouth, the map of shadows), `hair.py` and `strands.py`, `cloth.py`, `wear.py` and `weaves.py` (garments and yarn), `town.py` and `extras.py`.

The models carry no colour. Four bytes per vertex name a colour zone, the baked shade, the kind of surface and the width of the ink line; [figure.js](../web/figure.js) brings the wearer's colours, so 36 pieces make hundreds of different people ([people.js](../web/people.js)).

House rules for the drawing, so that the whole town looks as if one hand had drawn it:

- The outline of a face is measured from the front, three quarters and the side. From cheek to chin it runs almost straight; only the tip is rounded.
- Shadows on a face come from a map that says at which turn of the light each point goes dark, and from the real hair in front of it. Two tones, a short edge.
- Iris and opening are trapeziums with soft corners: nearly black above, colour in the middle, a pale crescent below, one large light and one small one.
- Hair is one sheet on top and comes apart only below. Broad locks are long, narrow ones short, no two gaps alike, and each layer throws its shadow on the next.
- Tied hair does not hang from the crown: it is one sheet laid out in rays round the knot (`combed`), so that strokes, grooves and light all run to the tie; sideburns and a few strands at the nape break the edge against the skin.
- A mouth opens downwards: the lower lip hangs in a round bow, the corners hardly move, of the teeth a narrow strip is seen. What is said picks the expression, and the lips move for as long as it takes to say it.
- The city's last pass is tuned for snow and lamps. Figures undo it beforehand, so the colours in the palette are the colours on the screen.

Look at every new head from the front, three quarters, side, back and above, and check for the usual failures: locks that run from the crown one by one (carved wood, a bamboo blind), equal widths and gaps, a helmet, banana tips and string, a single layer without shadow, a hard ring of light, patchy or blurred shadow, eyes like targets. Programs and generative models add their own: clothes made of boxes and hair that sits on the head like a hat, Western faces with small eyes, symmetry and equal detail everywhere, a good front and a broken back, light baked into the colour, stiff open hands, gestures with nothing in the hand, cups that stop short of the lips, praise for their own work, and swinging to the other extreme when corrected. Measure, and compare side by side.

The approach follows the making-of notes of the repository owner's own figures, [Akane](https://github.com/Garashia/akane-character-3d) and [Suiren](https://github.com/Garashia/suiren-character-3d); no shape, picture or code was copied. The [Japanese page](README.ja.md#調べた資料) lists the talks, articles and papers.

## Rebuild the Blender sets

The Linux build uses Bash, Blender 4.3 with the glTF exporter, and Python 3. Install Pillow and NumPy for both system Python and Blender's Python. The lettering uses Noto Sans CJK Bold, Noto Serif CJK Bold and DejaVu Sans. The default paths follow Debian's `fonts-noto-cjk` and `fonts-dejavu-core` packages. Set `BLENDER` to the executable path if Blender is outside your PATH.

From the repository root, check the Python environments and build the models.

```sh
python3 -c 'import PIL, numpy'
"${BLENDER:-blender}" -b --factory-startup --python-exit-code 1 --python-expr 'import PIL, numpy'
bash art/build.sh
```

[build.sh](build.sh) runs the generators in a temporary directory, reopens each packed Blender document and checks the GLB headers, meshes and embedded images. It writes the `.blend` and `.glb` files to `build/art/`. For a different destination, use `bash art/build.sh /path/to/output`. Existing files of the same names in that directory are replaced.

The build reads the Python sources. Save any manual Blender edits separately. `figures.py` writes packed models; run [webp.py](webp.py) and then [squeeze.mjs](squeeze.mjs) over the other GLBs before checking them in. To update the checked-in files after reviewing the default build, run the following from the repository root.

```sh
cp build/art/{architecture,street,tram}.blend art/editable/
cp build/art/{architecture,street,tram}.glb web/assets/
python3 -m http.server 8080
```

Open [localhost:8080](http://localhost:8080/), reload and check the station, winter trees, streetcars and people in both views. In the browser console, `JSON.parse(document.body.dataset.models)` shows each model's load status. A failed request can leave simplified geometry or missing decorations.

## Editing conventions

- One world unit is one metre. Blender uses Z up and the exported GLB uses Y up.
- Architecture and street props are laid out for inspection in Blender. Their game exports use local anchors. Preserve the expected mesh names, and origins when replacing assets.
- Textures include baked lettering, wear and emission. Street signs, the bus timetable and signal colours are fixed artwork. The station's departure boards are driven by the game.
- For a lasting change, update the relevant generator or maintain a separate manual export. The next scripted build will regenerate that set from code.

## Editing the station and streetcars

[Station assembly](../web/terminal.js) uses metre-scale placements and collision volumes. The renderer batches nearby components by material. Edit the [arcade](../web/underground.js) or [ticket gates](../web/terminal-hall.js) in their own modules. Streetcar motion, rails and contact tests share a [route](../web/tram-loop.js). The [cabin shader](../web/tram-cabin.js) depends on local coordinates and the window UV range of the GLB. Run `python3 export.py` from the root to refresh Classic after editing shared modules.

## Checks

Run `node tests/assets.mjs`, `node tests/ground.mjs`, `node tests/chikaho.mjs`, `node tests/boarding.mjs`, `node tests/snow.mjs`, `node tests/terminal.mjs`, `node tests/station.mjs`, `node tests/mall.mjs`, `node tests/heritage.mjs`, `node tests/landmarks.mjs` and `node tests/tram-loop.mjs` with Node.js 24. With Playwright, Chromium and Three.js 0.160.0 available, `node tests/scene.mjs` also checks a phone-sized viewport and failed GLB loads. Set `CHROMIUM_PATH` for a custom Chromium executable.
