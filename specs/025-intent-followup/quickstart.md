# 再実行

ルートで以下を実行する。024の質問と過去の記録は上書きしない。今回の48問は025直下、従来の180問は regression に出力する。

```powershell
node scripts/verify-browser.cjs --clarification-eval
node scripts/verify-browser.cjs --practical
node scripts/verify-browser.cjs --fresh
node scripts/verify-browser.cjs --unseen
node scripts/verify-025.cjs
node scripts/verify-browser.cjs
```

記録を再集計するには `node scripts/clarification-eval.cjs` を使う。既存1,552問は[020の手順](../020-practical-search/quickstart.md)のPowerShellブロックで比較する。

手動では「一社だけ辞退した。随契に変えられる？」を検索し、編集欄を「まだ分かりません」に置き換える。同じ質問を再表示せず参照先を選べることを確認する。続けて「一人もいませんでした」と入力し、原文と元の質問へのリンクを確認する。
