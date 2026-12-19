# 再現手順
Gitで1bf69a1を参照できる作業ツリー、Node.js 24、Chromeを用意する。コマンドは[契約](contracts/assessment.md)参照。
1. 新規作成時だけ、設問を準備し --freeze で重複・近似と基準版を確認。既に固定済みならこの作業を省く。
2. ブラウザ評価を実行する。100件取得後、もう一度実行し Exact replay を確認する。失敗時は入力を変えず実行環境とハッシュの差を調べる。
3. results.json の最終経路の表示を事前条件と比較する。review.tsv の各行を設問順に判定し、集計を生成する。
4. 検算コマンドで100件の対応と合計を確認。個別の説明は sufficiency.md、確認の適否は breakdown.md と followups.md で読む。
