# WHITEOUT 2091 • 雪都札幌

[Play 3D](https://garashia.github.io/whiteout-2091/) · [Classic 2D](https://garashia.github.io/whiteout-2091/classic.html) · [Blender sources](art/README.md) · [日本語](README.ja.md)

![The station plaza in fictional Sapporo](docs/screenshots/terminal.jpg)

Explore a fictional Sapporo at street level. Follow the illuminated winter trees to the station, take the stairs into the Chikaho underground walkway, or catch the last light above Odori Park. There are no missions or time limits.

## Meet Mio, the winter courier

![In-game portrait of Mio against the lights of Susukino](docs/screenshots/mio.jpg)

Press **C** or tap **人物** to bring the camera around to Mio. Drag sideways to orbit, up for a close-up or down for the [full outfit](docs/screenshots/outfit.jpg). Toggle again or start walking to return to play. The camera stays inside the carriage when riding a train.

[Full-length view](https://garashia.github.io/whiteout-2091/?camera=full) · [Portrait](https://garashia.github.io/whiteout-2091/?camera=portrait) · [Phone layout](docs/screenshots/mio-mobile.png) · [Six-second turntable](https://garashia.github.io/whiteout-2091/docs/screenshots/mio-orbit.mp4)

Tap **目線** to cycle through high, low and eye-level views. Compare the line from cheek to chin in the [five head angles](docs/screenshots/angles.jpg), then check the [full silhouette](docs/screenshots/stance.jpg). Both sheets show the new model above the previous one. The [expression study](docs/screenshots/expressions.jpg) follows a blink and the opening of the lips, with views from above and below.

The [Blender guide](art/README.md#editing-mio) covers facial controls, the winter suit and its CC0 MakeHuman fitting mesh.

Winter snow deepens over one minute. Look for drifts at the curb, wet wheel tracks and snow on roofs and street fixtures. The last 12 [boot prints](docs/screenshots/snow.jpg) fade over 22 seconds. Powder settles on hair and shoulders over 24 seconds outdoors and melts within six seconds under cover. The shader leaves walking heights and collision geometry unchanged.

## A first walk

Start in third person outside the station. Drag the camera around the courier to see the hair and scarf move. Switch to first person for a closer look at the lettering on the vending machines and the illuminated shop signs.

Open **都市図** for 10 outdoor landmarks and 15 more destinations, including the station, arcade and tram. The four shortcuts at the top fit a phone screen.

### From the shops to the trains

Start on [Kita-1 East](https://garashia.github.io/whiteout-2091/?spot=arcade_east) by the soba counter and bookshop. Two 140 m shopping streets have 24 interiors and three cross passages. The 12 inner shops also open onto the central walkway. Explore the displays and seating on foot. Purchases and restaurant orders are not simulated.

![East shopping street beneath the city](docs/screenshots/arcade.jpg)

Follow the central walkway north. At the far end, the [stairs on the right](https://garashia.github.io/whiteout-2091/?spot=station_link) lead into the station. At the [central gates](https://garashia.github.io/whiteout-2091/?spot=station_gates), look left for ticket machines and right for the [staffed counters and information desk](docs/screenshots/tickets.jpg). Pass under the departure board, turn left and climb the west stairs to 2F. The first flight on the right serves [tracks 1 and 2](https://garashia.github.io/whiteout-2091/?spot=station_platform). The next serves [3 and 4](https://garashia.github.io/whiteout-2091/?spot=station_platform_b).

![Live departures and the central gates](docs/screenshots/gates.jpg)

Two 236 m island platforms serve the four tracks on 3F. Walk through an open platform gate and the matching carriage door. The camera switches to first person on board. Walk out through an open door or use **ホームへ戻る** to return immediately. The entrance gates allow free passage. Counters and machines are scenery.

[South plaza](https://garashia.github.io/whiteout-2091/?spot=station_south) · [Station link photo](docs/screenshots/link.jpg) · [Platform photo](docs/screenshots/platform.jpg)

### Streetcar loop

Watch a departure from [Ekimae-dori Kita](https://garashia.github.io/whiteout-2091/?spot=tram_station) towards [Susukino](docs/screenshots/susukino.jpg). Three streetcars run in both directions around a fictional double-track loop, stopping for six seconds at each of ten stops. Look for the pink route and moving dots on the map. Car bodies push pedestrians clear. View-dependent [cabin interiors](docs/screenshots/cabin.jpg) are visible through the windows. Streetcar boarding and traffic signal control are not implemented.

![Streetcar beside a glass windbreak at the first stop](docs/screenshots/tram.jpg)

The map and timetable are fictional. Design references include [JR Hokkaido’s station renovation plan](https://www.jrhokkaido.co.jp/CM/Info/press/pdf/20260520_KO_sapporostation_renewal.pdf) for adjacent service windows and [Sapporo’s tram stop design](https://www.city.sapporo.jp/s363/131349.html) for glazing and timber benches.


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

From the repository root, run `python3 -m http.server 8080` and visit [localhost:8080](http://localhost:8080/). The 3D game needs WebGL and loads Three.js 0.160.0 and its glTF loader from jsDelivr. The [Blender models](art/README.md) include the station frontage, skylights, shopfronts, street furniture, tram and courier. If a model fails to load, the affected details may be simplified or absent. If the 3D renderer cannot start, the page shows nine in-game screenshots and links to Classic 2D.

[Classic 2D](classic.html) is a self-contained overhead Canvas game. Save the HTML file to play it offline. It uses its own controls and renderer.

Edit [web/city.js](web/city.js) for the 3D scene, [web/play.html](web/play.html) for its interface and [web/game.js](web/game.js) for Classic. Run `python3 export.py` from the root to refresh both HTML entry points. This is separate from the [Blender asset build](art/README.md).

## Check the map

Run `python3 tools/map_qa.py --out reports` with Python 3.10+ and Node.js 22.12+. Open `reports/index.html` to inspect routes or read `reports/summary.json` from a script. The [map tools](tools/README.md) also inspect city objects and test station prop changes offline.

Built with [Carol](https://github.com/Garashia/carol-engine) runtime helpers. [MIT-0](LICENSE) covers original project work. See [MakeHuman asset credits](art/README.md#makehuman-assets) for the CC0 data.
