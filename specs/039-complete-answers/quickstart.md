# 再実行
Node.js 24、Chrome、037と038の資料があるリポジトリ直下で実行する。
1. node scripts/verify-039.cjs --rules で対象別の言い換えと競合条件を検査する。
2. node scripts/verify-browser.cjs --assessment-039 を2回実行し Exact replay を確認する。
3. review.tsv を事前条件と照合後、node scripts/assessment.cjs --assessment-039 で集計し、node scripts/verify-039.cjs で検算する。
4. [既存の回帰手順](../032-clause-precision/quickstart.md)の手作成・生成セットを実行する。
