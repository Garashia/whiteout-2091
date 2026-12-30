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

## 人をつくる

主人公、着替え11着、髪型7つ、小物、街の人（頭7、髪11、服18）は、Blender を使わず [figures.py](figures.py) が数値から直接組み立てます。

```sh
pip install numpy scipy pillow
npm install --no-save meshoptimizer@1.3.0
python3 art/figures.py                    # 全部（4コアで約1分）。hero worn cuts extras surfaces town を付けると一部だけ
```

| [figure/](figure/) の中 | 役目 |
| --- | --- |
| `body.py` `rig.py` | 関節の位置、仕立て用の胴、52本の骨。どの人も骨の名前と順番が同じ |
| `head.py` `face.py` | 顔の輪郭、まぶた・まつげ・口、頬紅の絵、光の回り込みで影の形を決める「影の地図」 |
| `hair.py` `strands.py` | 髪。つむじから1枚で流れ、下だけが房に割れる |
| `cloth.py` `wear.py` `weaves.py` | 服を縫う道具、主人公の服、織り目 |
| `town.py` `extras.py` | 街の人、ベレー帽やヘッドホン |

色はモデルに入れず、1頂点4バイトに「色の区画・焼いた影・素材・線の太さ」だけを持たせます。[figure.js](../web/figure.js) が持ち主ごとの色を塗るので、36個の部品から何百人もの違う人が出せます（[people.js](../web/people.js)）。

### 絵柄の決まりごと

街全体を1人の描き手が描いたように見せるため、全員が同じ決まりを通ります。

- **顔**: 正面、斜め、横の3つで輪郭を測って合わせます。頬からあご先はほぼ直線、先端だけを小さく丸めます。[contour.py](figure/contour.py) が11方向から見た輪郭のへこみとうねりを数字で出すので、首を振っても線が崩れないかを確かめられます。
- **影**: 顔の影は法線で決めず、光が何度回り込んだらその点が影に入るかを描いた1枚の地図で決めます。前髪の影は、髪だけを写した小さな奥行きの絵から落とします。境目は短く、日なたと日かげの2色だけです。
- **目**: 虹彩も目の開きも、丸ではなく角の取れた台形です。上はほぼ黒、中ほどに色、下に明るい三日月。瞳は暗い側に沈め、光は大1つと小1つを両目の同じ場所に置きます。
- **髪**: 上は1枚の面、下だけが割れます。広い房は長く、細い房は短く、すき間は大小まちまち。前髪は3〜9房。上の層が下の層に影を落とします。
- **結った髪**: 頭頂から垂らさず、結び目を中心にした放射状の1枚で作ります（`combed`）。毛流れも溝もツヤも結び目へ集まり、もみあげと襟足の後れ毛が肌との境目をほどきます。
- **口**: 下唇だけが丸い弓形に下がり、口角はほとんど動きません。歯は上に細く見せるだけ。せりふの言葉から笑顔・困り顔・おどろき・きりっとした顔を選び、言い終わるまで口が動きます（[life.js](../web/life.js) の `speaks`）。
- **色**: 街の仕上げの処理は雪と街灯に合わせてあり、白を抑えて黄色くします。人の色はその分を先に打ち消すので、決めた色がそのまま画面に出ます。

### やってはいけない形

新しい髪型や顔を足すときは、正面・斜め・横・後ろ・真上の5方向を描いて、次に当てはまらないかを見ます。

| 避けること | どう見えるか | このゲームでの対策 |
| --- | --- | --- |
| 房を1本ずつ頭頂から垂らす | 彫刻刀で彫った木、すだれ | `layer` が1枚の面を途中から割る |
| 同じ幅・同じ間隔 | 作り物 | 幅の並び `WIDE` と割れる高さ `OPEN` は隣どうしが必ず違う |
| 頭より一回り大きい球のまま | ヘルメット | 耳の下で首に寄せ、肩でまた開く |
| 丸い毛先、細長い房 | バナナ、ひも | 毛先は曲がった刃。細い房は短くする |
| 層が1枚、影がない | プラスチック | 2〜3層にして、上の層の影を焼く |
| 強すぎる光の輪 | ペンキのたれ | 幅の広い弱い帯に、短い芯だけを足す |
| まだらな顔の影、ぼけた境目 | 汚れ | 影の地図と短い境目 |
| 的のような瞳、平らな虹彩 | 死んだ目 | 上を暗く、光は2つだけ |

プログラムや生成AIに人を作らせると、上に加えて決まった失敗が出ます。

- 箱と筒を組んだだけの服と腕になる。髪は帽子のように頭に載る。
- 何も言わないと欧米風の顔に寄り、目が縮んで白目が増える。
- 左右対称で、どこも同じ細かさ、色も同じ量になる。主役の形と色を決め、ほかは引く。
- 正面だけが整い、斜めと後ろが崩れる。
- 陰影が色の絵に焼き付き、光が動いても影が動かない。
- 手が開いたまま固まり、指が同じ角度で並ぶ。小指へ向かって少しずつ深く曲げ、指を寄せ、手の甲を少し前へ向ける。
- しぐさだけで物がない。スマートフォンを見る人には端末を、掃く人にはほうきを持たせ（[held.js](../web/held.js)）、飲み口と箸の先は唇の骨から逆算する（[pose.js](../web/pose.js)）。
- 作った本人が「良くできた」と言う。画像を見る自己採点は当てにならないので、寸法を測り、資料と並べて見る。
- 注意されると反対側へ振り切れる。とがったあごを直すと、むくんだ顔になる。直す量は測って決める。

### 調べた資料

作り方の考え方は、このリポジトリの持ち主による [あかね 3D](https://github.com/Garashia/akane-character-3d) と [睡蓮 / Suiren 3D](https://github.com/Garashia/suiren-character-3d) の制作記録から学びました。形、絵、コードはどちらからも写していません。

- 輪郭と影: [ギルティギアシリーズのアニメ調キャラモデリングTIPS](https://www.docswell.com/s/ASW_Academy/5D2VY6-GG-Modeling)、[ゲームメーカーズの講演記事](https://gamemakers.jp/article/2025_05_15_102922/)、[知乎: 二次元の顔の影](https://zhuanlan.zhihu.com/p/646243678)、[対称性を使った顔の補正の論文](https://doi.org/10.3390/sym11050664)
- 髪: [アニメの髪を1本ずつの制御点で表す研究 CHARM](https://arxiv.org/abs/2509.21114)、[フィギュアの髪の彫り方](https://crafters.hrysbasics.com/figure-hair-sculpting)、[ゼノブレイド3の髪の光](https://gamemakers.jp/article/2023_03_22_33475/)、[学園アイドルマスターの陰影](https://cgworld.jp/article/202410-cedec-imas.html)
- 目: [CLIP STUDIO TIPS 2674](https://tips.clip-studio.com/ja-jp/articles/2674)、[同 10248](https://tips.clip-studio.com/ja-jp/articles/10248)
- 失敗例: [トゥーンの色が濁る理由](https://note.com/chlora/n/nf71feed6b567)、[3DCodeBench（コードで3Dを作るAIの評価）](https://arxiv.org/html/2606.01057v1)、[AIでイラストを3D化したら似なかった](https://fixit.co.jp/insights/ai-character-3d-generation-failure/)、[Claudeでアニメ調キャラを作った記録](https://saka2jp.vercel.app/tech-blog/claude-builds-anime-3d-character/)、[AIの3Dモデルの髪と布](https://assethub.io/zh/blog/ai-3d-hair-cloth-thin-geometry)

## まとめて生成する

Linux での生成には Bash、glTF エクスポーター付きの Blender 4.3、Python 3 を使います。システムの Python と Blender の Python の両方に Pillow と NumPy が必要です。文字には Noto Sans CJK Bold、Noto Serif CJK Bold、DejaVu Sans を使用します。既定のフォントパスは Debian の `fonts-noto-cjk` と `fonts-dejavu-core` に合わせています。Blender にパスが通っていない場合は、環境変数 `BLENDER` に実行ファイルのパスを設定してください。

リポジトリ直下で両方の Python 環境を確認し、モデルを生成します。

```sh
python3 -c 'import PIL, numpy'
"${BLENDER:-blender}" -b --factory-startup --python-exit-code 1 --python-expr 'import PIL, numpy'
bash art/build.sh
```

[build.sh](build.sh) は一時ディレクトリでモデルを生成し、Blender ファイルを開き直して画像の内蔵状態を確認します。GLB のヘッダー、メッシュ、埋め込み画像も検査します。出力先は `build/art/` です。別の場所へ出力するには `bash art/build.sh /path/to/output` を実行します。出力先の同名ファイルは上書きされます。

生成元は Python スクリプトです。Blender で手作業の変更を加えた場合は別途保存してください。既定の出力先で生成した内容を確認してから、次の手順でリポジトリ内のファイルを更新できます。人のモデルは `figures.py` が最初から圧縮して書き出します。ほかの GLB は、リポジトリに入れる前に [webp.py](webp.py) と [squeeze.mjs](squeeze.mjs) を順に通してください。

```sh
cp build/art/{architecture,street,tram}.blend art/editable/
cp build/art/{architecture,street,tram}.glb web/assets/
python3 -m http.server 8080
```

[localhost:8080](http://localhost:8080/) を開いて再読み込みし、駅前、冬の並木、路面電車、人を一人称と三人称で確認します。ブラウザのコンソールで `JSON.parse(document.body.dataset.models)` を実行すると、各モデルの読み込み状態が分かります。失敗した場合は簡易形状になったり、一部の装飾が省略されたりします。

## 編集時の注意点

- 1単位は1メートルです。Blender では Z 軸、書き出した GLB では Y 軸が上を向きます。
- 建築と街路設備は、Blender 上で見比べやすいように並べてあります。ゲーム用の書き出しには各部品の配置基準点を使います。差し替えるときは、ゲームが参照するメッシュ名と原点を保ってください。
- 文字、塗装の摩耗、発光の模様はテクスチャに描き込んであります。街路標識、バス時刻表、信号の色は固定です。駅の発車案内はゲーム内で更新されます。
- 次の自動生成でも変更を残したい場合は、該当の生成スクリプトを編集するか、手作業で書き出したモデルを別に管理してください。

## 駅と市電の編集

[駅と地下街の組み立て](../web/terminal.js)では、配置と衝突判定をメートル単位で定義し、近傍の部品を材質ごとにまとめて描画します。[地下街](../web/underground.js)や[改札](../web/terminal-hall.js)の修正は各モジュールに加えてください。[市電](../web/tram-loop.js)の運行・線路・接触判定は同じ経路を参照します。[車内](../web/tram-cabin.js)はGLBの車体ローカル座標と窓のUV範囲に依存します。編集後はリポジトリ直下で `python3 export.py` を実行して2D版にも反映してください。

## 検証

Node.js 24 で `node tests/assets.mjs`、`node tests/ground.mjs`、`node tests/chikaho.mjs`、`node tests/boarding.mjs`、`node tests/snow.mjs`、`node tests/terminal.mjs`、`node tests/station.mjs`、`node tests/mall.mjs`、`node tests/heritage.mjs`、`node tests/landmarks.mjs`、`node tests/tram-loop.mjs` を実行します。別途 Playwright、Chromium、Three.js 0.160.0 がある場合は `node tests/scene.mjs` でスマホ幅のブラウザと、GLB を読み込めない状況を確認できます。Chromium の場所は必要に応じて `CHROMIUM_PATH` で指定します。
