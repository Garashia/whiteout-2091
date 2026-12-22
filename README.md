# WHITEOUT 2091 • 雪都札幌

[Play 3D](https://garashia.github.io/whiteout-2091/) · [Classic 2D](https://garashia.github.io/whiteout-2091/classic.html) · [Blender sources](art/README.md) · [日本語](README.ja.md)

![The station plaza in fictional Sapporo](docs/screenshots/station.jpg)

Explore a fictional Sapporo at street level. Follow the illuminated winter trees to the station, take the stairs into the Chikaho underground walkway, or catch the last light above Odori Park. There are no missions or time limits.

## Meet Mio, the winter courier

![In-game portrait of Mio against the lights of Susukino](docs/screenshots/mio.jpg)

Press **C** or tap **人物** to bring the camera around to Mio. Drag sideways to orbit, up for a close-up or down for the [full outfit](docs/screenshots/outfit.jpg). Toggle again or start walking to return to play. The camera stays inside the carriage when riding a train.

In [portrait mode](docs/screenshots/mio-mobile.png), tap **目線** to cycle through high, low and eye-level views. See the [360° turntable](https://garashia.github.io/whiteout-2091/docs/screenshots/mio-orbit.mp4) and [five-angle comparison](docs/screenshots/angles.jpg).

Winter snow deepens over one minute. Look for drifts at the curb, wet wheel tracks and snow on roofs and street fixtures. The last 12 [boot prints](docs/screenshots/snow.jpg) fade over 22 seconds. Powder settles on hair and shoulders over 24 seconds outdoors and melts within six seconds under cover. The shader leaves walking heights and collision geometry unchanged.

## A first walk

Start in third person outside the station. Drag the camera around the courier to see the hair and scarf move. Switch to first person for a closer look at the lettering on the vending machines and the illuminated shop signs.

Open **都市図** for 10 outdoor destinations and 7 indoor, underground or observation stops. Choose **ネオ札幌駅・3F 1・2番線ホーム**. Wait for a train to stop and the doors to open, then walk through the matching platform gate. The camera switches to first person on board. Walk out at an open door or use **ホームへ戻る** to return immediately. The [streetcars](docs/screenshots/tram.jpg) in [Susukino](docs/screenshots/susukino.jpg) are moving scenery.

## Controls for 3D

| Action | Keyboard and mouse | Touch |
| --- | --- | --- |
| Move and look | WASD or arrows, drag to look | Drag on the left to move, right to look |
| Sprint | Hold Shift | Hold RUN |
| Jump | Space | Keyboard only |
| Switch view | Click 三人称 or 一人称 | Tap the same button |
| Map and travel | M | 都市図 or radar |
| Lift or return to platform | E | Context button |
| Morning / night and seasons | T and G | Time and season buttons |
| Station and train editor | N | 駅・列車編集 |
| Inspect objects and add notes | B | デバッグ |

Station settings and debug notes use browser storage. Export comments as JSON from the debug panel before clearing site data.

**自動** can lower quality under sustained load. **軽量** reduces resolution, viewing distance and precipitation, and skips wet-road reflection tracing and heavier post effects. **高画質** uses reflections against simplified building shapes, bloom and light shafts. Performance varies by device.

## Run locally

From the repository root, run `python3 -m http.server 8080` and visit [localhost:8080](http://localhost:8080/). The 3D game needs WebGL and loads Three.js 0.160.0 and its glTF loader from jsDelivr. The [Blender models](art/README.md) include the station frontage, skylights, shopfronts, street furniture, tram and courier. If a model fails to load, the affected details may be simplified or absent. If the 3D renderer cannot start, the page shows five in-game screenshots and links to Classic 2D.

[Classic 2D](classic.html) is a self-contained overhead Canvas game. Save the HTML file to play it offline. It uses its own controls and renderer.

Edit [web/city.js](web/city.js) for the 3D scene, [web/play.html](web/play.html) for its interface and [web/game.js](web/game.js) for Classic. Run `python3 export.py` from the root to refresh both HTML entry points. This is separate from the [Blender asset build](art/README.md).

Built with [Carol](https://github.com/Garashia/carol-engine) runtime helpers. [MIT-0 license](LICENSE)
