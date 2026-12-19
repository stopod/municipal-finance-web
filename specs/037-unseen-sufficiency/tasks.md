# 037 実施タスク
以下の資料パスは specs/037-unseen-sufficiency/ 基準。スクリプトはリポジトリ直下基準。
## 準備
- [x] T001 plan.md で対象コミット・先行評価・比較単位を確定
- [x] T002 [P] data-model.md と contracts/assessment.md に入出力・判定の順序を定義
## 共通基盤
- [x] T003 scripts/assessment.cjs と scripts/verify-browser.cjs に037を追加し既存の評価先と分離
## US1 未使用の相談
- [x] T004 [P] [US1] cases.txt に10分野100件と補足40文、期待値を準備
- [x] T005 [P] [US1] scripts/verify-037.cjs で重複拒否と近似照合を実装
- [x] T006 [US1] T004・T005後に novelty.json を確認し freeze.json を確定。重複0と収録原文の存在を確認
## US2 検索記録
- [x] T007 [US2] T003・T006後に results.json を取得。経路別の件数を確認
- [x] T008 [US2] 再取得で results.json が完全一致することを確認
## US3 十分性
- [x] T009 [US3] T007後に review.tsv に全件の根拠と説明を評価し判定理由を記録
- [x] T010 [US3] T009後に sufficiency.md と summary.json の集計を独立に検算
## 完了判定
- [x] T011 T008・T010後に verification.md で受入条件、限界、改善候補を確認し差分検査
## 依存と実施方針
T001・T002後、T003〜T005は独立。T006までを最初の検査単位とする。T008とT009は保存画面を共有して独立に進められる。完了には全タスクを要する。
