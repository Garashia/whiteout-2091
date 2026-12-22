# 雪都札幌 • WHITEOUT 2091

[English](README.md) · [街を歩く](https://garashia.github.io/whiteout-2091/)

吹雪の架空都市を自由に歩く試作版です。薄野電脳街から北へ進むと大通雪庭へ。ミッションや得点はまだありません。

- スマホではドラッグで歩き、もう一本の指で RUN を押すと走れます。
- PC では WASD または矢印キーで移動、Shift で疾走、M で街区移動。
- 「街区移動」から9地点へ直接移動できます。重いときは「自動」を押して軽量設定へ。

Carol の標準シーンエディタの外で街を生成しています。街の描画と操作は web/game.js、画面は web/play.html を編集してください。変更後に `python3 export.py` で単体版の index.html を再生成できます。
