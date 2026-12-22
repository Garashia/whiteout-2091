# WHITEOUT 2091 • 雪都札幌

[Play 3D](https://garashia.github.io/whiteout-2091/) · [Classic 2D](https://garashia.github.io/whiteout-2091/classic.html) · [日本語](README.ja.md)

Walk a frozen neon grid in a fictional Sapporo. No missions yet.

Move on the left, drag on the right to look around, hold RUN to sprint. Desktop controls are WASD, mouse drag, Shift and M. Tap the camera label to switch perspectives. 街区移動 opens nine destinations.

High quality (高画質) traces a single reflection ray through up to six grid cells per wet street pixel against simplified buildings. Screen-space bloom, radial light shafts and a vignette complete the night scene. Auto (自動) can switch to light mode (軽量), reducing resolution, snowfall and draw distance and disabling ray tracing and expensive post effects.

Serve the repository root with `python3 -m http.server 8080`. Open http://localhost:8080/ in a WebGL browser. The game loads Three.js 0.160.0 from jsDelivr. Edit web/city.js for the scene and web/play.html for the UI, then run `python3 export.py` to refresh the root entry point. Classic is an independent offline HTML snapshot.

Built with a custom Three.js loop and [Carol](https://github.com/Garashia/carol-engine) runtime helpers. See [LICENSE](LICENSE).
