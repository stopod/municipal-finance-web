# 再実行

021の検索で実装前に取得した unseen-before.json は固定する。取得用 --unseen-before は既存の記録を上書きしない。ルートで次を実行する。

```powershell
node scripts/verify-browser.cjs --practical
node scripts/verify-browser.cjs --fresh
node scripts/verify-browser.cjs --unseen
node scripts/verify-022.cjs
node scripts/verify-021.cjs
node scripts/verify-practical.cjs
```

出力は022の results.json、fresh-after.json、unseen-after.json。021の検証も変更後の記録は022から読む。従来の1,552問と3画面幅は[020のPowerShellブロック](../020-practical-search/quickstart.md)で再実行する。
