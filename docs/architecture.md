# 自治体財務会計の法令検索のアーキテクチャ

少額随意契約へのLean 4導入は、[導入ロードマップ](lean-roadmap.md)にまとめる。

### 根拠付き検索から条件確認へ

検索結果に対応する根拠条項が含まれる場合、論点に応じて「確認事項」または「条件判定」を表示する。資料や手続を照合するだけの論点では、事実の再入力を求めず、対象・確認項目・資料・原文を並べる。適用版、金額、日付、事実の組合せなどから結果を導く論点には判定フォームを用意する。[018の仕様](../specs/018-decision-guidance/spec.md)を参照。判定表は [Lean の定義と証明](../lean/FinanceRules.lean)から生成する。ブラウザーは入力した整数円の大小や、各事実の確認状態を判定表に照合する。法令の参照先と上限額は、e-Govから取得し確認した版にひもづけて別に管理する。

```mermaid
flowchart LR
  Search["自然文検索・根拠条項"] --> Guide{"論点の確認方法"}
  Guide -->|資料・手続を照合| Checklist["確認事項・資料・収録版の原文"]
  Guide -->|入力から結果を導く| Form["適用日・案件の事実・資料名"]
  Form --> Version{"適用日に確認済みの版があるか"}
  Version -->|ある| Check["入力を検証し判定表を参照"]
  Version -->|ない| Missing["適用日と原文の確認を案内"]
  Lean["Leanの仕様・証明"] --> Check
  Sources["e-Gov固定版と別表"] --> Version
  Check --> Result["条件の結果・不足情報・原文リンク"]
```

案件の入力はブラウザーのフォーム内に保持する。検索のURLや保存領域には含めない。参照版を更新するときは、[再検証手順](../specs/015-finance-search-and-verified-rules/verification.md)で判定に必要な条項の差分を確認する。

この文書は、同梱しているローカル版の実装を説明します。機能の目的と完成条件は[機能仕様](../specs/002-grounded-law-search/spec.md)、実装方針は[基本設計](../specs/002-grounded-law-search/plan.md)、確認済みの入力例は[検証記録](../specs/002-grounded-law-search/verification.md)を参照してください。

## システムアーキテクチャ

システムには、編集者が行う**法令データの更新**と、利用者が行う**ブラウザー内の検索**があります。外部通信が発生するのは、編集者が取り込みを実行するときと、利用者がe-Gov原文のリンクを開くときです。

```mermaid
flowchart LR
    subgraph External["外部"]
        API["e-Gov 法令API v2"]
        Original["e-Gov 法令検索<br/>参照版の原文"]
    end
    subgraph Import["編集者のPC・取り込み時"]
        PS["PowerShell 7<br/>scripts/import-laws.ps1"]
        XML["メモリ上の法令XML<br/>本則・別表の構造を抽出"]
        PS --> XML
    end
    subgraph Browser["利用者のPC・ブラウザー"]
        Page["index.html / styles.css"]
        View["search.js<br/>入力・表示"]
        Engine["law-search.js<br/>検索・参照解決・要点抽出"]
        Page --> View
        View -->|"質問"| Engine
        Engine -->|"根拠・要点・確認事項"| View
    end
    PS -->|"法令IDと取得基準日"| API
    API -->|"法令XMLと版情報"| PS
    XML -->|"抽出した本文とメタデータを書き出す"| Corpus["content/law-corpus.js<br/>検索用スナップショット"]
    Corpus -->|"ページ読み込み時に利用"| Engine
    View -->|"原文リンクを選択"| Original
```

[検索ページ](../index.html)はファイルとして直接開けます。検索エンジン、表示処理、検索用データは静的ファイルとして同梱しています。サーバー、データベース、外部のAIサービスを起動する必要はありません。検索語は `index.html?q=...` のURLに入り、ブラウザー内のJavaScriptが読み取ります。

## XMLはどこにあるか

**元のXMLはe-Gov法令APIから取得し、PowerShellのメモリ上で処理しています。リポジトリに保存している生成物は [content/law-corpus.js](../content/law-corpus.js) です。** このファイルの中身は `const lawCorpus = …` で、JSON形式の検索用データをブラウザーから読み込めるようにしています。

[取り込みスクリプト](../scripts/import-laws.ps1)が行う処理は次のとおりです。

1. `GET /api/2/law_data/{法令ID}?asof=YYYY-MM-DD&law_full_text_format=xml` を、地方自治法と地方自治法施行令に対して実行します。
2. レスポンスの `law_full_text` を読みます。XML文字列ならそのまま、Base64ならUTF-8に復号し、`[xml]$xml` として解析します。
3. `/Law/LawBody/MainProvision` 配下の条から項・号・細目の本文を、`/Law/LawBody/AppdxTable` から表の行を抽出します。別表に対応条文の情報があれば、行データに保持します。
4. レスポンスの `revision_info` から版IDと施行日を取得します。両法令の解析が終わったら、本文とメタデータを1つのJavaScriptファイルに書き出します。[e-Gov 法令API Version 2](https://laws.e-gov.go.jp/api/2/swagger-ui/index.html)

| 法令 | 同梱データの版 | 施行日 | 検索単位数 |
| --- | --- | --- | ---: |
| 地方自治法 | `322AC0000000067_20261203_508AC0000000027` | 2026-12-03 | 2,313 |
| 地方自治法施行令 | `322CO0000000016_20261001_508CO0000000274` | 2026-10-01 | 1,256 |

同梱データの取得条件 `asOf` は2026年12月12日です。表の施行日はAPIが返した各参照版の日付です。特定の案件にどの版が適用されるかは、案件の時点と附則・経過措置を確認します。

### 参照版のXMLを手元で見る

次は、同梱している地方自治法の**固定版ID**を指定して、PowerShell 7で元のXMLを確認する例です。`$xmlText` のまま調べることも、最後の行を使って現在のフォルダーに書き出すこともできます。施行令を調べるときは表の施行令の版IDに置き換えます。

```powershell
$revision = '322AC0000000067_20261203_508AC0000000027'
$response = Invoke-RestMethod "https://laws.e-gov.go.jp/api/2/law_data/${revision}?law_full_text_format=xml"
$xmlText = $response.law_full_text
if (!$xmlText.StartsWith('<')) {
    $xmlText = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($xmlText))
}
Set-Content -LiteralPath "./$revision.xml" -Value $xmlText -Encoding utf8
```

## アプリケーションアーキテクチャ

| ファイル | 責務 |
| --- | --- |
| [scripts/import-laws.ps1](../scripts/import-laws.ps1) | e-Govからの取得、XMLの解析、版情報の検査、検索用ファイルの生成 |
| [content/law-corpus.js](../content/law-corpus.js) | 取得条件、法令ごとの版と原文URL、検索単位の本文・位置 |
| [index.html](../index.html)・[styles.css](../styles.css) | 検索フォーム、要点・根拠の表示領域、画面幅に応じた表示 |
| [law-search.js](../law-search.js) | 入力の正規化、採点、参照解決、質問に合わせた要点抽出、根拠不足の判定 |
| [search.js](../search.js) | URLからの検索語の取得、検索の実行、結果のDOM描画と原文へのリンク |
| [scripts/verify-browser.cjs](../scripts/verify-browser.cjs) | Chromeで両画面幅の入力・出力・根拠リンクを再検証 |

`index.html` は `law-corpus.js` → `law-search.js` → `search.js` の順で読み込みます。表示処理は `createLawSearch(lawCorpus)` が返す検索関数を呼び出し、次の情報を受け取ります。

| 戻り値 | 画面での使い方 |
| --- | --- |
| `evidence` | 根拠カードを作る。参照を通じて追加した項目には関連元 `via` を示す |
| `points` | 質問に関連する要点を並べ、各要点を対応する根拠カードにつなぐ |
| `gaps` | 該当する別表の行が分からない場合や、質問の前提が曖昧な場合などに案内を出す |
| `local` | 自治体の規則や案件資料での追加確認の案内を表示する |

条文の検索単位には `article`、`paragraph`、必要に応じて `item`、`subitem`、そして `caption` と `text` があります。別表の単位には `table`、`row`、`category`、対応条文を示す `relatedArticle`、`text` があります。たとえば `article: "167_2"`、`paragraph: "1"`、`item: "1"` は第167条の2第1項第1号です。固定版の原文URLは各法令のメタデータが持ち、根拠カードが条・項・号または別表の行を併記します。

## 検索時のフローチャート

採点式、起点の優先順、要点の抽出、改修時の比較方法は[法令検索方式](search-method.md)を参照してください。

```mermaid
flowchart TD
    A["検索フォームを送信<br/>index.html?q=…"] --> B{"入力があるか"}
    B -->|"空白のみ"| C["入力を案内"]
    B -->|"入力あり"| D["NFKC正規化・空白除去<br/>条番号の解析と日本語の語句分割"]
    D --> E{"条・項・号の指定として解釈できるか"}
    E -->|"はい"| F["法令名や条・項・号で絞り込み"]
    F --> O["根拠カードを表示<br/>施行日・版固定の原文リンク"]
    E -->|"いいえ"| G["検索語を補う<br/>例：備品・購入 → 財産の買入れ"]
    G --> H["本文・見出し・別表の行を採点"]
    H --> I{"関連する根拠を特定できるか"}
    I -->|"該当なし・前提が曖昧"| J["検索語や前提の再確認を案内"]
    I -->|"はい"| K["起点の根拠を選ぶ<br/>条文の引用・委任・別表を照合"]
    K --> L["関連する条・項・号、表の行を追加<br/>確認が必要な箇所を記録"]
    L --> M{"質問に対応する要点を抽出できるか"}
    M -->|"はい"| N["金額・期限・手続などの焦点に合わせ<br/>順序や選ぶ箇所を調整"]
    M -->|"根拠候補のみ"| O
    N --> O
    O --> P["必要に応じて根拠不足や<br/>自治体・案件で確認する資料を表示"]
```

- **候補の順位付け**。単語分割と漢字のまとまりから語句を取り出し、出現する検索単位が少ない語や見出しに一致する語の点を高くします。金額に関する入力では、予定価格と別表の関係を示す条項や金額のある表の行に追加点を与えます。JavaScriptがブラウザー内で検索単位を走査します。
- **参照の解決**。収録した法令の明示的な条番号、一部の相対参照（「前項」など）、施行令から地方自治法を引用する箇所、別表と対応条文の関係を使います。解決した候補を根拠カードとして追加します。
- **要点の抽出**。根拠本文から質問の焦点に関係する項目を選びます。表の金額の表記を整えたり、予定価格の比較条件を読みやすくしたりします。金額を尋ねる入力では、対応する表の行を先に出します。原文は根拠カードで確認できます。

### 実際の検索例

「備品を買うときに入札を省ける金額はいくらですか」の場合、購入関連の語から別表第五「財産の買入れ」が候補に入り、その対応条文で別表を参照する施行令第167条の2第1項第1号を起点に選びます。第1項の柱書から地方自治法第234条第2項を確認し、第1号から別表の該当行を追加します。表示は、別表の金額の要点が先で、予定価格と自治体規則の額の関係が続きます。表の「市町村」の定義も別の根拠カードで示します。[検証記録](../specs/002-grounded-law-search/verification.md)

## 更新と適用範囲

法令を更新する場合は、プロジェクト直下で `pwsh -NoProfile -File scripts/import-laws.ps1 -AsOf YYYY-MM-DD` を実行し、生成された版・施行日と変更箇所を原文に照合します。続けて `node scripts/verify-browser.cjs` で検索と表示を再確認します。

検索対象は同梱した地方自治法・施行令の本則と別表です。附則、他の法令、自治体の規則を調べる場合はリンク先の原文や対象自治体の資料を確認します。語句の補正と参照の解決には実装済みの規則を使うため、表現や参照の書き方によっては根拠を拾い切れない場合があります。

## GitHub Pagesでの配信

[配信ワークフロー](../.github/workflows/pages.yml)は、サイトで使うHTML・CSS・JavaScriptと法令データを成果物にまとめます。評価結果、開発文書、取り込みスクリプトは成果物に含めません。新しいページや画像を追加するときは、組み立てステップのファイル一覧も更新します。

質問集は、対象の評価結果から `node scripts/build-question-catalog.cjs` で生成します。配信するのは質問文・分類を格納した `content/question-catalog.js` です。質問集を追加更新したら `node scripts/build-question-catalog.cjs --check` で生成元との一致を確認します。[質問集の仕様](../specs/010-complete-question-catalog/spec.md)

公開時は、リポジトリの **Settings → Pages → Source** で **GitHub Actions** を選び、**Actions → Deploy site to GitHub Pages → Run workflow** で `main` を指定します。ワークフローの手動実行が公開の起点です。[GitHubの公開元設定](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

## 職員向け物品購入の下調べ

[職員向け画面](../staff-procurement.html)は、検索の入口と少額随意契約の解説から開けます。国の根拠と参照版を `law-corpus.js` から取り出し、[秋田市の資料データ](../content/akita-procurement.js)に登録した規則・決裁規程と確認事項を表示します。[画面の処理](../staff-procurement.js)は案件の日付をフォームから読み、根拠と未確認事項から確認メモを組み立てます。案件の日付はページ内で保持し、利用者のコピー操作でメモを端末のクリップボードへ渡します。一般検索のURL入力とは別の流れです。

[職員向け機能の仕様](../specs/003-staff-procurement/spec.md) · [運用手順と庁内試行前の確認](../specs/003-staff-procurement/operations.md)
