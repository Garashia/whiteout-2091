from pathlib import Path
p=Path("web")
js=(p/"engine.js").read_text().split("export function overlaps")[0].replace("export ","")+"\n"+(p/"game.js").read_text().split("\n",1)[1].replace("export function start","function start")
html=(p/"play.html").read_text().replace("import {start} from './game.js';",js)
Path("index.html").write_text(html)
