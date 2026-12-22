# Map checks and object management

[日本語](#マップ検査とオブジェクト管理)

Use Python 3.10+ and Node.js 22.12+ at the repository root. These tools run offline without additional packages. They leave the running game and browser saves untouched.

```sh
python3 tools/map_qa.py --out reports
```

Choose a **new directory** for each run. Open `reports/index.html` locally, select a route, then select a check to highlight its path. Filter by elevation to separate floors at the same street coordinates. The default run checks map shortcut starts and surveys three routes.

| Preset | Checks |
| --- | --- |
| `link` | Walk from B1 to the station hall and check for entry into the west guard. |
| `transfer` | Reach the first island platform from the second floor. |
| `arcade` | Cross the underground shopping arcade from west to east. |

## Investigate a report

1. Read `reports/summary.json` or stdout. Check `status`, `startIssues` and each survey's `complete`, `failures`, `unknown` and `review`. A blocked start produces a survey error. Other routes still run.
2. Open the corresponding JSON, such as `reports/link.json`. Inspect `checks[].box` and `checks[].path` for the route to an observed hit. Coordinates are player feet in metres, ordered X, Y, Z with Y up. An empty path provides no evidence of entry.
3. For a suspected overlap, look up the reported `objectId` with the [object manager](objects.md). Use the same station configuration throughout. Generated objects are read-only. You can stage changes to station `customProps` in a new JSON file and rerun the survey.
4. Record intended destinations and restricted volumes with `--require` and `--forbid` in the [walking probe](nav-probe.md). Review an unlabelled location before assigning a rule.

```sh
python3 tools/objects.py show spot:station_gates
python3 tools/objects.py list --kind collider --near 10 -625 5
python3 tools/objects.py config --out station.json
python3 tools/map_qa.py --station station.json --preset link --step 0.5 --out closer
```

**Negative test.** The first command deliberately forbids the reachable hall approach. Expect exit 1. Run the second command separately to see the recorded breach.

```sh
node tools/nav-probe.mjs --preset link --forbid 9,0,-650,11,1,-648 > input.json
python3 tools/nav_view.py input.json -o page.html
```

## Interpreting results

The survey calls the game's static walking controller at 60 Hz. It samples eight directions at 1 m spacing by default. Mesh triangles approximate the space between reversible connections. Narrow openings can fall between samples. Retry with a smaller step (0.25–2 m) or shift the start. Blank areas may be unsampled. Check jumping, lifts, moving vehicles, boarding, browser-only props and visual clipping separately in the game.

The review counts have different units. `heightChange` counts directed moves with over 20 cm of vertical change in one tick. `noWayBack` counts nodes without a sampled return within the survey bounds, or is `null` on partial runs. `solidOverlap` counts nodes whose approximate body volume overlaps selected axis-aligned pieces. Nearby examples are grouped, with up to 20 paths for review per survey. Several results may point to one issue. Verify intent and geometry before changing collisions.

| map_qa.py exit | Meaning |
| --- | --- |
| 0 | Passed, or only review findings without `--strict` |
| 1 | Invalid spawn or violated route rule |
| 2 | Input, output or execution error |
| 3 | Incomplete exploration or unresolved check without a confirmed failure |
| 4 | Review findings only, with `--strict` |

## Tests

```sh
node tests/nav-probe.mjs
python3 -B -m unittest discover -s tests -p 'test_*.py'
```

## マップ検査とオブジェクト管理

リポジトリ直下で Python 3.10 以上と Node.js 22.12 以上を使います。追加パッケージやネット接続は不要です。ゲームやブラウザーの保存内容は変更しません。

```sh
python3 tools/map_qa.py --out reports
```

出力先は毎回新しいディレクトリを指定します。`reports/index.html` を開き、区間と検査地点を選ぶと、実際に到達した経路を確認できます。高さで絞り込むと地下と地上を見分けられます。

- `link` は地下直結階段から駅ホールへの到達と西側の柵への侵入を調べます。
- `transfer` は2階の乗換通路から最初の島式ホームまでを調べます。
- `arcade` は地下街を西から東へ通り抜けられるか調べます。

### AIで調査する手順

1. 標準出力か `reports/summary.json` で `status` と `startIssues`、区間ごとの完了状況と違反件数を確認します。開始地点が塞がれても、他の区間は検査を続けます。
2. `reports/link.json` などの `checks[].box` と `checks[].path` で判定範囲と経路を確認します。座標は足元の X, Y, Z をメートルで示し、Y が高さです。
3. 重なった部品は `objectId` で[オブジェクト管理ツール](objects.md)から検索できます。自動生成物は参照専用です。駅の追加備品 `customProps` は別ファイルに編集し、`--station` で再検査できます。
4. 進入の可否が決まっている場所は[歩行面の検査](nav-probe.md)で到達必須の `--require`、進入禁止の `--forbid` を設定します。上の失敗例では駅ホールの手前を禁止し、終了コード1と侵入経路が出ることを確かめられます。

`heightChange` は1フレームで20 cmを超える高低差が出た移動の数、`noWayBack` は探索範囲内に帰路が見つからない地点数、`solidOverlap` は体が一部の軸に沿った箱形部品と重なる可能性のある地点数です。探索未完了時の帰路は `null` です。複数の結果が同じ原因を示す場合があります。各区間で最大20件の代表例を表示します。

歩行処理を毎秒60回呼び出し、標準で1 m間隔、8方向を調べます。面は往復できた辺を結んだ近似です。空白には未測定の領域も含みます。狭い隙間は `--step` を小さくするか、始点をずらして再検査してください。ジャンプ、昇降機、走行中の車両、乗降、描画時に生成する備品や見た目の貫通はゲーム内で別途確認します。

`map_qa.py` の終了コードは正常0、開始地点や経路の違反1、入力や実行のエラー2、違反が未確認で探索や判定が未完了なら3です。要確認の候補だけが残った場合は通常0、`--strict` 付きなら4です。
