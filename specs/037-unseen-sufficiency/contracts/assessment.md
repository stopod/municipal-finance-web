# 037 評価コマンドの契約
リポジトリ直下で実行する。通常は終了コード0。不正な件数、重複、指紋不一致、再取得の差、採点矛盾は非0で停止する。成績が低くても完走は成功。
- node scripts/verify-037.cjs --freeze は初回のみ設問と規則を固定する。既存の固定値を置換しない。
- node scripts/verify-browser.cjs --assessment-037 は固定値を確認し、初回に results.json を保存する。2回目は同一性を確認する。
- node scripts/assessment.cjs --assessment-037 は画面記録から集計を再生成する。review.tsv があれば全100件の判定を要求する。
- node scripts/verify-037.cjs は保存結果と採点表を検算する。
利用者向けUI、通信、URLの仕様は変更しない。
