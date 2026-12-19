# 040 実装タスク
資料は specs/040-unseen-review/ 配下、コードはリポジトリ直下を基準にする。
## 準備
- [x] T001 plan.md に比較コミット、分野、受入条件を記録
- [x] T002 [P] data-model.md と contracts/assessment.md に判定規則と入力契約を確定
## 共通
- [x] T003 scripts/assessment.cjs と scripts/verify-browser.cjs で入出力を分離
## US1 未使用の相談
- [x] T004 [P] [US1] cases.txt に100問と補足40文、原文の期待値と必須条件を記載
- [x] T005 [P] [US1] scripts/verify-040.cjs で比較元と照合手段を設定
- [x] T006 [US1] T004・T005後 novelty.json の近似を点検し freeze.json を保存
## US2 画面
- [x] T007 [US2] T003・T006後 results.json に全経路の画面を取得
- [x] T008 [US2] 再取得で results.json と一致することを確認
## US3 採点
- [x] T009 [US3] T007後 review.tsv に全判定と理由を記録
- [x] T010 [US3] summary.json と sufficiency.md の件数と根拠順位を検算
## 完了
- [x] T011 T008・T010後 verification.md に結果、限界、改善順を記載
T003〜T005は独立。T006までに入力を点検する。T008とT009は固定済み記録から実施できる。
