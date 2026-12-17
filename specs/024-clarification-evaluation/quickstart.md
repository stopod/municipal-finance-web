ルートで node scripts/verify-browser.cjs --clarification-eval を実行する。

実行済みの results.json からは node scripts/clarification-eval.cjs で再集計し、breakdown.md を再生成できる。ブラウザーで再実行すると両方を上書きする。cases.tsv の各列は [データ定義](data-model.md) を参照。回答は表示ラベルで一意に絞れた場合だけ選択する。補足入力は全文を補足済み相談に書き換える。補足済み相談にまで質問された場合は「改めて確認です。」を付ける診断を別集計する。
