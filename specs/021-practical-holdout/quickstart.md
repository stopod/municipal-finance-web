# 再実行

020時点の検索で取得した fresh-before.json は固定する。取得時に使った --fresh-before は既存ファイルの上書きを拒否する。現在の版での比較はルートで以下を実行する。

```powershell
node scripts/verify-browser.cjs --practical
node scripts/verify-browser.cjs --fresh
node scripts/verify-021.cjs
node scripts/verify-practical.cjs
node scripts/verify-browser.cjs
```

--practical の出力先はこのディレクトリの results.json に変更した。--fresh は fresh-after.json に保存する。019・020の記録は維持する。既存1,552問の実行には[020の手順](../020-practical-search/quickstart.md)の PowerShell ブロックを使用する。
