# WHITEOUT 2091 の Blender 制作データ

[ゲーム紹介と操作方法](../README.ja.md) · [English](README.md)

## モデルを開く

[editable](editable/) から使いたい Blender ファイルをダウンロードします。テクスチャは各ファイルに内蔵してあり、展開先はファイルと同じ階層の `textures/` です。ゲームはテクスチャを埋め込んだ [GLB](../web/assets/) を読み込みます。

| Blender ファイル | 収録内容 | 生成スクリプト |
| --- | --- | --- |
| [architecture.blend](editable/architecture.blend) | 駅正面、時計の針、天窓、チ・カ・ホの出入口6か所、店舗と袖看板、積雪、電飾付きの冬木 | [architecture.py](architecture.py)、[district_atlas.py](district_atlas.py)、[winter_tree.py](winter_tree.py) |
| [street.blend](editable/street.blend) | 矢羽根付きの街灯、縦型信号機、自販機、バス停 | [street.py](street.py)、[street_texture.py](street_texture.py) |
| [tram.blend](editable/tram.blend) | 連接式の路面電車、台車、運転席のガラス、行先表示、発光ライン | [tram.py](tram.py)、[tram_texture.py](tram_texture.py) |
| [heritage/](editable/heritage/) | 北大総合博物館、旧控訴院、量子ビヤホールと煙突、第二貯蔵庫群、電脳交響ホール、バイオ大温室 | [heritage.py](heritage.py) |
| [heritage/akarenga.blend](editable/heritage/akarenga.blend)・[akarenga-hall.blend](editable/heritage/akarenga-hall.blend) | 赤れんが庁舎の外観と館内（玄関広間、中央階段、展示室、閲覧室、執務室） | [akarenga.py](akarenga.py) |
| [viaduct/](editable/viaduct/) | 4線高架の標準区間、創成川のアーチ橋、車両基地 | [viaduct.py](viaduct.py) |
| [flora.blend](editable/flora.blend) | ハルニレ、イチョウ、エゾマツ。遠近3段階、2種ずつ | [flora.py](flora.py)、[foliage.py](foliage.py) |
| [fittings.blend](editable/fittings.blend) | 駅ビルと駅の什器、商品、家具、植栽 | [fittings.py](fittings.py)、[relief.py](relief.py) |
| [ground.blend](editable/ground.blend) | 縁石（直線、切り下げ、すり付け、曲がり角）、光る車止め、ベンチ、樹木の根元枠、除雪の雪山 | [ground.py](ground.py) |
| [cars.blend](editable/cars.blend)・[mountains.blend](editable/mountains.blend) | 駐車車両、藻岩山から手稲山までの山並み | [cars.py](cars.py)、[mountains.py](mountains.py) |

表の後半の7組はテクスチャを持ちません。heritage、viaduct、ground、fittings はメッシュ名を `接頭辞.群.材質` とし、[kit.js](../web/kit.js) が材質名に合わせて [surfaces.py](surfaces.py) の壁材を割り当てます。群は `shell`（遠くまで描く外形）、`detail`（近くだけ）、`inside`（館内だけ）です。fittings では `shell1` と `shell2` が中距離と遠距離用の軽い形、`summer` と `winter` が季節ものです。`neon` は昼に消え、夜に光ります。`window` は奥の部屋をシェーダーで描くので、窓の向こうに部屋を作る必要はありません。形を作る道具は [forge.py](forge.py)、書き出したGLBの圧縮は [pack.py](pack.py) にあります。1組だけ作り直すときは `blender -b --factory-startup -P art/heritage.py` のように実行すると、`web/assets/` と `art/editable/` を直接更新します。

### 地面

[paving.py](paving.py) が、舗装11種、絵柄マンホール12種、路面の文字と記号を、メートル単位の高さの図として描きます。出力は `web/assets/surfaces` の5枚で、[paving.js](../web/paving.js) がこれを1つの配列テクスチャに重ねます。スマートフォンでは同時に使えるテクスチャが16枚に限られるためです。どの街区にどの舗装、道路、マンホールを割り当てるかは [paving-plan.js](../web/paving-plan.js) で決め、[street.js](../web/street.js) が描きます。縁石やベンチの配置は [kerbs.js](../web/kerbs.js) にあります。`node tests/ground.mjs` で、図の並び、割り当て、シェーダーの食い違いがないかを確かめます。

### 棚の商品

ゴンドラ、壁面棚、冷蔵ケース、靴、鞄、本の6種類は、商品を `goods` 群として作ります。[relief.py](relief.py) がこれを正面から撮影し、色・向き・奥行きの3枚の画像（`web/assets/surfaces/goods*.webp`）に焼き付けてから、GLB の商品を1枚の面に置き換えます。ゲームでは [relief.js](../web/relief.js) が視線を奥行き画像の中で進め、手前の商品が奥を隠すように描きます。棚板と枠は立体のままです。商品を変えるときは fittings.py を編集して実行し直してください。撮影には Cycles を使い、CPU だけで1〜2分かかります。

街区はプログラムで生成し、Blender モデルを組み合わせています。[district.js](../web/district.js) がプレイヤーの近くに同じ形状を繰り返し配置し、照明、接地影、冬の装飾を管理します。乗車できる駅の列車は [station.js](../web/station.js) で生成し、路面電車のモデルは市街地の路線に使っています。

## 画面に出る絵

店の札と持ち物の絵は [goods.py](goods.py) が86品を作って撮り、[goods_sheet.py](goods_sheet.py) が種類ごとの1枚（`web/assets/ui/goods-*.webp`）と、どこに何があるかの表（`web/goods.js`）にまとめます。札を開いたときに、その種類の1枚だけを読み込みます。

```sh
uv run --with bpy --with pillow python art/goods.py 出力先
python3 art/goods_sheet.py 出力先 着た姿の写真の置き場
```

服・小物・髪型の札は、ゲームの中で実際に着た姿を撮った写真です（`服の番号.png`、髪型は `cut_番号.png`）。2つめの引数を省くと、それ以外の札だけを作り直します。読み込み画面の絵は街で撮った写真を [keyart.py](keyart.py) で仕上げたもの、パネルの隅の霜は [frost.py](frost.py) が描いたものです。

## VRoid

[β Ver AvatarSample_1（Sendagaya Shibu）](https://vroid.pixiv.help/hc/ja/articles/360012381793) はピクシブの CC0 モデルです。[元の VRM](https://github.com/madjin/vrm-samples/blob/e16eb187100149a315ad92c3c9968f1d5baa6c7d/vroid/beta/Sendagaya_Shibu.vrm) を取得したら、リポジトリ直下で `python3 art/shibu.py Sendagaya_Shibu.vrm` を実行します。VRM の利用については公式ページの VRoid Hub 利用規約に関する注記をご確認ください。ゲーム用の GLB には骨格、基本色テクスチャ、まばたきを残しています。テクスチャは [webp.py](webp.py) で WebP に変換します。目や髪などの細かい画像は無劣化、大きな服と肌の画像は品質95です。動作と雪の表現は [avatar.js](../web/avatar.js) で制御します。

## 服・街の人・布

主人公の着替え10着と小物5つは [wardrobe.py](wardrobe.py)、街の人12人と暖かい季節の6人は [people.py](people.py) が縫います。型紙は [clothes.py](clothes.py)、縫う道具は [tailor.py](tailor.py) です。どの服も VRoid の体に沿わせ、骨の重みもそこから取ります。

```sh
python3 art/fabrics.py fabrics                       # 16種の布を1枚に描く。numpy, scipy, pillow を使用
npm install --no-save meshoptimizer@1.3.0            # 圧縮した VRoid の体を Blender 用に開き、できた服を圧縮する
uv run --with bpy python art/wardrobe.py             # people.py と people.py light も同じ
for f in wardrobe people people-light; do node art/pack.mjs web/assets/$f.glb web/assets/$f.glb; done
```

色はモデルに入れません。1頂点4バイトに、色の区画、布の種類、焼いた影、もう1つの陰りだけを持たせます。色と仕上げは [cloth.js](../web/cloth.js) が着る人ごとに塗ります。

- **織り目**: ニット、ウール、綾織り、デニム、ナイロン、革、リブ、ボア、シャツ地、サテン、縄編みを [fabrics.py](fabrics.py) が糸1本ずつ描きます。`web/assets/surfaces/fabrics.webp` の4色に、傾き・影・すれを入れます。布の向きは画像そのものから求めるので、接線のデータは要りません。VRoid の制服にも、元の絵の上から同じ糸を重ねます。
- **光り方**: ウールは縁がほのかに光り、デニムはすれた所に白いよこ糸が出ます。サテンは長くやわらかい光、革とナイロンは締まった光です。
- **毛足**: ニット、ウール、ボアは、5〜10枚の薄い層を1回の描画で重ねて毛を立てます。付くのは主人公と5 m以内の人だけで、画質「軽い」では街の人の分を省きます。
- **布の動き**: スカートとコートの裾は、[drape.js](../web/drape.js) が腰から吊った網として毎秒60回計算します。脚が当たれば押し出され、風や向き直りで揺れます。裾は型紙ごとに決めた高さより上がりません。全力で走るときは、その分だけ布が縦に伸びます。髪は房ごとのばねで揺れます。
- **距離**: 街の人は、約12,000・3,600・1,100三角形の3段階です。点は3つとも共有します。

## まとめて生成する

Linux での生成には Bash、glTF エクスポーター付きの Blender 4.3、Python 3 を使います。システムの Python と Blender の Python の両方に Pillow と NumPy が必要です。文字には Noto Sans CJK Bold、Noto Serif CJK Bold、DejaVu Sans を使用します。既定のフォントパスは Debian の `fonts-noto-cjk` と `fonts-dejavu-core` に合わせています。Blender にパスが通っていない場合は、環境変数 `BLENDER` に実行ファイルのパスを設定してください。

リポジトリ直下で両方の Python 環境を確認し、モデルを生成します。

```sh
python3 -c 'import PIL, numpy'
"${BLENDER:-blender}" -b --factory-startup --python-exit-code 1 --python-expr 'import PIL, numpy'
bash art/build.sh
```

[build.sh](build.sh) は一時ディレクトリでモデルを生成し、Blender ファイルを開き直して画像の内蔵状態を確認します。GLB のヘッダー、メッシュ、埋め込み画像も検査します。出力先は `build/art/` です。別の場所へ出力するには `bash art/build.sh /path/to/output` を実行します。出力先の同名ファイルは上書きされます。

生成元は Python スクリプトです。Blender で手作業の変更を加えた場合は別途保存してください。GLB をリポジトリに入れる前に、[webp.py](webp.py) で画像を WebP に、[squeeze.mjs](squeeze.mjs) で形を圧縮します。既定の出力先で生成した内容を確認してから、次の手順でリポジトリ内のファイルを更新できます。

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

Node.js 24 で `node tests/assets.mjs`、`node tests/ground.mjs`、`node tests/chikaho.mjs`、`node tests/boarding.mjs`、`node tests/snow.mjs`、`node tests/terminal.mjs`、`node tests/station.mjs`、`node tests/mall.mjs`、`node tests/heritage.mjs`、`node tests/landmarks.mjs`、`node tests/tram-loop.mjs` を実行します。別途 Playwright、Chromium、Three.js 0.160.0 がある場合は `node tests/scene.mjs` でスマホ幅のブラウザと、GLB を読み込めない状況を確認できます。Chromium の場所は必要に応じて `CHROMIUM_PATH` で指定します。
