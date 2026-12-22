# Walking surface probe

[日本語](#歩行面の検査)

Run at the project root with Node.js 22 or later. No packages, browser or GPU required.

```sh
node tools/nav-probe.mjs --preset link > nav.json
node tools/nav-probe.mjs --preset transfer > transfer.json
node tools/nav-probe.mjs --preset arcade > arcade.json
node tests/nav-probe.mjs
```

The examples check the B1 entrance to the station hall and its west guard, the second floor to the first island platform, and the west to east shopping arcade. This intentionally failing example declares the approach to the hall off limits. Inspect the last check’s path to reproduce the breach.

```sh
node tools/nav-probe.mjs --preset link --forbid 9,0,-650,11,1,-648 > breach.json
```

To define a new test, omit the preset. Supply a map shortcut with `--spot station_link` or specify coordinates. Add `--station FILE` to use a local station editor export. The file is read through the game's configuration sanitizer. Use `--help` for all options.

```sh
node tools/nav-probe.mjs --start 10,-6,-613 --bounds 4,-654,16,-610 --step 0.5 --require 9,0,-651,11,0.1,-649 --forbid 7.34,-4,-635,7.43,-2,-631 > survey.json
```

- Bounds use Xmin,Zmin,Xmax,Zmax. Each required or forbidden box uses Xmin,Ymin,Zmin,Xmax,Ymax,Zmax in metres, including the boundary. Y is the height of the feet. An unlabelled destination is not an error.
- The tool explores eight directions from a grounded start, tracking different floors at the same X,Z. Each move calls `stepOpenWorldPlayer` at 60 Hz with at most 6.4 m/s. It tests boxes at intermediate ticks too. It waits for landings and checks support and static clearance at each node.
- The JSON schema `whiteout.nav.v1` includes XYZ arrays in `nodes`. Directed `edges` and `triangles` use zero-based node indices. Triangles visualize reversible sampled connections without abrupt steps. Their interiors are approximate. A hit's `checks[].path` lists XYZ waypoints from the start to the first observed sample. `summary.abrupt` counts directed moves with a tick over 0.2 m vertically. The first 20 appear in `transitions` with witness paths for review. These are warnings, not rules.
- Exit codes are 0 for a completed scan without failures, 1 for a rule violation, 2 for invalid input and 3 for incomplete results. Unreached checks become `unknown` when the node limit cuts the scan short or the box extends beyond the window. A confirmed violation takes precedence.
- This is a finite walking sample, not proof that an area is sealed. A narrow opening or a small box may be missed. Try a smaller step and a shifted starting point. The model excludes jumping, lift rides, train boarding, moving trams, rendered district props and graphical clipping. Browser tests are still needed for these.

## 歩行面の検査

プロジェクト直下で上記のコマンドを実行します。Node.js 22以降のみで動きます。`link` は駅の地下直結階段から1階への到達と西側の柵への侵入、`transfer` は2階からホームへの到達、`arcade` は地下街の東西移動を検査します。`breach.json` の例は階段の出口を意図的に進入禁止に指定した失敗例です。

- `--spot` は移動先ID、`--start` は足元のX,Y,Z座標です。`--bounds` は最小X,最小Z,最大X,最大Zの順です。`--station` に駅編集画面のJSONを指定できます。
- `--require` は到達必須、`--forbid` は進入禁止です。どちらも最小X,最小Y,最小Z,最大X,最大Y,最大Zの順にメートルで指定し、境界を含みます。指定していない場所は違反としません。
- 同じ平面座標でも異なる高さを別の点として、8方向に毎秒60回、最大6.4 m/sで実際の歩行処理を呼び出します。`nodes` は座標、`edges` は有向辺、`triangles` は往復できる辺を結んだ可視化用の三角形です。添字は0始まりです。`checks[].path` は到達した地点への経路です。格子点の間も判定します。
- 高さが1フレームで0.2 mを超えて変わる移動は `summary.abrupt` に集計し、先頭20件の経路を `transitions` に残します。この警告だけで失敗にはしません。
- 終了コードは正常0、違反1、入力エラー2、判定未完了3です。探索上限に達した場合や判定領域が探索範囲をはみ出した場合、未到達の判定は `unknown` になります。確認できた違反があれば1を優先します。
- 細い通路や狭い判定領域は見落とす場合があります。格子間隔 `--step` や開始位置を変えて再確認してください。ジャンプ、昇降機、列車乗降、動く市電、描画時に生成される街の備品、見た目の貫通は対象外です。
