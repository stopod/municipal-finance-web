# 再実行

030と同じ検索処理・画面・法令データでリポジトリ直下から実行する。保存済みの記録は次の2行で集計できる。

```powershell
node scripts/assessment.cjs --assessment-031
node scripts/assessment.cjs --assessment-031 --check-choice
```

Chromeで再現する場合は以下の順で実行する。初回と異なる画面記録は上書きせず停止する。

```powershell
node scripts/verify-browser.cjs --assessment-031
node scripts/verify-browser.cjs --assessment-031 --check-choice
```

通常は入力ファイルの選択パターンを使う。補足検査はD7だけ「支出する年度」に限定し、追加の選択画面を除いて通常記録との一致を検査する。出力名の先頭に `choice-` を付け、通常の結果と区別する。今後の改善比較では同一の条件同士を比較する。
