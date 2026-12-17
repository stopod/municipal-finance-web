# 再実行手順

リポジトリ直下で実行する。ブラウザーの記録先は023。022までの比較元は上書きしない。

```powershell
node scripts/verify-browser.cjs --practical
node scripts/verify-browser.cjs --fresh
node scripts/verify-browser.cjs --unseen
node scripts/verify-023.cjs
node scripts/verify-022.cjs
node scripts/verify-browser.cjs
```

既存1,552問は[020の手順](../020-practical-search/quickstart.md)のPowerShellブロックで再評価する。画面で試すには「次年度まで持ち越したい工事がある。豪雨で現場に入れない」を検索する。年度内に完了できない選択肢から原文を開き、元の質問に戻って「繰越明許費」に書き換えて再検索する。
