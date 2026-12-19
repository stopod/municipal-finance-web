# 038 実装タスク
資料の相対位置は specs/038-intent-routing/。実装ファイルはリポジトリ直下基準。
## 準備
- [x] T001 plan.md で037の誤誘導12件と受入条件を照合
- [x] T002 [P] research.md と contracts/search.md で競合と画面の契約を確認
## 共通基盤
- [x] T003 scripts/verify-038.cjs で別表現・競合のテストを先に実行
- [x] T004 [P] scripts/assessment.cjs と scripts/verify-browser.cjs で037の入力と038の保存先を分離
## US1 直接回答
- [x] T005 [US1] T003後 law-search.js に手続・目的・主体の条件と原文解決を実装
- [x] T006 [US1] scripts/verify-038.cjs で該当項と対照条件を検査
## US2 確認
- [x] T007 [US2] T003後 law-search.js で購入に関する不足条件と定期刊行物の識別を改善
- [x] T008 [US2] scripts/verify-038.cjs で金額・通常買入れとの区別を確認
## US3 評価
- [x] T009 [US3] T004・T006・T008後 results.json を再取得し一致を確認
- [x] T010 [US3] review.tsv の差分採点と sufficiency.md の集計検算
## 仕上げ
- [x] T011 T010後 docs/search-method.md に判断順、verification.md に回帰結果と限界を記録

T003とT004は独立。US1とUS2は同じファイルを扱うため順に進める。各単独試験後に全件評価を行う。
