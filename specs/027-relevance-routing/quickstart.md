# 再検証

リポジトリ直下で実行する。最初の2行は保存済みの画面記録を再集計する。改修前の画面記録はそのまま保持する。

```powershell
node scripts/assessment.cjs --assessment-before
node scripts/assessment.cjs
node scripts/verify-027.cjs
```

027の画面を再取得する場合は以下の順に実行する。別の実装を比較する場合は記録先を新しい機能ディレクトリに変更する。

```powershell
node scripts/verify-browser.cjs --assessment
node scripts/verify-browser.cjs --clarification-eval
node scripts/verify-browser.cjs --practical
node scripts/verify-browser.cjs --fresh
node scripts/verify-browser.cjs --unseen
node scripts/verify-027.cjs
node scripts/verify-browser.cjs
```
