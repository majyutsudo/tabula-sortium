# TABULA コンテンツ編集

`manual.html` は操作説明書です。文章を直接編集できます。段落は `<p>`、見出しは `<h3>` を使用します。プログラムの変更やバージョン番号の更新は不要です。

`cards/tarot.json` はタロット78枚の標準解説です。カードIDは変更せず、`body`（本文・正逆キーワード）と `source`（典拠）を編集してください。JSON内の改行は `\n` で表します。利用者が保存した個別解説は標準解説より優先されます。

`cards/playing-cards.json` と `cards/lenormand.json` はプレイングカード54枚とルノルマン36枚の標準解説です。編集方法はタロットと同じです。

`decks/introductions.json` は標準デッキの由来・解説です。`spreads/guides.json` は標準スプレッド16種の解説・典拠・使用方法・備考です。IDとスプレッド名は変更せず、文章欄を編集してください。配置や配札の定義は別管理です。

`dice/casting-guides.json` は標準投擲法の名称と解説です。各IDの配列は名称、解説の順です。図形や領域の定義は変更しません。

`dice/dice-reading-notes.json` は数と神秘学・占星術キーワード、`dice/dice-meanings.json` は占星術・八卦・六十四卦の解釈、`dice/zhouyi-text.json` は周易原文と典拠、`dice/zhouyi-line-guides.json` と `dice/zhouyi-statement-guides.json` は爻辞・卦辞の解釈です。配列の順番は出目や卦番号に対応するので変更しないでください。

`lots/ganzan-100.json` は元三大師百籤100首の漢詩（body）、現代語訳（translation）、解釈例（interpretation）、吉凶（fortune）、典拠（source）、校訂注記（note）と籤・筒の解説です。IDと件数は変更しないでください。既存の保存占例はその時点の資料を保持します。

外部化時点の資料控えは `docs/reference/content-original/` にあります。参照・手動復旧専用で、通常の編集先ではありません。

`about.html` と `copyright.html` はAboutと著作権・免責表記です。ボタンID（aboutLegal、aboutBack）とバージョン表示ID（aboutVersion）は維持してください。
