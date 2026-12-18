# 再実行

保存した記録をリポジトリ直下から再集計する。

```powershell
node scripts/assessment.cjs --assessment-031
node scripts/assessment.cjs --assessment-032
node scripts/assessment.cjs --assessment-032-regression
node scripts/verify-032.cjs
node scripts/verify-027.cjs
node scripts/verify-025.cjs
```

画面を確認する場合は以下を先に実行する。031と同じ入力は after、030と同じ入力は previous に保存する。D7は031の当初の選択条件を使う。100問の記録は既存のファイルと異なれば上書きせず停止する。

```powershell
node scripts/verify-browser.cjs --assessment-032
node scripts/verify-browser.cjs --assessment-032-regression
node scripts/verify-browser.cjs --clarification-eval
node scripts/verify-browser.cjs --practical
node scripts/verify-browser.cjs --fresh
node scripts/verify-browser.cjs --unseen
node scripts/verify-browser.cjs
```
