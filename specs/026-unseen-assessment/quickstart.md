node scripts/verify-browser.cjs --assessment で実行し node scripts/assessment.cjs で再集計する。

リポジトリ直下で実行する。NodeとChromeが必要。初回は results.json を保存し、再実行時は上書きせず一致を検査する。再集計は breakdown.md、followups.md、summary.json を生成する。質問セットと検索ファイルのハッシュを確認するため、検索改修後の再評価は比較先を別に用意する。
