# 検証の実行
Node.js 24、Chrome、037の固定資料があるリポジトリ直下で実行する。
1. node scripts/verify-038.cjs --rules で主体・手続・目的の対照例を実行する。
2. node scripts/verify-browser.cjs --assessment-038 を2回実行し、2回目に Exact replay が出ることを確認する。
3. 画面と事前の必要条件を照合して review.tsv の判定を確認し、node scripts/assessment.cjs --assessment-038 で集計表を再生成する。
4. node scripts/verify-038.cjs で解消12件、従来の十分69件、補足経路と判定数を検査する。
5. [回帰コマンド](../032-clause-precision/quickstart.md)の手作成・生成セットを実行し、同じ期待値で失敗がないか確認する。
