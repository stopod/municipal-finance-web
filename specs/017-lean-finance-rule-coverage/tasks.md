# タスク：自治体財務会計の法令判定をLean 4に集約する

## 書式とパス

`[ID] [P] [USn] 変更内容とパス` を使用する。`[P]` は独立して進められる作業。コードのパスはリポジトリルート、文書のパスはこのディレクトリが基準。

## フェーズ1　準備

- [x] T001 `spec.md`、`plan.md`、`research.md`、`data-model.md`、`contracts/rule-ui.md`、`quickstart.md` を整合させる。

## フェーズ2　基盤

- [x] T002 `scripts/inventory-finance-provisions.cjs` と既存評価を照合し、判断台帳の初期版を `inventory.md` に作る。[データモデルの判断.ID、判断.根拠、判断.状態、判断.必要資料](data-model.md)に従う。
- [x] T003 [P] `lean/FinanceRules.lean` と `finance-rule-inputs.js` を照合し、既存判定でブラウザー側に残る法令条件を `verification.md` に記録する。

## フェーズ3　US1 検索から状態と根拠へ（P1）

**独立した検証**　代表質問と別の自然文から、対応済み、未実装、資料不足の3例を確認する。

- [x] T004 [US1] `law-search.js` と `search.js` で、台帳の判断に対応する根拠と確認資料を検索結果から追えるようにする。[データモデルの判断.根拠、判断.必要資料](data-model.md)に従う。
- [x] T005 [US1] `evaluation/` と `scripts/evaluate-law-search.cjs` で代表質問、別の自然文、根拠不足を評価し、結果を記録する。

## フェーズ4　US2 案件の事実と照合する（P1）

**独立した検証**　契約金額の一致・超過・上限の矛盾・未入力と、期限や手続での境界・例外を確認する。

- [x] T006 [US2] `lean/FinanceRules.lean`、`finance-rule-inputs.js`、`scripts/build-finance-rule-tables.cjs` で既存の金額の比較と上限条件をLeanに集約し、生成表を使用する。[データモデルの判定入力.確認状態、判定結果.状態](data-model.md)に従う。
- [x] T007 [US2] `lean/FinanceRules.lean` と `finance-rule-ui.js` で、台帳で根拠・入力を確認した条件・期限・手続を実装する。[データモデルの判定結果.不足事項](data-model.md)に従い、根拠と該当・非該当・未確認を表示する。
- [x] T008 [US2] `scripts/verify-finance-rule-inputs.cjs` で正常・境界・例外・不足状態を検証する。

## フェーズ5　US3 法令改正の影響を追う（P2）

**独立した検証**　旧版・新版で、影響する判断と入力を共通にした結果の差を再現する。

- [x] T009 [US3] `scripts/finance-rule-sources.cjs` と版の生成データで、判定の根拠依存と変更検出を更新する。[データモデルの参照版.適用期間、参照版.リビジョン](data-model.md)に従う。
- [x] T010 [US3] `scripts/verify-finance-rule-inputs.cjs` と `quickstart.md` に版未確認、改正日前後、影響する判断の再検証を記録する。

## フェーズ6　横断検証

- [x] T011 `scripts/verify-browser.cjs` でPC・スマホ相当の検索から原文まで確認し、既存検索評価を再実行する。
- [x] T012 `verification.md` と `inventory.md` を照合し、完了条件、未確認の資料、実装済みの確認範囲を記録する。

## 依存関係と実行順

- T001後にT002とT003を並行実施できる。T004→T005はT002に依存する。
- T006はT003に依存する。T007はT002とT006に依存し、T008でUS2の評価を通す。
- T009→T010は判定の根拠が決まるT007に依存する。T011→T012はUS1〜US3の検証後に進める。

## 実装戦略

US1の台帳とUS2の既存判定で、根拠とLeanの接続を検証する。次に台帳の判断ごとに判定と画面を追加する。最初の実装段階と各ストーリーは独立に検証し、最終完了は仕様のSC-001〜SC-004で判定する。
