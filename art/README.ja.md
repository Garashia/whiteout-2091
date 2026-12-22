# WHITEOUT 2091 の Blender 制作データ

[ゲーム紹介と操作方法](../README.ja.md) · [English](README.md)

## モデルを開く

[editable](editable/) から使いたい Blender ファイルをダウンロードします。テクスチャは各ファイルに内蔵してあり、展開先はファイルと同じ階層の `textures/` です。ゲームはテクスチャを埋め込んだ [GLB](../web/assets/) を読み込みます。

| Blender ファイル | 収録内容 | 生成スクリプト |
| --- | --- | --- |
| [architecture.blend](editable/architecture.blend) | 駅正面、時計の針、天窓、チ・カ・ホの出入口6か所、店舗と袖看板、積雪、電飾付きの冬木 | [architecture.py](architecture.py)、[district_atlas.py](district_atlas.py)、[winter_tree.py](winter_tree.py) |
| [street.blend](editable/street.blend) | 矢羽根付きの街灯、縦型信号機、自販機、バス停 | [street.py](street.py)、[street_texture.py](street_texture.py) |
| [tram.blend](editable/tram.blend) | 連接式の路面電車、台車、運転席のガラス、行先表示、発光ライン | [tram.py](tram.py)、[tram_texture.py](tram_texture.py) |
| [courier.blend](editable/courier.blend) | オリジナルの成人の配達員、防寒着、顔、髪、マフラー | [courier.py](courier.py) · [portrait.py](portrait.py) |

街区はプログラムで生成し、Blender モデルを組み合わせています。[district.js](../web/district.js) がプレイヤーの近くに同じ形状を繰り返し配置し、照明、接地影、冬の装飾を管理します。配達員の動きは [courier.js](../web/courier.js)、輪郭線と陰影は [toon.js](../web/toon.js) で制御します。動きはゲーム内で確認してください。乗車できる駅の列車は [station.js](../web/station.js) で生成し、路面電車のモデルは市街地の路線に使っています。

## ミオの編集

[衣装](../docs/screenshots/outfit.jpg)と[顔](../docs/screenshots/mio.jpg)を別々に調整できます。顔のテクスチャは左半分が開いた目、右半分が閉じた目です。髪束の制御点はミリメートル単位の位置、幅方向の半径、厚み方向の半径で指定します。ポニーテール、マフラー、左右のコートの裾は独立した支点で揺れます。18個のメッシュで合計33,542三角形、画像6枚を内蔵しています。スキニングや布の物理シミュレーションを使わず、動きに応じて各パーツの角度を変えています。

制作手法の参考にしたのは、[頭・髪・胴体を分割する制作例](https://note.com/tripoaijp/n/n34160927b806)、[制御点でアニメの髪を表現する研究](https://arxiv.org/abs/2509.21114)、[MToonの陰影と輪郭線](https://vrm.dev/univrm/shaders/shader_mtoon/)です。モデルとテクスチャの生成には、このリポジトリの Python スクリプトと Blender を使います。外部の生成サービスや学習済みモデルは不要です。

## 4セットをまとめて生成する

Linux での生成には Bash、glTF エクスポーター付きの Blender 4.3、Python 3 を使います。システムの Python と Blender の Python の両方に Pillow と NumPy が必要です。文字には Noto Sans CJK Bold、Noto Serif CJK Bold、DejaVu Sans を使用します。既定のフォントパスは Debian の `fonts-noto-cjk` と `fonts-dejavu-core` に合わせています。Blender にパスが通っていない場合は、環境変数 `BLENDER` に実行ファイルのパスを設定してください。

リポジトリ直下で両方の Python 環境を確認し、モデルを生成します。

```sh
python3 -c 'import PIL, numpy'
"${BLENDER:-blender}" -b --factory-startup --python-exit-code 1 --python-expr 'import PIL, numpy'
bash art/build.sh
```

[build.sh](build.sh) は一時ディレクトリでモデルを生成し、Blender ファイルを開き直して画像の内蔵状態を確認します。GLB のヘッダー、メッシュ、埋め込み画像も検査します。出力先は `build/art/` で、`.blend` と `.glb` が各4ファイルできます。別の場所へ出力するには `bash art/build.sh /path/to/output` を実行します。出力先の同名ファイルは上書きされます。

生成元は Python スクリプトです。Blender で手作業の変更を加えた場合は別途保存してください。既定の出力先で生成した内容を確認してから、次の手順でリポジトリ内のファイルを更新できます。

```sh
cp build/art/*.blend art/editable/
cp build/art/*.glb web/assets/
python3 -m http.server 8080
```

[localhost:8080](http://localhost:8080/) を開いて再読み込みし、駅前、冬の並木、路面電車、配達員を一人称と三人称で確認します。ブラウザのコンソールで `JSON.parse(document.body.dataset.models)` を実行すると、各モデルの読み込み状態が分かります。失敗した場合は簡易形状になったり、一部の装飾が省略されたりします。

## 編集時の注意点

- 1単位は1メートルです。Blender では Z 軸、書き出した GLB では Y 軸が上を向きます。
- 建築と街路設備は、Blender 上で見比べやすいように並べてあります。ゲーム用の書き出しには各部品の配置基準点を使います。差し替えるときは、ゲームが参照するメッシュ名、原点、配達員の関節の親子関係を保ってください。
- 文字、塗装の摩耗、発光の模様はテクスチャに描き込んであります。街路標識、バス時刻表、信号の色は固定です。駅の発車案内はゲーム内で更新されます。
- 次の自動生成でも変更を残したい場合は、該当の生成スクリプトを編集するか、手作業で書き出したモデルを別に管理してください。

## 検証

Node.js 24 で `node tests/assets.mjs`、`node tests/chikaho.mjs`、`node tests/boarding.mjs` を実行します。別途 Playwright、Chromium、Three.js 0.160.0 がある場合は `node tests/scene.mjs` でスマホ幅のブラウザと、GLB を読み込めない状況を確認できます。Chromium の場所は必要に応じて `CHROMIUM_PATH` で指定します。
