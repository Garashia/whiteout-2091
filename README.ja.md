# 雪都札幌 • WHITEOUT 2091

[3D版で遊ぶ](https://garashia.github.io/whiteout-2091/) · [クラシック2D版](https://garashia.github.io/whiteout-2091/classic.html) · [Blender制作データ](art/README.ja.md) · [English](README.md)

![架空の札幌の駅前広場](docs/screenshots/terminal.jpg)

2091年の架空の札幌を歩くゲームです。冬の並木道を抜けて駅へ向かい、歩道の階段から地下歩行空間「チ・カ・ホ」へ。地上に戻ったら、大通公園を見渡せる展望デッキに上がってみてください。ミッションや制限時間はありません。

## VRoid アバター

ピクシブの [β Ver AvatarSample_1（Sendagaya Shibu）](https://vroid.pixiv.help/hc/ja/articles/360012381793)（CC0）で街を歩けます。**人物** ボタンか **C** キーで人物カメラに切り替え、左右のドラッグで回転、上下でズーム、**目線** で高さを変更できます。歩き出すと通常の視点に戻ります。

[顔のアップ](https://garashia.github.io/whiteout-2091/?camera=portrait) · [全身](https://garashia.github.io/whiteout-2091/?camera=full) · [モデルの出典と変換手順](art/README.ja.md#vroid)

冬は約1分で積雪が深まります。路肩の吹きだまり、車輪が通る濡れた轍、屋根や街灯の雪を見比べてください。[足跡](docs/screenshots/snow.jpg)は直近12歩まで残り、約22秒で薄れます。髪や肩の雪は屋外で約24秒かけて増え、屋内で最長6秒で消えます。積雪は見た目の効果で、歩行面の高さや衝突形状は変わりません。

## 最初の散策

駅前広場から三人称で始まります。自販機のラベルや店先の電飾看板をじっくり見るなら、一人称に切り替えてみてください。

**都市図**には屋外の名所11地点と、駅・地下街・市電などの15地点があります。主な9地点には上部のボタンから直接移動できます。

### 都心の5か所を歩く

[大通公園](https://garashia.github.io/whiteout-2091/?spot=odori)では西2丁目から西へ池や花壇をたどれます。東のテレビ塔ではリフトで展望回廊へ。[狸小路](https://garashia.github.io/whiteout-2091/?spot=tanuki)から駅前通を南へ歩くと[すすきの交差点](https://garashia.github.io/whiteout-2091/?spot=susukino)です。南西角の外階段から3階広場へ上がれます。[赤れんが庁舎](https://garashia.github.io/whiteout-2091/?spot=akarenga)と[時計台](https://garashia.github.io/whiteout-2091/?spot=clock)は正面から入り、2階まで歩けます。

**課題**で散策中のコメントを切り替えます。吹き出しを押すと全文が開き、もう一度押すと閉じます。**デバッグ**で課題を編集・保存し、**地図で読む**で選択したコメントを散策画面に表示できます。[時計台で課題を表示](https://garashia.github.io/whiteout-2091/?spot=clock&issues=1) · [資料、実装範囲と歩行テスト](docs/neo-sapporo.md)

### 地下街から列車まで

[北一条地下街](https://garashia.github.io/whiteout-2091/?spot=arcade_east)で、そば店や書店をのぞいてみてください。東西各140mの通りに24店が並び、中央寄りの12店は裏の歩行空間へ抜けられます。3本の連絡通路のどこからでも中央へ戻れます。店舗は歩いて見学でき、買い物や注文には対応していません。

![北一条地下街の東通り](docs/screenshots/arcade.jpg)

中央の通路を北へ進み、突き当たりの右にある[駅直結階段](https://garashia.github.io/whiteout-2091/?spot=station_link)を上がると1階です。[中央改札](https://garashia.github.io/whiteout-2091/?spot=station_gates)の左手に券売機、右手に[有人窓口と案内所](docs/screenshots/tickets.jpg)があります。発車標の下を通って左折し、西階段から2階へ。右手の最初の階段が[1・2番線](https://garashia.github.io/whiteout-2091/?spot=station_platform)、次が[3・4番線](https://garashia.github.io/whiteout-2091/?spot=station_platform_b)です。

![1階の発車標と中央改札](docs/screenshots/gates.jpg)

3階には長さ236mの島式ホームが2面あります。停車中にホームドアと車両の扉が開いたら、そのまま乗り込めます。車内では一人称に切り替わります。開いた扉から降りるか、**ホームへ戻る**を押すと降車します。改札は自由に通過できます。券売機での購入や窓口の手続きはありません。

[南口広場](https://garashia.github.io/whiteout-2091/?spot=station_south) · [地下連絡口の写真](docs/screenshots/link.jpg) · [3階ホームの写真](docs/screenshots/platform.jpg)

### 市電環状線

[駅前通北](https://garashia.github.io/whiteout-2091/?spot=tram_station)から[狸小路](https://garashia.github.io/whiteout-2091/?spot=tanuki)方面へ走る市電を見られます。架空の複線環状線を3編成が内回り・外回りで走り、全10電停で各6秒停車します。ピンクの線が経路、動く点が車両です。車体と接触すると押し出されます。[窓越しの客室](docs/screenshots/cabin.jpg)には見る角度とともに奥行きが変わるインテリアマッピングを使っています。市電への乗車と信号連動は未実装です。

![ガラスの風よけと電停に停車中の市電](docs/screenshots/tram.jpg)

実在の札幌の地図・時刻表とは異なります。窓口配置は[JR北海道の札幌駅改修計画](https://www.jrhokkaido.co.jp/CM/Info/press/pdf/20260520_KO_sapporostation_renewal.pdf)、電停のガラスや木製ベンチは[札幌市の停留場紹介](https://www.city.sapporo.jp/s363/131349.html)を参考にしました。


## 3D版の操作

| 操作 | キーボード・マウス | タッチ |
| --- | --- | --- |
| 移動・視点 | WASD または矢印で移動、ドラッグで視点操作 | 左側をドラッグして移動、右側で視点操作 |
| 疾走 | Shift 長押し | RUN 長押し |
| ジャンプ | スペース | キーボードのみ |
| 視点切替 | 「三人称」「一人称」をクリック | 同じボタンをタップ |
| 都市図・移動先の選択 | M | 都市図またはレーダー |
| リフト・ホームに戻る | E | その場で表示されるボタン |
| 朝と夜の切替・季節変更 | T・G | 時刻・季節ボタン |
| 駅と列車の編集 | N | 駅・列車編集 |
| 3D上の課題コメント | I | 課題 |
| オブジェクトの確認・メモ | B | デバッグ |

駅の設定とデバッグメモはブラウザに保存されます。サイトデータを消す前に、残したいコメントをデバッグ画面からJSONで書き出してください。

画質が**自動**のときは、負荷が続くと軽量表示に切り替わります。**軽量**では解像度、描画距離、降雪などの粒子数を抑え、濡れた路面の反射計算や重い画面効果を省きます。**高画質**では簡略化した建物を使った反射、ブルーム、光芒を描画します。動作速度は端末によって異なります。

## 手元で遊ぶ

リポジトリ直下で `python3 -m http.server 8080` を実行し、[localhost:8080](http://localhost:8080/) を開きます。3D版はWebGLを使い、Three.js 0.160.0 と glTF ローダーを jsDelivr から読み込みます。駅正面や天窓、店舗、街路設備、路面電車には[Blenderで制作したモデル](art/README.ja.md)を使っています。モデルの読み込みに失敗した箇所は、簡易形状になるか、一部の装飾が省略されます。3D版を起動できない場合は、過去のゲーム画面7枚のプレビューと2D版へのリンクを表示します。

[クラシック2D版](classic.html)は上から街を眺めるCanvasゲームです。HTMLファイルを保存すればオフラインで遊べます。描画と操作は2D版専用です。

3Dシーンは [web/city.js](web/city.js)、操作画面は [web/play.html](web/play.html)、2D版は [web/game.js](web/game.js) で編集します。リポジトリ直下で `python3 export.py` を実行すると、両方のHTMLが更新されます。[Blenderモデルの生成](art/README.ja.md)は別の手順です。

## マップを検査する

Python 3.10 以上と Node.js 22.12 以上で `python3 tools/map_qa.py --out reports` を実行します。`reports/index.html` で経路を確認でき、AIからは `reports/summary.json` を読めます。[マップ検査とオブジェクト管理](tools/README.md#マップ検査とオブジェクト管理)では街の部品検索や駅の追加備品の配置テストもできます。

[Carol](https://github.com/Garashia/carol-engine) のランタイムを利用しています。独自の制作部分は [MIT-0](LICENSE) です。
