# 034 再検証
ルートで Node.js と Chrome を使用する。

1. node scripts/verify-browser.cjs --assessment-034 で保存画面と再取得結果を照合する。
2. node scripts/assessment.cjs --assessment-034 で集計・採点表を再生成する。変更時は事前基準と表示を読み、review.tsv の判断を見直す。
3. node scripts/verify-034.cjs で初回不変、両経路の表示、出典対応、否定・競合・単独検索を検査する。
4. node scripts/verify-browser.cjs --clarification-eval で相談ペア48件を再取得する。node scripts/verify-browser.cjs で3画面幅を検査する。
5. 手作成・生成セットは[032の手順](../032-clause-precision/quickstart.md)の評価コマンドを使う。032のハッシュ照合には当時の版が必要。
