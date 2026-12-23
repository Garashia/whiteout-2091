# WHITEOUT 2091 の Blender 制作データ

[ゲーム紹介と操作方法](../README.ja.md) · [English](README.md)

## モデルを開く

[editable](editable/) から使いたい Blender ファイルをダウンロードします。テクスチャは各ファイルに内蔵してあり、展開先はファイルと同じ階層の `textures/` です。ゲームはテクスチャを埋め込んだ [GLB](../web/assets/) を読み込みます。

| Blender ファイル | 収録内容 | 生成スクリプト |
| --- | --- | --- |
| [architecture.blend](editable/architecture.blend) | 駅正面、時計の針、天窓、チ・カ・ホの出入口6か所、店舗と袖看板、積雪、電飾付きの冬木 | [architecture.py](architecture.py)、[district_atlas.py](district_atlas.py)、[winter_tree.py](winter_tree.py) |
| [street.blend](editable/street.blend) | 矢羽根付きの街灯、縦型信号機、自販機、バス停 | [street.py](street.py)、[street_texture.py](street_texture.py) |
| [tram.blend](editable/tram.blend) | 連接式の路面電車、台車、運転席のガラス、行先表示、発光ライン | [tram.py](tram.py)、[tram_texture.py](tram_texture.py) |

街区はプログラムで生成し、Blender モデルを組み合わせています。[district.js](../web/district.js) がプレイヤーの近くに同じ形状を繰り返し配置し、照明、接地影、冬の装飾を管理します。乗車できる駅の列車は [station.js](../web/station.js) で生成し、路面電車のモデルは市街地の路線に使っています。

## VRoid

[β Ver AvatarSample_1（Sendagaya Shibu）](https://vroid.pixiv.help/hc/ja/articles/360012381793) はピクシブの CC0 モデルです。[元の VRM](https://github.com/madjin/vrm-samples/blob/e16eb187100149a315ad92c3c9968f1d5baa6c7d/vroid/beta/Sendagaya_Shibu.vrm) を取得したら、リポジトリ直下で `python3 art/shibu.py Sendagaya_Shibu.vrm` を実行します。VRM の利用については公式ページの VRoid Hub 利用規約に関する注記をご確認ください。ゲーム用の GLB には骨格、基本色テクスチャ、まばたきを残しています。動作と雪の表現は [avatar.js](../web/avatar.js) で制御します。

## 3セットをまとめて生成する

Linux での生成には Bash、glTF エクスポーター付きの Blender 4.3、Python 3 を使います。システムの Python と Blender の Python の両方に Pillow と NumPy が必要です。文字には Noto Sans CJK Bold、Noto Serif CJK Bold、DejaVu Sans を使用します。既定のフォントパスは Debian の `fonts-noto-cjk` と `fonts-dejavu-core` に合わせています。Blender にパスが通っていない場合は、環境変数 `BLENDER` に実行ファイルのパスを設定してください。

リポジトリ直下で両方の Python 環境を確認し、モデルを生成します。

```sh
python3 -c 'import PIL, numpy'
"${BLENDER:-blender}" -b --factory-startup --python-exit-code 1 --python-expr 'import PIL, numpy'
bash art/build.sh
```

[build.sh](build.sh) は一時ディレクトリでモデルを生成し、Blender ファイルを開き直して画像の内蔵状態を確認します。GLB のヘッダー、メッシュ、埋め込み画像も検査します。出力先は `build/art/` で、`.blend` と `.glb` が各3ファイルできます。別の場所へ出力するには `bash art/build.sh /path/to/output` を実行します。出力先の同名ファイルは上書きされます。

生成元は Python スクリプトです。Blender で手作業の変更を加えた場合は別途保存してください。既定の出力先で生成した内容を確認してから、次の手順でリポジトリ内のファイルを更新できます。

```sh
cp build/art/{architecture,street,tram}.blend art/editable/
cp build/art/{architecture,street,tram}.glb web/assets/
python3 -m http.server 8080
```

[localhost:8080](http://localhost:8080/) を開いて再読み込みし、駅前、冬の並木、路面電車、アバターを一人称と三人称で確認します。ブラウザのコンソールで `JSON.parse(document.body.dataset.models)` を実行すると、各モデルの読み込み状態が分かります。失敗した場合は簡易形状になったり、一部の装飾が省略されたりします。

## 編集時の注意点

- 1単位は1メートルです。Blender では Z 軸、書き出した GLB では Y 軸が上を向きます。
- 建築と街路設備は、Blender 上で見比べやすいように並べてあります。ゲーム用の書き出しには各部品の配置基準点を使います。差し替えるときは、ゲームが参照するメッシュ名と原点を保ってください。
- 文字、塗装の摩耗、発光の模様はテクスチャに描き込んであります。街路標識、バス時刻表、信号の色は固定です。駅の発車案内はゲーム内で更新されます。
- 次の自動生成でも変更を残したい場合は、該当の生成スクリプトを編集するか、手作業で書き出したモデルを別に管理してください。

## 駅と市電の編集

[駅と地下街の組み立て](../web/terminal.js)では、配置と衝突判定をメートル単位で定義し、近傍の部品を材質ごとにまとめて描画します。[地下街](../web/underground.js)や[改札](../web/terminal-hall.js)の修正は各モジュールに加えてください。[市電](../web/tram-loop.js)の運行・線路・接触判定は同じ経路を参照します。[車内](../web/tram-cabin.js)はGLBの車体ローカル座標と窓のUV範囲に依存します。編集後はリポジトリ直下で `python3 export.py` を実行して2D版にも反映してください。

## 検証

Node.js 24 で `node tests/assets.mjs`、`node tests/chikaho.mjs`、`node tests/boarding.mjs`、`node tests/snow.mjs`、`node tests/terminal.mjs`、`node tests/tram-loop.mjs` を実行します。別途 Playwright、Chromium、Three.js 0.160.0 がある場合は `node tests/scene.mjs` でスマホ幅のブラウザと、GLB を読み込めない状況を確認できます。Chromium の場所は必要に応じて `CHROMIUM_PATH` で指定します。
