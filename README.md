# WHITEOUT 2091 • 雪都札幌

[日本語](README.ja.md) · [Play in your browser](https://garashia.github.io/whiteout-2091/)

Explore a fictional Sapporo in a blizzard. Follow a tram through neon streets or jump to the canal and wander toward the outskirts. No quests or scores yet.

Drag to walk and hold RUN with another finger to sprint. On desktop use WASD or arrows, Shift to sprint and M for nine transit stops. The quality button cycles between automatic, light and heavy snow.

## Development

This [Carol](https://github.com/Garashia/carol-engine) project uses a custom Canvas 2D loop. The city lives in web/game.js, outside the stock scene editor. Nearby blocks are cached and automatic mode reduces snow and frame rate under sustained load.

Run `python3 -m http.server 8080 -d web` and open http://localhost:8080/play.html. Edit web/play.html and web/game.js, then run `python3 export.py` to rebuild the standalone index.html for GitHub Pages. No network assets or API keys required.

Carol runtime included under MIT-0. See [LICENSE](LICENSE).
