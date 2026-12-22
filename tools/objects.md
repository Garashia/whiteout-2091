# Object manager

Run with Python 3.10+ and Node 22.12+ from the repository root. No packages or network are needed. The Python CLI reads the same generated world as the game through [catalog.mjs](catalog.mjs). Commands print JSON. A successful audit exits 0 even with findings, so check `count`. Invalid requests exit 2.

## Inspect a location

```sh
python3 tools/objects.py list --limit 0
python3 tools/objects.py show spot:station_gates
python3 tools/objects.py list --kind collider --near 0 -661 25 --y 0 4 --limit 8
python3 tools/objects.py list --kind note --search 改札
python3 tools/objects.py audit --kind spot
```

Coordinates are metres with Y up. `--near X Z RADIUS` filters by horizontal centre or anchor, `--y MIN MAX` uses its height. Large objects may cross your search area while their centre lies outside. `--search` searches the entire JSON row, case-insensitively. Use `--limit` and `--offset` to page through results. Counts cover all matching rows before pagination.

| Kind | Contents |
| --- | --- |
| building, tree, streetCollider | Buildings and tree anchors in the playable 48 × 48 grid and planar map blockers. The latter activate for −1 < player Y < 70. Their vertical span describes this rule. |
| world, terminal | World geometry and individual terminal, arcade and tram-stop pieces. Panel depth is zero. Rotated pieces have local dimensions. |
| collider, surface | World collision volumes, floor slabs with openings, and ramp bounds with end heights. |
| spot, lift, fixture | Spawn points, lift spans and fixed station forecourt anchors. |
| note, prop | Authored annotations and user station props. Notes are design context and may be stale. |

One physical object may produce several records. Batches and array indices can shift after a generator or config change. Check coordinates and kind before interpreting a diff. The catalog excludes moving vehicles, browser-only effects and dynamically placed street fixtures. The audit finds exactly matching rows excluding ID and flags spawn points with blocked body clearance (radius 0.65 m) or more than 0.06 m of floor mismatch. It does not test arbitrary mesh intersections or reachability. Use the [walking survey](nav-probe.md) with the same station file for the latter.

## Stage a change

Use a complete current export from the station editor, or create the default file with `config`. All writes create a **new** file. The following negative test deliberately places a pillar at the gate spawn. The audit should identify `spot:station_gates`.

```sh
python3 tools/objects.py config --out base.json
python3 tools/objects.py snapshot --station base.json --kind spot --out before.json
python3 tools/objects.py put --station base.json --type pillar --label Test --at 0 0.08 -661 --out blocked.json
python3 tools/objects.py audit --station blocked.json --kind spot
python3 tools/objects.py diff before.json --station blocked.json
python3 tools/objects.py put --station blocked.json --index 0 --at 3 0.08 -661 --out moved.json
python3 tools/objects.py diff before.json --station moved.json
python3 tools/objects.py remove --station moved.json --index 0 --out clean.json
python3 tests/test_objects.py
```

Snapshots keep their filters. Diffing a filtered snapshot checks membership and changes within those filters. For example, a spot-only diff can show that a spawn is clear again. Inspect colliders separately before accepting the placement.

Only station `customProps` are editable. `put` appends unless a zero-based `--index` is given. Specify `--at X Y Z` and one of `bench`, `holo`, `kiosk` or `pillar` for a new prop. Optional arguments include `--label` and `--color '#33eeff'`. The game accepts up to 48 props within X [−110, 210], Y [−6, 160], Z [−800, −618]. The editor converts Y=0 to 0.08. The CLI rejects edits the editor would silently alter. The CLI does not update the live world. To preview an approved file, paste its contents into the station editor's JSON field and use **JSON反映**. This replaces the station config in that browser, so retain the original export.

# オブジェクト管理

リポジトリ直下で Python 3.10 以上と Node 22.12 以上を使います。ライブラリの追加やネット接続は不要です。上のコマンド例をそのまま実行できます。出力は JSON です。異常候補があっても調査成功時の終了コードは 0 です。件数は `count` で確認してください。入力エラーは終了コード 2 です。

## 場所を調べる

`list` で一覧、`show` で ID に対応する詳細、`audit` で ID 以外が一致する重複や開始地点の異常を調べます。`--near X Z 半径` と `--y 下限 上限` はメートル単位で中心または配置基準点を絞り込みます。範囲内に一部だけ入る長い壁などは検索から漏れる場合があります。`--search` はレコード全体の文字列検索です。`--limit` と `--offset` で表示件数と開始位置を指定できます。

- 地上の建物・樹木・街区の通行制限は `building`、`tree`、`streetCollider` です。街区の通行制限の高さは有効条件を表します。
- `world` と `terminal` は建築部品です。`collider` と `surface` は判定用の領域と床です。ひとつの建物に複数のレコードがあります。
- 開始地点は `spot`、昇降機は `lift`、駅前の固定設備は `fixture`、制作メモは `note`、駅の追加設備は `prop` です。

開始地点の検査では半径 0.65 m の通行判定と、床からの高さの差が 0.06 m を超えるかを見ます。移動車両・描画時だけの演出・動的に配置する街路設備や、任意のメッシュ同士の交差は対象外です。[歩行調査](nav-probe.md)で同じ駅設定を指定すると到達経路も調べられます。

## 設備を編集する

編集対象は駅の `customProps` です。駅エディターの現行 JSON 全体を使うか、`config` で標準設定を作ります。すべての書き出しは新しいファイルに限ります。上の例では、中央改札の開始地点に意図的に柱を置き、`audit` で検出し、3 m 移動して `diff` で開始地点の判定が元に戻ることを確認します。`snapshot` の検索条件は `diff` にも適用されます。部品の生成順や配列添字は変わり得るため、種類と座標も比較してください。

`put` は `--index` を省略すると新規追加、0 始まりの番号を付けると変更です。`remove` で削除します。配置座標は `--at X Y Z`、新規の種類は `--type bench`、`holo`、`kiosk`、`pillar` のいずれかです。ゲーム側が値を変更する入力は拒否します。例えば駅の地上床には Y=0.08 を指定してください。公開版には自動反映しません。動作確認するときは元の設定を控え、検査を通した駅 JSON を「駅・列車編集」の「JSON 設計図」へ貼り付けて **JSON反映** を押します。そのブラウザーの保存設定が置き換わります。
