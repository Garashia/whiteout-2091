# 雪都札幌 • WHITEOUT 2091

[3D版で遊ぶ](https://garashia.github.io/whiteout-2091/) · [クラシック2D版](https://garashia.github.io/whiteout-2091/classic.html) · [Blender制作データ](art/README.ja.md) · [English](README.md)

![ネオ札幌超電導駅の南口広場](docs/screenshots/terminal.jpg)

2091年の架空の街「ネオ札幌」を歩くゲームです。冬の並木道を抜けて駅へ向かい、歩道の階段から地下歩行空間「チ・カ・ホ」へ。地上に戻ったら、テレビ塔のエレベーターで大通公園を見渡せる展望デッキに上がってみてください。ミッションや制限時間はありません。

## VRoid アバター

ピクシブの [β Ver AvatarSample_1（Sendagaya Shibu）](https://vroid.pixiv.help/hc/ja/articles/360012381793)（CC0）で街を歩けます。メニューの **自分の姿を見る** か **C** キーで人物カメラに切り替え、左右のドラッグで回転、上下でズーム、**目線** で高さを変更できます。歩き出すと通常の視点に戻ります。

[顔のアップ](https://garashia.github.io/whiteout-2091/?camera=portrait) · [全身](https://garashia.github.io/whiteout-2091/?camera=full) · [モデルの出典と変換手順](art/README.ja.md#vroid)

冬は約1分で積雪が深まります。路肩の吹きだまり、車輪が通る濡れた轍、屋根や街灯の雪を見比べてください。[足跡](docs/screenshots/snow.jpg)は直近12歩まで残り、約22秒で薄れます。髪や肩の雪は屋外で約24秒かけて増え、屋内で最長6秒で消えます。積雪は見た目の効果で、歩行面の高さや衝突形状は変わりません。

## 最初の散策

駅前広場から三人称で始まります。自販機のラベルや店先の電飾看板をじっくり見るなら、一人称に切り替えてみてください。

左上の丸い地図を押すと開く**都市図**には屋外の名所11地点と、駅・地下街・市電などの15地点があります。ドラッグで移動、ホイールかピンチで拡大し、地下から4階までの階を切り替えられます。拡大すると駅の間取りや店名が読めます。ピンか右の一覧を押すと移動します。

一覧の「お店・暮らし」からは化粧の椅子・試着の鏡・大食堂・屋台・券売機などへ、「市電・バスの停留所」からは各停留所へも移動できます。特急で出かけた先では、都市図がその町の地図に変わり、見どころとお店、札幌へ帰る項目が並びます。

![階を切り替えられる都市図](docs/screenshots/atlas.jpg)

### 都心の5か所を歩く

[大通公園](https://garashia.github.io/whiteout-2091/?spot=odori)では西2丁目から西へ池や花壇をたどれます。東のテレビ塔ではエレベーターで展望回廊へ。[狸小路](https://garashia.github.io/whiteout-2091/?spot=tanuki)から駅前通を南へ歩くと[すすきの交差点](https://garashia.github.io/whiteout-2091/?spot=susukino)です。南西角の外階段から3階広場へ上がれます。[赤れんが庁舎](https://garashia.github.io/whiteout-2091/?spot=akarenga)と[時計台](https://garashia.github.io/whiteout-2091/?spot=clock)は正面から入り、2階まで歩けます。赤れんが庁舎の館内には展示室、閲覧室、執務室があります。

![雪の夜の赤れんが庁舎](docs/screenshots/akarenga.jpg)

![赤れんが庁舎の玄関広間と中央階段](docs/screenshots/akarenga-hall.jpg)

メニューのいちばん下は、街をつくる人むけです。**課題の付箋**で散策中のコメントを切り替えます。吹き出しを押すと全文が開き、もう一度押すと閉じます。**検査**で課題を編集・保存し、**地図で読む**で選択したコメントを散策画面に表示できます。[時計台で課題を表示](https://garashia.github.io/whiteout-2091/?spot=clock&issues=1) · [資料、実装範囲と歩行テスト](docs/neo-sapporo.md)

### 足元を楽しむ

地面は地区ごとに変わります。舗装は16通り、道路は8種類、敷地は7種類。交差点には一つずつ形の違う雪の結晶があり、すすきのの交差点は斜めにも渡れます。駅前からは6本の光の線が、赤れんが庁舎、狸小路、すすきの、時計台、テレビ塔、創成川まで案内します。

![駅前広場の雪の結晶](docs/screenshots/ground.jpg)

駅前広場の結晶は、歩くと足元から光の輪が広がります。時計台の前庭の文字盤は日本時間を指します。歩道の絵柄マンホールは踏むと図柄が集まり、全12種。見つけた図柄はブラウザが覚えています。冬は、駅前通の歩道、横断歩道、マンホールの雪だけが融雪の熱で消えます。

![東の地区の回路模様の歩道と給電レーン](docs/screenshots/circuit.jpg)

### 街で一日を過ごす

人や店に近づいて **E**（またはボタン）で話す、買う、座る。**P** で手帳が開きます。

- 自販機の飲み物、市電と3路線のバス、丸北百貨店での着替えと化粧と食事
- お金が足りないときは、街の人か店員に「バイトない?」と聞くと、ほぼ何もしない仕事で日給がもらえます
- 駅の指定席券売機で乗車券を買うと、その特急がホームで待ちます。車内を歩き、駅弁を買い、稚内・旭川・帯広・釧路・根室・小樽・函館・苫小牧・留寿都・ニセコ・室蘭・洞爺湖の12か所へ。どの街も専用の地図で、運河クルーズ、ロープウェイ、ペンギンの散歩、気球、カヌー、観覧車とコースター、スケート、スキー、白い橋のカート、湖の遊覧船と花火などに乗ったり参加したりできます

![夜の函館、八幡坂](docs/screenshots/hakodate.jpg)

進みぐあいと残りの作業は [docs/life.ja.md](docs/life.ja.md) にあります。

### 煉瓦と石と、2091年の灯り

[開拓赤煉瓦・量子ビヤホール](https://garashia.github.io/whiteout-2091/?spot=brewery_hall)は西の大扉から入れます。木の小屋組の下に、超電導の冷却環を巻いた銅の仕込み釜が3基並びます。すすきのの南西にある豊平大正公会堂・電脳交響ホールは、北の玄関から客席を抜けて舞台へ上がれます。植物園の電脳バイオ大温室は東西の扉を通り抜けられます。北大総合博物館、大通西の資料館、第二貯蔵庫群は外観だけです。

どの建物も昼は煉瓦と石、夜は軒やアーチに沿ったネオンが灯ります。

![夜の量子ビヤホール](docs/screenshots/brewery.jpg)

![量子ビヤホールの館内](docs/screenshots/beerhall.jpg)

### 地下街から列車まで

[北一条地下街](https://garashia.github.io/whiteout-2091/?spot=arcade_east)で、そば店や書店をのぞいてみてください。東西各140mの通りに24店が並び、中央寄りの12店は裏の歩行空間へ抜けられます。3本の連絡通路のどこからでも中央へ戻れます。店舗は歩いて見学でき、買い物や注文には対応していません。

![北一条地下街の東通り](docs/screenshots/arcade.jpg)

中央の通路を北へ進み、突き当たりの右にある[駅直結階段](https://garashia.github.io/whiteout-2091/?spot=station_link)を上がると1階です。[中央改札](https://garashia.github.io/whiteout-2091/?spot=station_gates)の左手に券売機、右手に[有人窓口と案内所](docs/screenshots/tickets.jpg)があります。改札を抜けたら、東西どちらかのエスカレーターか階段で2階へ。2階からは、手前が[1・2番線](https://garashia.github.io/whiteout-2091/?spot=station_platform)、奥が[3・4番線](https://garashia.github.io/whiteout-2091/?spot=station_platform_b)です。各ホームへはエレベーターでも上がれます。扉の前で待ち、籠に乗ったら行き先の階を選んでください。

![1階の発車標と中央改札](docs/screenshots/gates.jpg)

3階には長さ236mの島式ホームが2面あります。停車中にホームドアと車両の扉が開いたら、そのまま乗り込めます。車内では一人称に切り替わります。開いた扉から降りるか、**ホームへ戻る**を押すと降車します。改札は自由に通過できます。券売機での購入や窓口の手続きはありません。

駅の東隣はネオ札幌駅ビルです。1〜4階に79店が並び、エスカレーターとエレベーターでつながっています。38階の展望室へは直通エレベーターで上がれます。3階は駅の2階と連絡橋で結ばれています。買い物はできません。

![ネオ札幌駅ビルの館内](docs/screenshots/mall.jpg)

4本の線路は1本ずつ独立した高架で街を横切り、創成川をアーチ橋で渡って、東西の端の車両基地へ入ります。

![夏の高架](docs/screenshots/viaduct.jpg)

[南口広場](https://garashia.github.io/whiteout-2091/?spot=station_south) · [地下連絡口の写真](docs/screenshots/link.jpg) · [3階ホームの写真](docs/screenshots/platform.jpg)

### 市電環状線

[駅前通北](https://garashia.github.io/whiteout-2091/?spot=tram_station)から[狸小路](https://garashia.github.io/whiteout-2091/?spot=tanuki)方面へ走る市電を見られます。架空の複線環状線を3編成が内回り・外回りで走り、全10電停で各6秒停車します。都市図では緑の線が経路、動く点が車両です。車体と接触すると押し出されます。[窓越しの客室](docs/screenshots/cabin.jpg)には見る角度とともに奥行きが変わるインテリアマッピングを使っています。市電への乗車と信号連動は未実装です。

![ガラスの風よけと電停に停車中の市電](docs/screenshots/tram.jpg)

実在の札幌の地図・時刻表とは異なります。窓口配置は[JR北海道の札幌駅改修計画](https://www.jrhokkaido.co.jp/CM/Info/press/pdf/20260520_KO_sapporostation_renewal.pdf)、電停のガラスや木製ベンチは[札幌市の停留場紹介](https://www.city.sapporo.jp/s363/131349.html)を参考にしました。


## 3D版の操作

| 操作 | キーボード・マウス | タッチ |
| --- | --- | --- |
| 移動・視点 | WASD または矢印で移動、ドラッグで視点操作 | 左側をドラッグして移動、右側で視点操作 |
| 疾走 | Shift 長押し | 走る人の印を長押し |
| ジャンプ | スペース | キーボードのみ |
| 視点切替 | メニューの「視点」 | メニューの「視点」 |
| 都市図・移動先の選択 | M | 左上の丸い地図 |
| 話す・使う・乗る・エレベーター | E | その場で表示されるボタン |
| 手帳・持ち物 | P | 右上のかばん |
| 自分の姿 | C | 右上の人の印 |
| 朝と夜の切替・季節変更 | T・G | メニューの「時刻」「季節」 |
| 駅と列車の編集 | N | メニューの「駅と列車」 |
| 3D上の課題コメント | I | メニューの「課題の付箋」 |
| オブジェクトの確認・メモ | B | メニューの「検査」 |

駅の設定と検査のメモはブラウザに保存されます。サイトデータを消す前に、残したいコメントを検査の画面からJSONで書き出してください。

画質が**自動**のときは、負荷が続くと軽量表示に切り替わります。**軽い**では解像度、描画距離、降雪などの粒子数を抑え、濡れた路面の反射計算や重い画面効果を省きます。**高画質**では簡略化した建物を使った反射、ブルーム、光芒を描画します。動作速度は端末によって異なります。

## 画面のつくり

歩いている間、画面に重なるのは左上の丸い地図と地名、右上の3つの丸、指を置くところだけです。あとは必要なときに出て、すぐ引っこみます。

- くり返し出てくる星は、時計台や赤れんが庁舎に付いている開拓使の五稜星。小さいスタンプのメダルから読み込み画面まで、同じ形を使います。
- パネルは燻したガラスで、角に霜が張ります。色は雪の白、真鍮、朱の3つ。
- 売りものはすべて[Blenderで作った絵](art/goods.py)で、値段の高さによって札の地の色が変わります。服と髪型の札は、本人が実際に着た姿です。
- 会話は映像の上に出る字幕。カメラは文字や選択肢のない場所に相手の顔を置きます。
- メニューと「おしゃれ」では、街に立つ本人が横に並びます。
- 手帳（持ち物・おしゃれ・手帳・遠出・速度）は1冊にまとまっていて、P で開きます。
- 出てくる動きは0.4秒、引っこむ動きはその半分。「視差効果を減らす」の設定では動きません。

![歩いているとき、会話、店、メニュー](docs/screenshots/interface.jpg)

色と形は [web/play.html](web/play.html) の先頭、会話・店・手帳は [web/life-ui.js](web/life-ui.js) で決めています。文字は [Zen Kaku Gothic New](https://github.com/googlefonts/zen-kakugothic)、[Shippori Mincho](https://github.com/fontdasu/ShipporiMincho)、[Barlow Semi Condensed](https://github.com/jpt/barlow)（[SIL Open Font License](web/assets/fonts/OFL.txt)）を、使う文字だけに切り詰めたものです。新しい漢字を足したら [subset.py](web/assets/fonts/subset.py) を実行し直してください。それまでは、その字だけ端末の書体で出ます。アイコンは [Phosphor](https://phosphoricons.com/)（[MIT](web/assets/ui/phosphor-license.txt)）です。読み込み画面の絵は街の中で撮って [keyart.py](art/keyart.py) で仕上げ、霜は [frost.py](art/frost.py) で描きました。

## 手元で遊ぶ

リポジトリ直下で `python3 -m http.server 8080` を実行し、[localhost:8080](http://localhost:8080/) を開きます。3D版はWebGLを使い、Three.js 0.160.0 と glTF ローダーを jsDelivr から読み込みます。駅正面、街路設備、路面電車、樹木、什器、歴史的建造物、高架には[Blenderで制作したモデル](art/README.ja.md)を使います。最初の読み込み画面では周囲の景色に必要なモデルだけを待ち、離れた建物は近づいたときに読み込みます。「先に歩き始める」を押すと、残りを待たずに始められます。モデルの読み込みに失敗した箇所は、簡易形状になるか、一部の装飾が省略されます。3D版を起動できない場合は、過去のゲーム画面7枚のプレビューと2D版へのリンクを表示します。

[クラシック2D版](classic.html)は上から街を眺めるCanvasゲームです。HTMLファイルを保存すればオフラインで遊べます。描画と操作は2D版専用です。

3Dシーンは [web/city.js](web/city.js)、操作画面は [web/play.html](web/play.html)、2D版は [web/game.js](web/game.js) で編集します。リポジトリ直下で `python3 export.py` を実行すると、両方のHTMLが更新されます。[Blenderモデルの生成](art/README.ja.md)は別の手順です。

## マップを検査する

Python 3.10 以上と Node.js 22.12 以上で `python3 tools/map_qa.py --out reports` を実行します。`reports/index.html` で経路を確認でき、AIからは `reports/summary.json` を読めます。[マップ検査とオブジェクト管理](tools/README.md#マップ検査とオブジェクト管理)では街の部品検索や駅の追加備品の配置テストもできます。

[Carol](https://github.com/Garashia/carol-engine) のランタイムを利用しています。独自の制作部分は [MIT-0](LICENSE) です。
