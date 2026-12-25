# 街の暮らし: 進みぐあいと、これから

「人が暮らしている街」を目指す作業の現在地です。続きから始められるよう、設計も残します。

## できていること

| 内容 | 主なファイル |
| --- | --- |
| 住民11人との会話、店員、通行人。時間と季節で居場所と服が変わる | `web/cast.js` `web/crowd.js` `web/people.js` `web/life.js` `art/people.py` |
| 自販機、ベンチ、所持金、手帳（ブラウザに保存） | `web/drinks.js` `web/purse.js` `web/life-ui.js` |
| 市電とバス3路線の乗車、車内の移動、着席、案内放送 | `web/rides.js` `web/bus-line.js` `web/vehicles.js` `art/vehicles.py` |
| 丸北百貨店: 3階建ての売場、服8種×3色、小物4種、化粧5項目、大食堂 | `web/store.js` `web/wardrobe.js` `web/mirror.js` `art/wardrobe.py` |

着替えは、全身一式の服を同じ瞬間に制服と入れ替える方式です。脱いだ状態は存在しません。

## これから

1. **駅と列車**: `web/assets/vehicles/express.glb`（車体、座席、先頭3種）は作成済み。`web/station.js` の `NeoTrainFleet` の箱型車両を `createCoachwork` に置き換える。券売機とロッカーも加える。
2. **遠出12か所**: 稚内、旭川、帯広、釧路、根室、小樽、函館、苫小牧、留寿都、ニセコ、室蘭、洞爺湖。
   - 券売機で行き先を買うと、次にその特急が入線する。行き先ごとに名前、塗色、内装を変える
   - 車内を歩ける移動場面（車内販売、駅弁、流れる景色）をはさみ、その間に行き先の地図を読む
   - 行き先は街から離れた座標に1か所だけ置き、帰るときに片づける。`web/interiors.js` に `setAway(world)` を加え、床と当たり判定を任せる
   - `web/life.js` は `host.away()` が返す `{id, road, posts, benches, way}` をすでに読む
   - 駅のスタンプを `purse.data.stamps` に集める

## 直したい細部

- 白髪の人物が帽子をかぶると、髪が少し突き抜ける
- 夜、遠くの人の顔が明るく見えることがある
- すすきのの屋台は人だけで、屋台そのものがまだない

## 確かめ方

`tests/*.mjs` を Node で実行します。暮らしに関わるのは `tests/life.mjs` です。画面の検証は `tests/scene.mjs` と `tests/steady.mjs`（点滅の検出）で行います。`tests/test_face_spec.py` は、以前の人物モデルとともに削除された `face_spec` を読むため動きません。
