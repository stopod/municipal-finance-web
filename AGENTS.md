# 開発の進め方

このプロジェクトの機能開発と自律作業は、GitHub Spec Kit の Codex 用スキルに沿って進める。

1. 機能を追加したり要件を変えたりする場合は、`$speckit-specify` で対象範囲と完成条件を `spec.md` に記録する。
2. `$speckit-plan` で実装方針と検証方法を `plan.md` にまとめ、`$speckit-tasks` で依存関係と完了条件を含む `tasks.md` を用意する。既存文書がある場合は、変更に関係する箇所を更新する。
3. `$speckit-implement` でタスクを依存順に進める。完了条件を検証できたタスクにチェックを付け、確認結果と残作業を記録する。再開時は文書と現状を照合し、未完了のタスクから続ける。
4. 自律作業の Goal には、対象機能、参照する Spec Kit 文書、完了条件、検証方法を含める。機能の完了は、仕様の受け入れ条件と実際の確認結果を照合して判断する。

現在の機能は[法令検索の反復評価](specs/004-law-search-evaluation/spec.md)。[基本設計](specs/004-law-search-evaluation/plan.md)、[実装タスク](specs/004-law-search-evaluation/tasks.md)、[検証と再実行手順](specs/004-law-search-evaluation/verification.md)は同じディレクトリにある。[根拠付き法令検索](specs/002-grounded-law-search/spec.md)と[職員向け物品購入の下調べ](specs/003-staff-procurement/spec.md)も参照する。

現行実装の全体構成、法令XMLの取得・保存先、検索処理の流れは[アーキテクチャ](docs/architecture.md)を参照する。

検索まわりを変更する場合は[法令検索方式](docs/search-method.md)を参照し、同じ評価セットで前後を比較する。

完了済みの機能ディレクトリは当時の要件と検証結果の記録として扱う。新しい機能や追加要件は別の機能ディレクトリに記録し、前提となる仕様をリンクする。検索画面の[ジャンル別の想定質問集](specs/005-question-sidebar/spec.md)と[関連する検索だけに解説を表示する仕様](specs/006-contextual-guide/spec.md)を参照できる。
