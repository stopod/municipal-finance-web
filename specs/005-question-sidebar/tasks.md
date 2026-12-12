# 実装タスク：ジャンル別の想定質問集

[機能仕様](spec.md) · [基本設計](plan.md)

- [x] T001 `index.html` に3ジャンル・7問を追加し、既存の検索と結果見出しにつなぐ。（FR-001、FR-002）
- [x] T002 `styles.css` と `search.js` でPC・スマートフォン相当の配置、開閉と選択中の表示を実装する。T001に依存。（FR-002、FR-003）
- [x] T003 `scripts/verify-browser.cjs` で全7問と既存検索を両画面幅で検証し、[検証記録](verification.md)に残す。T002に依存。（SC-001、SC-002）
