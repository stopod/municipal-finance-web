# 検証ガイド

## 前提

ルートの `lean-toolchain` に記載されたLeanとNode.jsを用意する。判定データの照合にはe-Govの確認済みの固定版を使用する。ブラウザー検証にはChromeを使用する。

## 検証シナリオ

1. `node scripts/build-finance-rule-tables.cjs --check` を実行する。Leanの証明をビルドし、生成データが一致することを確認する。
2. `node scripts/verify-finance-rule-inputs.cjs` を実行する。同額、上限超過、入力不足、改正前後の切替で期待どおりの状態になることを確認する。
3. `node scripts/verify-browser.cjs` を実行する。検索、判定入力、結果、適用日、原文への導線がPCとスマホ相当で成立することを確認する。
4. 追加する判断ごとに台帳と評価を更新し、既存の検索評価と同じ条件で比較する。

## 判定台帳の再生成

リポジトリルートで `node scripts/inventory-finance-decisions.cjs | Set-Content -Encoding utf8 specs/017-lean-finance-rule-coverage/inventory.md` を実行する。検索論点の状態と、収録法令から照合した項・号・別表の行を確認する。論点IDがない根拠単位も原文を読み、独立した判断、必要資料、例外、期限が見つかったら台帳の対象に加える。

外部監査と公の施設の規定は、検索評価から参照されているかにかかわらず、項・号単位で一覧に載る。「論点・判断の登録がない単位」から、未登録の条件や手続を確認できる。「関連規定の選別待ち」は、関連性の照合が残っている収録単位を示す。

本文から見つけた判断を検索に追加したら、代表質問と別の自然文を `evaluation/roadmap-benchmarks.cjs` に登録する。検索評価を通過した質問を質問集へ反映するには、次を実行する。

```powershell
$feature = 'specs/017-lean-finance-rule-coverage'
foreach ($set in 'development', 'holdout') {
    node scripts/evaluate-law-search.cjs --suite roadmap --set $set --strict --json "$feature/roadmap-$set-verified.json"
    if ($LASTEXITCODE) { throw "検索評価に失敗しました ($set)" }
}
node scripts/build-question-catalog.cjs
```

## 法令改正と根拠の再確認

1. `node scripts/finance-rule-sources.cjs compare <利用中のコーパス> <変更後のコーパス>` で、条項本文と別表の変更、影響する判定・検索論点を確認する。
2. 対象期間・法令版の設定を更新したら、Leanの判定、根拠条項、案件資料の案内、境界・未入力と旧版・新版の検証結果を照合する。
3. `node scripts/finance-rule-sources.cjs fingerprints <改正前コーパス> <改正後コーパス> <現行コーパス>` は確認候補を標準出力に表示する。根拠と判定を照合した版・ルールについて、`evaluation/reviewed-rule-fingerprints.json` を更新する。
4. 同じ引数で `build`、`check` を実行する。確認記録のない本文や別表では処理がエラーになり、生成データは更新されない。
5. `node scripts/verify-finance-source-review.cjs <改正前コーパス> <改正後コーパス> <現行コーパス>` を実行すると、現行版の本文または根拠範囲内の号番号を検証用コピーで変えた場合に、正しい判定が差分に出て、確認が済むまで通過しないことを再現できる。

条番号が移動した場合は、旧版のリビジョンと根拠を対応づける。たとえば法人・信託の提出書類では、2025年4月1日の確認版と現行収録版を `compare` に渡すと、施行令第173条の5から第173条の6への移動が `renumbered` として出る。ブラウザーの判定フォームで案件の適用日を切り替え、表示される条番号と原文リンクの版を確認する。
