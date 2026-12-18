node scripts/verify-browser.cjs --assessment-030 で記録し node scripts/assessment.cjs --assessment-030 で再集計。node scripts/verify-030.cjs で比較する。

保存済みの比較を再実行する場合は次の順で実行する。

```powershell
node scripts/assessment.cjs --assessment-030
node scripts/verify-030.cjs
node scripts/verify-027.cjs
node scripts/verify-025.cjs
```

画面記録を更新する場合は事前に以下を実行する。別の実装を評価する場合は出力先を分ける。

```powershell
node scripts/verify-browser.cjs --assessment-030
node scripts/verify-browser.cjs --clarification-eval
node scripts/verify-browser.cjs --practical
node scripts/verify-browser.cjs --fresh
node scripts/verify-browser.cjs --unseen
node scripts/verify-browser.cjs
```
