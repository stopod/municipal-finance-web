# 評価CLI
リポジトリ直下から実行する。正常終了0。重複、指紋不一致、取得画面の相違、採点の矛盾は非0で停止する。
- node scripts/verify-040.cjs --preview は近似例を表示し、--freeze は初回だけ事前記録を書き込む。
- node scripts/verify-browser.cjs --assessment-040 は初回に画面を保存し再実行で照合する。
- node scripts/assessment.cjs --assessment-040 は保存済み画面を集計し、review.tsv があれば100件の理由と表示を出力する。
- node scripts/verify-040.cjs は保存後の整合性検査。037のコマンドと保存先は従来どおり。
