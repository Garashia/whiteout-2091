# WHITEOUT 2091 の Blender 制作データ

[ゲーム紹介と操作方法](../README.ja.md) · [English](README.md)

## モデルを開く

[editable](editable/) から使いたい Blender ファイルをダウンロードします。テクスチャは各ファイルに内蔵してあり、展開先はファイルと同じ階層の `textures/` です。ゲームはテクスチャを埋め込んだ [GLB](../web/assets/) を読み込みます。

| Blender ファイル | 収録内容 | 生成スクリプト |
| --- | --- | --- |
| [architecture.blend](editable/architecture.blend) | 駅正面、時計の針、天窓、チ・カ・ホの出入口6か所、店舗と袖看板、積雪、電飾付きの冬木 | [architecture.py](architecture.py)、[district_atlas.py](district_atlas.py)、[winter_tree.py](winter_tree.py) |
| [street.blend](editable/street.blend) | 矢羽根付きの街灯、縦型信号機、自販機、バス停 | [street.py](street.py)、[street_texture.py](street_texture.py) |
| [tram.blend](editable/tram.blend) | 連接式の路面電車、台車、運転席のガラス、行先表示、発光ライン | [tram.py](tram.py)、[tram_texture.py](tram_texture.py) |
| [courier.blend](editable/courier.blend) | オリジナルの成人の配達員、防寒着、顔、髪、マフラー | [courier.py](courier.py) · [portrait.py](portrait.py) · [face.py](face.py) |

街区はプログラムで生成し、Blender モデルを組み合わせています。[district.js](../web/district.js) がプレイヤーの近くに同じ形状を繰り返し配置し、照明、接地影、冬の装飾を管理します。配達員の動きは [courier.js](../web/courier.js)、輪郭線と陰影は [toon.js](../web/toon.js) で制御します。動きはゲーム内で確認してください。乗車できる駅の列車は [station.js](../web/station.js) で生成し、路面電車のモデルは市街地の路線に使っています。

## ミオの編集

![ミオの顔を5方向から比較。上段が新版、下段が旧版](../docs/screenshots/angles.jpg)

左から正面、35度、65度、90度、反対側の40度です。35度と65度では、奥側の目の下から頬を通って顎に続く輪郭を見比べてください。横顔では唇の出方と、下唇から顎先までのくぼみを確認できます。[表情の変化](../docs/screenshots/expressions.jpg)では、まばたきと口を開く途中の形、俯瞰と仰角での見え方を比較できます。

### 顔と表情の調整

[3種類の比較](../docs/screenshots/looks.jpg)は同じカメラと照明で、上から[丸みのある目元](looks/soft.json)、[ゲーム採用版](mio-face.json)、[切れ長の目元](looks/sharp.json)です。`MIO_FACE=art/looks/soft.json bash art/build.sh build/soft` で別案を試せます。設定の差し替えはビルド用の一時ディレクトリ内だけです。`build/soft/courier.blend` または `build/soft/courier.glb` で仕上がりを確認できます。

- [mio-face.json](mio-face.json) は [face.py](face.py) と同じディレクトリに置きます。目、眉、鼻、口、顎の数値を編集し、ミオを再生成してください。頭の断面は顎先を高さゼロとしたミリメートル単位です。目のくぼみ、頬骨、鼻筋、唇はひと続きの曲面で形を決めます。
- リポジトリ直下で `python3 art/face_spec.py` を実行すると、必須項目と数値の[範囲](face_spec.py)を確認できます。`jaw.width` は顎付近の幅の倍率（0.93〜1.06）、`mouth.width` は口の幅（36〜46 mm）です。
- Blender の `RelayHead` で `ThreeQuarter`、`LookUp`、`LookDown` を一つずつ動かすと角度補正が確認できます。ゲームでは頭を基準にカメラの方向に応じて合成します。`ThreeQuarter` は目の位置を保ちつつ、顎の幅を少し狭めて口元の奥行きを調整します。
- `RelayHead` の `Smile` は口角を上げます。`Parted` は上下の唇を開いて奥にある口内を見せ、顎先も斜め下に引きます。`RelayEyes` の `Blink` でまぶたが閉じ、`BrowLift` で左右の眉が異なる高さまで上がり、`CheekRaise` で笑顔に合わせて下まぶた付近が持ち上がります。
- [portrait.py](portrait.py) の `swept_cap` は頭頂から結び目まで続く面を作ります。`hair_uv` が髪の位置から共通のグラデーションを引き、前髪と横髪のハイライトをつなぎます。毛流れに沿った筋は `locks` で調整します。
- 前髪の形を変えたらミオを再生成してください。[face.py](face.py) の `fringe_occlusion` は、顔と目の対象頂点から前髪に向けて7本ずつ短いレイを飛ばし、影を頂点カラーに焼き込みます。Blender での名前は `Fringe shade`、GLB では `COLOR_0` です。

### 防寒着と上着

- [relay_fit.py](relay_fit.py) は同じディレクトリの [relay-fit.json](relay-fit.json) を読みます。元の A ポーズから腕をミオの基本姿勢に合わせて回転し、高さごとに服の幅と奥行きを調整して袖と肩をつなぎます。Blender で `RelaySuit` を選ぶと四角形のメッシュと細分化の設定を確認できます。`RelayFit` の10本のボーンで肘や膝の曲がりを確認してください。
- [courier.py](courier.py) の `COAT` で上着の上部を、`RISE` と `peplum` で下部を調整します。`RelayPelvis` の `StrideL` と `StrideR` で裾の動きを確認できます。ゲームでは [courier.js](../web/courier.js) が前に出る脚に合わせて裾を持ち上げます。[coat-motion.js](../web/coat-motion.js) による布の上下動は各方向に最大3.35 mmで、端末の「視差効果を減らす」設定で停止します。
- [全身の比較](../docs/screenshots/stance.jpg)は上段が新版です。[歩行動画](https://garashia.github.io/whiteout-2091/docs/screenshots/mio-orbit.mp4)と[街中の表示](../docs/screenshots/mio.jpg)も確認できます。

[人物カメラ](https://garashia.github.io/whiteout-2091/?camera=portrait)では、[city.js](../web/city.js) が専用のレンダーテクスチャにミオを描き、対応環境で最大4倍の MSAA を使って輪郭を滑らかにします。画質設定に応じて約82万、110万、145万画素を上限とし、ぼかした街の映像と合成します。通常視点に戻ると専用バッファを解放します。人物と背景の奥行き情報を共有していないため、この視点では手前の雪や小物がミオの後ろに見える場合があります。

ミオの GLB は18メッシュ、三角形80,428枚、内蔵画像7枚です。顔の設計には[正面と側面の整合、目尻と口角の奥行きに関する講座](https://hiroki-online.com/tutorial/CGW_Event_2021/html/Balance.html)と、[『グランブルーファンタジー リリンク』の多方向の設定画と角度補正の制作例](https://magazine.cygames.co.jp/ja/archives/41937337)を参考にしました。

制作手法の参考にしたのは、[頭・髪・胴体を分割する制作例](https://note.com/tripoaijp/n/n34160927b806)、[制御点でアニメの髪を表現する研究](https://arxiv.org/abs/2509.21114)、[MToonの陰影と輪郭線](https://vrm.dev/univrm/shaders/shader_mtoon/)です。

### MakeHuman の素材

防寒着の下地には MakeHuman hm08 の [base.obj](https://github.com/makehumancommunity/makehuman/blob/master/makehuman/data/3dobjs/base.obj) から衣服用の `helper-tights` を部分的に切り出して使用しました。[成人の体形データ](https://github.com/makehumancommunity/makehuman/blob/master/makehuman/data/targets/macrodetails/asian-female-young.target)を適用し、座標を正規化して [default_weights.mhw](https://github.com/makehumancommunity/makehuman/blob/master/makehuman/data/rigs/default_weights.mhw) のウェイトを Blender の10本のボーンにまとめています。`relay-fit.json` に保存した細分化前のメッシュは1,873頂点、四角形1,820枚です。再生成にはリポジトリに収録したデータを使えます。

MakeHuman チームはこれらの素材を [CC0 1.0](https://github.com/makehumancommunity/makehuman/blob/master/LICENSE.md#c-the-license-for-the-bundled-assets) で公開しています。素材のクレジットは Data Collection AB、Joel Palmius、Jonas Hauquier、体形データの原作者は Manuel Bastioni です。ミオの頭部、髪、上着、装飾品、テクスチャは WHITEOUT 2091 用に制作しました。[MIT-0](../LICENSE) はこのプロジェクト独自のコードと制作物に適用し、MakeHuman 由来のデータは CC0 として扱います。

## 4セットをまとめて生成する

Linux での生成には Bash、glTF エクスポーター付きの Blender 4.3、Python 3 を使います。システムの Python と Blender の Python の両方に Pillow と NumPy が必要です。文字には Noto Sans CJK Bold、Noto Serif CJK Bold、DejaVu Sans を使用します。既定のフォントパスは Debian の `fonts-noto-cjk` と `fonts-dejavu-core` に合わせています。Blender にパスが通っていない場合は、環境変数 `BLENDER` に実行ファイルのパスを設定してください。

リポジトリ直下で両方の Python 環境を確認し、モデルを生成します。

```sh
python3 -c 'import PIL, numpy'
"${BLENDER:-blender}" -b --factory-startup --python-exit-code 1 --python-expr 'import PIL, numpy'
bash art/build.sh
```

[build.sh](build.sh) は一時ディレクトリでモデルを生成し、Blender ファイルを開き直して画像の内蔵状態を確認します。GLB のヘッダー、メッシュ、埋め込み画像も検査します。出力先は `build/art/` で、`.blend` と `.glb` が各4ファイルできます。別の場所へ出力するには `bash art/build.sh /path/to/output` を実行します。出力先の同名ファイルは上書きされます。

生成元は Python スクリプトと同じディレクトリの JSON データです。Blender で手作業の変更を加えた場合は別途保存してください。既定の出力先で生成した内容を確認してから、次の手順でリポジトリ内のファイルを更新できます。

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

## 駅と市電の編集

[駅と地下街の組み立て](../web/terminal.js)では、配置と衝突判定をメートル単位で定義し、近傍の部品を材質ごとにまとめて描画します。[地下街](../web/underground.js)や[改札](../web/terminal-hall.js)の修正は各モジュールに加えてください。[市電](../web/tram-loop.js)の運行・線路・接触判定は同じ経路を参照します。[車内](../web/tram-cabin.js)はGLBの車体ローカル座標と窓のUV範囲に依存します。編集後はリポジトリ直下で `python3 export.py` を実行して2D版にも反映してください。

## 検証

Node.js 24 で `node tests/assets.mjs`、`node tests/coat-motion.mjs`、`node tests/chikaho.mjs`、`node tests/boarding.mjs`、`node tests/snow.mjs`、`node tests/terminal.mjs`、`node tests/tram-loop.mjs` を実行します。別途 Playwright、Chromium、Three.js 0.160.0 がある場合は `node tests/scene.mjs` でスマホ幅のブラウザと、GLB を読み込めない状況を確認できます。Chromium の場所は必要に応じて `CHROMIUM_PATH` で指定します。
