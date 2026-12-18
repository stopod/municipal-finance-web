# 再検証

032の検索処理・画面・法令を使い、リポジトリ直下で実行する。

```powershell
node scripts/assessment.cjs --assessment-033
node scripts/verify-browser.cjs --assessment-033
```

1行目は保存済みの画面記録から集計する。2行目はChromeで実際に選択・復帰・文章補足を行い、既存記録と異なる場合は上書きせず停止する。実装、法令、入力と採点規則のハッシュを照合する。

cases.txt は031と同じ入力形式の末尾にタブ区切りで必要な説明を持つ。review.tsv はID、判定記号、理由の順。内容評価は[事前基準](data-model.md)と[記録](results.json)に基づく目視判定。スクリプトは判定の整合性を確認し、[集計と設問別表示](sufficiency.md)を再生成する。変更後の検索を評価する際は出力先を分け、説明を新たに採点する。
