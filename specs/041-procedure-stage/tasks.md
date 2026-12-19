# 041 タスク
## 準備
- [x] T001 specs/041-procedure-stage/research.md に原因を整理
## 共通
- [x] T002 [P] scripts/verify-041.cjs で言い換えの変更前を確認
- [x] T003 [P] scripts/assessment.cjs と scripts/verify-browser.cjs で041を分離
## US1 P1
- [x] T004 [US1] law-search.js で年度・受託後・振出・措置後など7件を識別
## US2 P1
- [x] T005 [US2] law-search.js で徴収停止事由と物品処分3件を識別
## US3 P2
- [x] T006 [US3] scripts/verify-041.cjs で近接事例と残り90件の不変を検証
## 仕上げ
- [x] T007 specs/041-procedure-stage/verification.md に採点と再現結果を記録
## 依存関係
T001後にT002とT003を並行可能。T004、T005は同じ規則群のため順に実施。両方の後にT006、T007。
