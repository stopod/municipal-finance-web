# 039 タスク
資料パスは specs/039-complete-answers/ 基準。コードはリポジトリ直下基準。
## 準備
- [x] T001 spec.md に13件・5件・1件の受入条件を記載
- [x] T002 [P] research.md で複合相談の競合と既存の検証方法を調査
## 共通
- [x] T003 scripts/verify-039.cjs に別表現と比較事例を用意し変更前の挙動を観測
- [x] T004 [P] scripts/assessment.cjs と scripts/verify-browser.cjs に039専用の保存先を設定
## US1 不要な確認
- [x] T005 [US1] T003後 law-search.js で判断可能な13件の直接回答を実装
- [x] T006 [US1] scripts/verify-039.cjs で要点と根拠の一致を検査
## US2 説明不足
- [x] T007 [US2] T003後 law-search.js で準用・期限・効力・決定主体・年度の条件を補う
- [x] T008 [US2] scripts/verify-039.cjs で比較相談に必要な根拠も確認
## US3 比較
- [x] T009 [US3] T004・T006・T008後 results.json を2回の取得で照合
- [x] T010 [US3] review.tsv に差分の判断を記録し summary.json と照合
## 完了
- [x] T011 T010後 docs/search-method.md と verification.md に変更内容、回帰結果と限界を記録
T003とT004は独立。US1とUS2は同じ処理を使うため順に実装し、単独試験後にUS3を行う。
