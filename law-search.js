// Each route pairs a concrete situation with corpus references and a separate local check.
// Reference tuples contain law ID, article, paragraph and optional item.
function practicalSearch(query, provision, act, order) {
  if (/第?[0-9〇一二三四五六七八九十百]+条|自宅|個人の買い物|民間企業/u.test(query)) return;
  const law = (article, paragraph = "1") => [act, article, paragraph];
  const decree = (article, paragraph = "1", item) => [order, article, paragraph, item];
  const contract = item => [decree("167_2", "1", item), decree("167_2"), law("234", "2")];
  const routes = [
    [/(?:庁舎|施設|校舎).{0,8}(?:鍵|扉|ドア).{0,6}(?:壊|故障).{0,8}(?:即|至急|緊急|すぐ)/u,
      contract("5"), "緊急に修理が必要な状況と競争入札を待てない理由を記録し、契約規則の緊急時の決裁手順を確認してください。"],
    [/(?:前任者|上司|担当者).{0,6}(?:推薦|紹介).{0,8}(?:委託先|業者|契約先)/u,
      [law("234"), law("234", "2"), decree("167_2", "1", "2")],
      "推薦とは別に、仕様や契約の性質から競争入札に適さない理由があるか、契約規則と選定記録を確認してください。"],
    [/見積先の数と見積書の要否|見積.{0,12}(?:社|者).{0,5}(?:返事|回答|返信)|購入.{0,5}見積書.{0,5}何(?:社|者|通)|相見積.{0,6}(?:断|拒否|辞退)|(?:ネット|価格画面|通販).{0,12}見積書.{0,4}省略/u,
      [law("234", "2"), decree("167_2")],
      "随意契約を検討する場合の参考条文です。見積先の数や見積書の要否はここでは決まりません。依頼数・回答数・辞退の記録を整理し、代替資料や省略の条件を契約規則・事務要領で確認してください。"],
    [/落札.{0,8}契約書.{0,10}前.{0,6}(?:着工|着手|作業)/u,
      [law("234", "5"), law("232_3")],
      "落札日と契約の確定日を分け、双方の記名押印や電子記録の措置、着工指示の有無を契約規則と契約書で確認してください。"],
    [/(?:委託|成果物|報告書).{0,18}(?:検収|納品検査)|請求書.{0,6}(?:だけ|のみ).{0,6}履行確認/u,
      [law("234_2"), law("232_4", "2")],
      "仕様書と納品物を照合し、履行確認の担当者、検査調書の要否、支払いに必要な記録を契約規則で確認してください。"],
    [/発注.{0,6}年度内.{0,12}(?:来|翌|次)年度.{0,6}(?:届|納入|納品)/u,
      [decree("143"), decree("143", "1", "4"), law("220", "3")],
      "発注日、納品予定日、履行完了日から会計年度所属を確認し、年度をまたぐ契約の予算措置を財務規則と予算書で確認してください。"],
    [/(?:前|昨)年度.{0,8}(?:支払|支出).{0,6}(?:5|五)月末/u,
      [law("235_5"), decree("165_7")],
      "対象年度と出納閉鎖日を確認し、支払伝票の提出期限と内部の締切を会計規則で確認してください。"],
    [/同じ款.{0,14}(?:動か|回せ|振替)/u,
      [law("220", "2")],
      "予算書で同じ款の中でも項をまたぐかを調べ、流用の定めと財務規則の決裁区分を確認してください。"],
    [/工事.{0,10}(?:雪|災害|大雨).{0,10}(?:止|中断|遅).{0,10}(?:持ち越|繰り?越)/u,
      [law("220", "3"), law("213"), decree("150", "3"), decree("146", "2")],
      "年度内の支出負担行為、遅延の経緯と避けがたい事故に当たる事情を記録し、予算書の繰越明許費と繰越計算書の手続を確認してください。"],
    [/(?:想定外|予想外|臨時).{0,6}(?:除雪|復旧)費.{0,8}(?:工面|財源|足り)/u,
      [law("217"), law("217", "2"), law("218")],
      "既存予算の不足額と議会の否決の有無を整理し、予備費の充用や補正予算の手順を財務規則で確認してください。"],
    [/(?:コピー機|複合機|機器).{0,6}(?:[2-9]|[1-9]\d+|[二三四五六七八九十])年(?:間)?.{0,4}(?:リース|借り|賃借)/u,
      [law("234_3"), decree("167_17"), law("214")],
      "長期継続契約の対象に機器の賃借が含まれるか条例を確認し、年度別の予算額と債務負担行為の設定を予算書で確認してください。"],
    [/(?:先に|先行).{0,5}(?:注文|発注).{0,8}(?:後|あと).{0,5}(?:決裁|起案)|予算.{0,8}前に(?:注文|発注)/u,
      [law("232_3")],
      "予算の成立と配当、注文日、決裁の状況を記録し、財務規則の支出負担行為の手順を確認してください。発注済みなら経緯を添えて会計担当に相談してください。"],
    [/資金前渡.{0,10}(?:切手|郵便代)/u,
      [decree("161"), decree("161", "1", "17"), law("232_5", "2")],
      "切手購入に現金が必要な理由を整理し、対象経費、受払簿、精算の手順を会計規則で確認してください。"],
    [/(?:イベント|催事|窓口).{0,8}(?:釣り銭|釣銭|つり銭|おつり)/u,
      [law("232_5", "2"), decree("161")],
      "支出のための資金前渡と釣り銭の準備は区別してください。表示条文だけでは釣り銭の扱いは決まりません。必要額、保管責任者、返納方法を会計規則と現金取扱要領で確認してください。"],
    [/(?:雑誌|定期刊行物).{0,10}(?:購読|前金払|先払)|工事.{0,8}前払金.{0,6}保証|(?:研修|講習).{0,6}参加費.{0,8}(?:先に|前払)|納品前.{0,8}(?:代金|支払)|業者.{0,8}(?:全額)?先払.{0,6}(?:求|要求|言わ)/u,
      [decree("163"), ...Array.from({length: 8}, (_, i) => decree("163", "1", String(i + 1))), law("232_5", "2")],
      /工事/u.test(query) ? "工事の前金払の対象経費を財務規則で確認し、保証の要否は契約約款と前払金取扱要領で確認してください。"
        : "経費の種類と先払いが必要な理由を整理し、前金払の対象と保証条件を財務規則・契約書で確認してください。"],
    [/証明書.{0,5}(?:発行|交付).{0,6}(?:お金|料金|有料)|手数料.{0,8}(?:課長|免除|減免)/u,
      [law("227"), law("228")],
      "特定の人のために行う事務かを確認し、手数料の額、減免の要件と決定権限を手数料条例・専決規程で確認してください。"],
    [/(?:会議室|施設|ホール).{0,8}使用料.{0,6}(?:値上げ|引上げ|引き上げ|改定)/u,
      [law("228"), law("225")],
      "使用料と指定管理者の利用料金のどちらかを区別し、条例の料金表と改定手続を確認してください。"],
    [/給食費.{0,6}(?:未納|滞納).{0,10}(?:差し?押|強制徴収)/u,
      [law("240", "2"), decree("171")],
      "債権者と債権の種類、履行期限、督促状の送付状況を債権管理規則で確認してください。督促の条文だけで差押えの可否は決まりません。徴収手続の根拠を担当部署に照会してください。"],
    [/水道管.{0,6}破裂.{0,10}見積|(?:納期|期限).{0,6}(?:明日|あす).{0,8}入札|(?:エアコン|空調).{0,8}(?:故障|壊れ).{0,8}(?:今日|至急)/u,
      contract("5"), "被害の状況と、競争入札を待てない理由を記録し、契約規則と緊急時の決裁手順を確認してください。"],
    [/(?:前年|昨年|去年|前回).{0,6}同じ(?:業者|会社|委託先).{0,12}(?:お願|依頼|頼|発注|契約)|保守.{0,8}メーカーしか|(?:一|1)社しか.{0,8}(?:扱|供給|製造).{0,12}(?:随契|随意契約)|独自システム.{0,10}改修.{0,10}開発元/u,
      contract("2"), "仕様書と他社の対応可否を調べ、契約の性質や目的が競争入札に適さない理由を説明できるか、契約規則と照合してください。"],
    [/(?:月ごと|毎月|分割).{0,10}(?:分け|発注|購入).{0,8}(?:随契|随意契約)/u,
      contract("1"), "一連の調達の範囲と総額を整理し、予定価格の算定単位と分割発注の扱いを契約規則で確認してください。"],
    [/入札に(?:は)?(?:誰|だれ)も(?:来な|来ません|来ず)/u,
      [...contract("8"), decree("167_2", "2")], "入札記録で参加者がゼロだったかを確認し、当初の条件と変更予定を契約規則に照らしてください。"],
    [/メール.{0,8}(?:注文|発注).{0,10}契約成立|少額.{0,6}請書|電子契約.{0,10}(?:確定|成立)/u,
      [law("234", "5")], "契約規則で契約書・請書の要否を確認し、書面の記名押印や電子記録に双方が行った措置を確認してください。"],
    [/(?:届いた|納品).{0,10}(?:数が足り|数量不足|不足).{0,8}(?:払|検査)/u,
      [law("234_2"), law("232_4", "2")], "発注数量と納品数量の差を検査記録に残し、未履行分と支払対象を契約書・財務規則で確認してください。"],
    [/年度末.{0,10}購入.{0,12}検査|(?:三|3)月分の電気代.{0,10}予算|委託料.{0,8}年度所属|(?:三|3)月.{0,6}納品.{0,12}請求書.{0,4}(?:四|4)月/u,
      [decree("143"), decree("143", "1", "4"), decree("143", "1", "5")],
      "経費の区分と履行完了日、検査日、支出負担行為の日を整理し、会計年度所属を財務規則と照合してください。"],
    [/(?:昨|前)年度分.{0,8}請求書.{0,6}(?:六月|6月)|年度をまた(?:い|ぐ).{0,6}支出.{0,5}締(?:切|め)/u,
      [law("235_5"), decree("165_7")], "支出の所属年度と出納閉鎖日を確認し、閉鎖後なら過年度支出の処理を会計規則で調べてください。"],
    [/予算.{0,10}(?:別|他)の事業.{0,6}予算|旅費.{0,10}消耗品費.{0,6}(?:回|充|振)|(?:別|他)の課から予算.{0,4}借/u,
      [law("220", "2")], "予算書で移動元と移動先の款・項・目・節を特定し、流用の定めと財務規則の決裁手順を確認してください。"],
    [/事故繰越.{0,8}(?:書類|提出物)/u,
      [decree("150", "3"), decree("146", "2"), decree("146", "3"), law("220", "3")],
      "事故の経緯と支出負担行為を整理し、繰越計算書の様式と議会報告の時期を財務規則で確認してください。"],
    [/繰越明許費.{0,8}設定.{0,6}(?:後|あと).{0,6}手続/u,
      [decree("146"), decree("146", "2"), law("213")], "予算書の対象事業と金額を照合し、繰越計算書の作成期限と議会への報告時期を確認してください。"],
    [/修理(?:費|代).{0,10}予備費|予備費.{0,8}備品.{0,5}(?:買|購入)/u,
      [law("217"), law("217", "2")], "予算の不足額と議会での否決の有無を確認し、予備費充用の手順を財務規則で調べてください。"],
    [/(?:来年|翌年度|次年度).{0,6}予算.{0,8}(?:決まる|成立)前.{0,6}契約/u,
      [law("214"), law("234_3")], "契約期間と年度別の支出を整理し、予算書の債務負担行為と長期継続契約の対象を条例で確認してください。"],
    [/口頭.{0,8}(?:依頼|発注).{0,8}修理.{0,6}伝票/u,
      [law("232_3")], "依頼日・金額・決裁の経緯を記録し、支出負担行為の時期と必要書類を財務規則で確認してください。"],
    [/出張先.{0,8}現金払|資金前渡.{0,8}(?:残金|残額).{0,8}(?:返|精算)|窓口.{0,8}現金納付.{0,6}手数料.{0,6}先に/u,
      [decree("161"), decree("161", "1", "2"), decree("161", "1", "9"), decree("161", "1", "17"), law("232_5", "2")],
      "支払先と経費が資金前渡の対象かを確認してください。表示した号は例です。残金の返納・精算期限は所属自治体の会計規則で確認してください。"],
    [/体育館.{0,12}(?:無料|無償).{0,6}貸|公園.{0,8}利用者.{0,6}料金|庁舎.{0,8}一角.{0,6}貸.{0,8}使用料/u,
      [law("225"), law("228")], "施設の管理方式と利用目的を確認し、使用料の額と減免手続を施設の条例で確認してください。"],
    [/家賃.{0,6}滞納.{0,12}(?:送|督促)|貸付金.{0,8}(?:返済がない|未返済).{0,12}(?:催促|督促)/u,
      [decree("171"), law("240", "2")], "自治体の債権の種類と履行期限を確認し、督促で指定する期限と通知方法を債権管理規則で調べてください。"],
    [/年度.{0,6}終わ.{0,8}決算書.{0,8}(?:誰|だれ)|出納閉鎖後.{0,8}いつまで.{0,6}決算.{0,5}(?:作|調製)/u,
      [law("233"), law("233", "2"), law("233", "3")], "出納閉鎖日から決算の提出期限を確認し、会計管理者から長への提出、監査委員の審査、議会の認定の日程を整理してください。"],
  ];
  const matches = routes.filter(([pattern]) => pattern.test(query));
  if (matches.length !== 1) return;
  const [, refs, check] = matches[0];
  const docs = refs.map(ref => provision(...ref));
  if (!docs.every(Boolean)) return;
  // Keep list introductions and isolated items in context in the evidence cards.
  const [primary] = docs;
  const canQuote = !primary.item && !/次に掲げ|次の各号に掲げ|次の区分|準用する/u.test(primary.text);
  return {
    evidence: docs.map(doc => ({doc})),
    points: canQuote ? [{doc: primary, text: primary.text}] : [],
    gaps: ["個別の判断には次の確認が必要です。関連条文の原文も参照してください。"],
    local: true,
    localChecks: [check],
  };
}

// Resolve independent clues only when the explicit search rules have no target.
// Each slot needs its own term. Order and repeated occurrences carry no weight.
function inferFinanceTopic(query, provision, act, order) {
  if (/家庭|自宅|私用|個人の|民間企業|[0-9〇一二三四五六七八九十百]条/u.test(query)) return;
  const vocabulary = {
    order: /発注|注文|購入依頼|買入れ/u,
    approval: /決裁|起案|稟議|支出負担行為/u,
    delivery: /納品|納入|納期|引渡し|引き渡し|検収|履行完了/u,
    year: /年度末|年度内|新年度|翌年度|次年度|年度越|年度をまた|年度所属/u,
    march: /(?<![0-9十])(?:3|三)月/u,
    april: /(?<![0-9十])(?:4|四)月/u,
    previous: /前年度|昨年度|旧年度|前の年度/u,
    limit: /(?:5|五)月|締切|締め切|閉鎖|期限|いつまで/u,
    payment: /支払|振込|振り込|払う|払え|送金|請求|支出/u,
    advance: /先払|前払|前金|事前|先に|受講前|納品前|納入前/u,
    beforeDelivery: /納品前|納入前|検収前|引渡し前/u,
    training: /セミナー|講座|研修|講習|受講|参加費/u,
    quote: /見積(?:もり|り)?/u,
    response: /辞退|返答|回答|断ら|返事|返信|代用|代替/u,
    award: /落札|契約書|契約締結/u,
    work: /着工|着手|現場入り|現場に入|作業を始|工事開始/u,
    urgency: /即日|緊急|至急|今夜|本日|今日|危険|急ぎ|待てな|待たず/u,
    repair: /修理|修繕|復旧|補修|直し|故障|破損/u,
    disaster: /大雪|豪雪|積雪|除雪|豪雨|台風|地震|災害/u,
    funding: /予算|費用|財源|経費|不足額|除雪費/u,
    shortage: /不足|使い切|足りな|追加|工面/u,
    facility: /公民館|体育館|運動場|公園|会議室|市営|公共施設|公の施設/u,
    charge: /使用料|利用料金|利用料/u,
    collection: /徴収|料金を取|減免|免除|料金改定|値上/u,
    acceptance: /検査|検収|履行確認/u,
    product: /成果品|成果物|報告書|納品物|数量不足/u,
    rental: /リース|貸借|借り|賃借/u,
    duration: /複数年|多年|(?<![0-9])(?:[2-9]|1[0-9]|[二三四五六七八九十])年(?:間)?/u,
    equipment: /機器|複合機|コピー機|端末|車両|パソコン/u,
  };
  const clues = new Map();
  for (const [key, pattern] of Object.entries(vocabulary)) {
    const word = query.match(pattern)?.[0];
    if (word) clues.set(key, word);
  }
  if (clues.size < 2) return;
  const law = (article, paragraph = "1") => [act, article, paragraph];
  const decree = (article, item) => [order, article, "1", item];
  const topics = [
    ["支出負担行為", [["order", "approval"]], [law("232_3")],
      "予算の配当、決裁日と注文日を照合し、発注済みの場合は経緯を記録して財務規則の担当者に確認してください。"],
    ["歳出の会計年度所属", [["year", "delivery"], ["previous", "delivery"], ["march", "april", "delivery"]],
      [decree("143"), decree("143", "4"), decree("143", "5")],
      "経費の区分、納品・履行の完了日、検査日と支出負担行為の日を確認し、財務規則と照合してください。"],
    ["出納閉鎖", [["previous", "payment", "limit"]], [law("235_5"), decree("165_7")],
      "支出の所属年度と出納閉鎖日を確認し、会計規則の伝票提出期限と振込日を照合してください。"],
    ["前金払", [["training", "advance"], ["beforeDelivery", "payment"], ["delivery", "payment", "advance"]],
      [law("232_5", "2"), decree("163"), decree("163", "3"), decree("163", "8")],
      "経費の種類、支払先と前払いが必要な理由を確認し、財務規則の対象経費と照合してください。表示した号は例です。"],
    ["見積書の扱い", [["quote", "response"]], [law("234", "2"), decree("167_2")],
      "見積先の数や見積書の要否は参考条文だけでは決まりません。依頼数と回答数、辞退の記録、代替資料を契約規則・要領で確認してください。"],
    ["契約の確定と着手", [["award", "work"]], [law("234", "5"), law("232_3")],
      "契約書の記名押印や電子記録の措置、契約確定日と着工指示を契約規則で確認してください。"],
    ["緊急の随意契約", [["repair", "urgency"]], [decree("167_2", "5"), decree("167_2"), law("234", "2")],
      "緊急性と入札を待てない理由を記録し、契約規則の決裁手順を確認してください。"],
    ["予備費と補正予算", [["disaster", "funding", "shortage"]], [law("217"), law("217", "2"), law("218")],
      "不足額、議会での否決の有無と追加支出の理由を整理し、充用や補正の手続を財務規則で確認してください。"],
    ["施設の使用料と利用料金", [["facility", "charge", "collection"]], [law("225"), law("228"), law("244_2", "8")],
      "施設の管理方式と徴収主体を区別し、条例で使用料の額や減免手続を確認してください。"],
    ["履行の検査", [["product", "acceptance"]], [law("234_2"), law("232_4", "2")],
      "仕様書と成果物を照合し、検査記録の作成方法を契約規則で確認してください。"],
    ["長期継続契約", [["rental", "duration", "equipment"]], [law("234_3"), decree("167_17"), law("214")],
      "賃借期間と物品の区分を確認し、長期継続契約の対象を条例と照合してください。"],
  ];
  const candidates = [];
  for (const [title, alternatives, refs, check] of topics) {
    for (const keys of alternatives) {
      const words = keys.map(key => clues.get(key));
      if (!words.every(Boolean) || words.some((w, i) => words.some((v, j) => i !== j && v.includes(w)))) continue;
      candidates.push({title, refs, check, words});
      break;
    }
  }
  if (!candidates.length) return;
  if (candidates.length > 1) {
    return askForDetail(query, {evidence: [], points: [], gaps: [
      `複数の論点が考えられます。「${candidates.map(c => c.title).join("」「")}」を分けて検索してください。`,
    ]}, "複数の手続に一致しました。", {
      question: "どの手続から確認しますか？",
      options: candidates.flatMap(({title, refs}) => {
        const doc = provision(...refs[0]);
        return doc ? [[title, doc.law.title + doc.place]] : [];
      }),
    });
  }
  const [{title, refs, check, words}] = candidates;
  const docs = refs.map(ref => provision(...ref));
  if (!docs.every(Boolean)) return;
  return {
    evidence: docs.map(doc => ({doc})), points: [], local: true, localChecks: [check],
    searchHint: `「${title}」の根拠候補 ${docs.length}件`,
    confidence: {level: "candidate", reason: "質問に含まれる複数の手掛かりから論点を推定しました。"},
    gaps: [`「${words.join("」「")}」から「${title}」を候補にしました。案件への適用条件を原文で確認してください。`],
  };
}

// The level describes how a search target was identified, never legal correctness.
function budgetChange(query) {
  return /予算/u.test(query) && /増や|増額|追加|補正|減額|組み替|流用|足りな|不足/u.test(query);
}

const periodical = /定期刊行|月刊誌|週刊誌|季刊誌|隔月刊|雑誌|新聞/u;

// Match the procedure and the decision being made together. Actor constraints
// distinguish who has the power from the party affected by its exercise.
function identifyDecision(query, act, order) {
  const unknownLocation = /(?:行方|所在|居所)(?:が|の|は)?(?:不明|分からな|わからな|知れな)/u;
  const otherCollectionGround = new RegExp(unknownLocation.source + "|免除|放棄|履行延期", "u");
  const evasion = /(?:不正|詐欺).{0,18}免れ/u.test(query) &&
    !/免れ.{0,8}(?:除|以外|ではな)/u.test(query);
  const withoutNotice = /通知書.{0,8}(?:発しな|発さな|発行しな|発せず|発行せず|なし|ない|なく|出さな|送らな|不要)/u.test(query);
  const rules = [
    // Distinguish the requested step from an earlier decision about the same subject.
    {
      procedure: /督促手数料|延滞金|滞納処分費/u, purpose: /年度|何年分|どの年/u,
      exclude: /利率|徴収でき|徴収の可否/u, refs: [[order,"142","3"]],
      summary: "督促手数料・延滞金・滞納処分費は、元の歳入と同じ会計年度の歳入に組み入れます。",
    },
    {
      actor: /指定公金事務取扱者/u, procedure: /帳簿|台帳/u, purpose: /備え?付|記載|記録|保存/u,
      exclude: /保存期間|何年|検査|指定納付受託者/u, refs: [[act,"243_2_2","1"]],
    },
    {
      actor: /指定公金事務取扱者/u, procedure: /住所|所在地|名称/u, stage: /変更|変え|移転/u,
      purpose: /届|手続|いつ|事前|事後/u, exclude: /告示|指定納付受託者/u,
      refs: [[act,"243_2","3"]],
    },
    {
      procedure: /誤払|過払|払い過ぎ|過渡し|二重払|精算残金/u, stage: /年度内|出納閉鎖前/u,
      purpose: /返納|戻入|戻す|戻せ|返し/u, exclude: /出納閉鎖後|過年度|過納/u,
      refs: [[order,"159","1"]],
    },
    {
      procedure: /小切手/u, stage: /振り?出/u, purpose: /通知|知らせ/u,
      exclude: /提示|未払|繰越|支払拒絶/u, refs: [[order,"165_3","2"]],
    },
    {
      procedure: /収納代理金融機関|指定代理金融機関/u, purpose: /総括|取り?まとめ|統括/u,
      requires: /公金|収納|支払/u, exclude: /検査|指定の手続/u, refs: [[order,"168_2","1"]],
    },
    {
      procedure: /住民監査請求/u, stage: /勧告.{0,30}措置(?:を講じ|後|報告|の通知|結果|を通知|を受け)/u,
      purpose: /通知|公表/u, exclude: /請求要旨|理由がない|勧告前/u,
      refs: [[act,"242","9"]],
      summary: "勧告を受けた側は指定期間内に措置を講じて監査委員に通知します。通知を受けた監査委員は、その内容を請求人に通知し、公表します。",
    },
    {
      procedure: /徴収停止/u, purpose: unknownLocation, exclude: /免除|放棄|履行延期/u,
      refs: [[order,"171_5","1","2"],[order,"171_5","1"]],
    },
    {
      procedure: /物品|備品/u, stage: /売却|売り?払|売る/u, purpose: /不用|決定/u,
      exclude: /随契|随意契約|予定価格|落札/u, refs: [[order,"170_4","1"]],
    },
    {
      actor: /職員|担当者/u, procedure: /物品|備品/u, purpose: /譲り?受/u,
      requires: /取扱|取り扱|自分の扱|担当品|担当する/u, exclude: /無償譲渡|第三者/u,
      refs: [[act,"239","2"]],
    },
    // Contract method, grounds for negotiation and post-award restrictions
    // are separate decisions even when the same tender is mentioned.
    {
      procedure: /せり売り|競り売り/u, purpose: /政令|自由|選べ|条件|採用/u,
      exclude: /公告|保証金|準用|資格/u, refs: [[act,"234","2"]],
    },
    {
      procedure: /随契|随意契約/u, purpose: /時価|市場価格|相場/u,
      requires: /有利|格段|大幅|著しく/u, exclude: /何割|何%|何パーセント|割引率/u,
      refs: [[order,"167_2","1","7"]],
      summary: "時価に比して著しく有利な価格で契約を締結できる見込みがあるときは、随意契約を検討できます。",
    },
    {
      procedure: /随契|随意契約/u, purpose: /入札.{0,16}不利/u,
      exclude: /不利とは|不利で(?:は)?な/u, refs: [[order,"167_2","1","6"]],
      summary: "競争入札に付することが不利と認められるときは、随意契約を検討できます。",
    },
    {
      procedure: /契約保証金/u, purpose: /代替|代え|準用|代わり/u, requires: /担保|国債|地方債/u,
      exclude: /不履行|履行しな|帰属|違約金|没収/u,
      refs: [[order,"167_16","2"],[order,"167_7","2"]],
      summary: "契約保証金にも入札保証金の担保による代替規定（第167条の7第2項）を準用します。",
    },
    {
      procedure: /随意契約|随契/u, purpose: /落札.{0,15}契約.{0,6}(?:拒|結ばな|締結しな)/u,
      requires: /事由|何号|根拠/u, exclude: /価格|金額|変更|分割|履行期限|保証金/u,
      refs: [[order,"167_2","1","9"]],
      summary: "落札者が契約を締結しないときは、第9号により随意契約を検討できます。",
    },
    {
      procedure: /最低制限価格/u, purpose: /再入札|再度の?入札/u, exclude: /随契|随意契約/u,
      refs: [[order,"167_8","4"]],
      summary: "最低制限価格を設けた場合、予定価格の範囲内かつ最低制限価格以上の入札がなければ、直ちに再度の入札ができます。",
    },
    {
      procedure: /予算/u, purpose: /説明書/u, requires: /議会|提出/u,
      exclude: /決算|説明書の種類|内訳|何を添付/u, refs: [[act,"211","2"]],
    },
    {
      procedure: /歳入/u, purpose: /款/u, requires: /歳出/u,
      exclude: /流用|補正|調定/u, refs: [[act,"216","1"]],
    },
    {
      procedure: /電話料|通信料|電信電話|光熱水費|賃借料/u, purpose: /年度/u,
      requires: /またが|跨[ぐが]|二年度|2年度|年度越/u, exclude: /閉鎖後|前金払/u,
      refs: [[order,"143","1","3"]],
      summary: "賃借料、光熱水費、電信電話料の類で、支出の原因となる期間が二年度にわたるときは、支払期限の属する年度の歳出です。",
    },
    {
      procedure: /継続費/u, purpose: /繰り?越/u, requires: /年割|未支出|使い残|いつまで/u,
      exclude: /明許|事故繰越|精算報告/u, refs: [[order,"145","1"]],
    },
    {
      procedure: /出納(?:の)?閉鎖後/u, purpose: /払|支出|歳出/u, requires: /年度/u,
      exclude: /収入|歳入|戻入|何月|閉鎖日|いつ閉鎖|精算残金/u, refs: [[order,"165_7","1"]],
    },
    {
      procedure: /支出/u, purpose: /誰のため|だれのため|債権者のため/u,
      exclude: /口座振替|命令/u, refs: [[act,"232_5","1"]],
    },
    {
      procedure: /支出の?方法|支払の?方法/u, purpose: /列挙|一覧|六つ|6つ/u,
      exclude: /対象経費|指定金融機関/u, refs: [[act,"232_5","2"]],
    },
    {
      procedure: /債権/u, purpose: /債権.{0,4}(?:定義|とは)|定義.{0,4}債権/u, exclude: /時効|放棄|強制徴収|財産.{0,4}定義/u,
      refs: [[act,"240","1"]],
    },
    {
      procedure: /徴収停止/u, purpose: /取立|少額|郵送費/u,
      exclude: otherCollectionGround,
      refs: [[order,"171_5","1","3"],[order,"171_5","1"]],
    },
    {
      procedure: /行政財産/u, purpose: /分類|区分|定義|該当/u,
      requires: /決定|公用|公共用|未使用/u, exclude: /使用許可|貸付/u, refs: [[act,"238","4"]],
    },
    {
      procedure: /行政財産/u, purpose: /違反|反する/u, requires: /無効|効力|有効/u,
      exclude: /使用許可の取消/u, refs: [[act,"238_4","6"],[act,"238_4","1"]],
      summary: "行政財産の貸付けなどに関する第1項の禁止に違反した行為は無効です。",
    },
    {
      procedure: /決算/u, purpose: /意見/u, requires: /合議|単独|誰が決|決定方法/u,
      exclude: /審査に|審査と|書類|基金/u, refs: [[act,"233","4"],[act,"233","3"],[act,"233","2"]],
      summary: "議会の認定に付す決算に添える意見の決定は、監査委員の合議によるものです。",
    },
    {
      procedure: /決算/u, purpose: /主要な?施策|施策の成果/u, requires: /添付|添え|提出|書類|資料/u,
      exclude: /基金|実質収支|すべて|一覧/u, refs: [[act,"233","5"]],
    },
    {
      procedure: /一般競争/u, purpose: /参加資格|入札資格/u,
      requires: /新設|定め|設定|決め|公開|公示|公表/u, exclude: /違反|欠格|無効|参加制限|排除|資格要件/u,
      refs: [[order,"167_5","2"], [order,"167_5","1"]],
    },
    {
      procedure: /予算.{0,5}執行.{0,6}手続/u, purpose: /誰|定め|制定|基準|決め|改訂/u,
      exclude: /配当|執行計画|資金計画/u, refs: [[act,"220","1"]],
    },
    {
      procedure: /随時.{0,6}(?:収入|歳入)|(?:収入|歳入).{0,6}随時/u, purpose: /所属|年度/u,
      requires: /納入通知書|通知書等|納税の告知/u,
      exclude: /出納閉鎖/u,
      refs: [[order,"142","1",withoutNotice ? "3" : "2"]],
      summary: withoutNotice ? undefined : "随時の収入で納入通知書などを発する場合、通知書等を発した日の属する年度の歳入です。",
    },
    {
      procedure: /概算払|概算で払|資金前渡/u, purpose: /精算残金|戻入|返納|精算.{0,6}残|戻[るすり]/u,
      exclude: /閉鎖後|過年度|委託先|返納通知|過納|誤納|還付|払い?戻/u, refs: [[order,"159","1"]],
    },
    {
      actor: /指定金融機関|金融機関|銀行/u, procedure: /小切手/u, purpose: /支払.{0,5}義務|払う必要|支払わなければ/u,
      requires: /提示|持ち?込|持参|窓口/u, exclude: /償還|繰越|未払/u,
      refs: [[act,"232_6","2"], [act,"232_6","1"]],
    },
    {
      procedure: /分担金|加入金|使用料|手数料/u, purpose: /過料/u, requires: /上限|限度|いくら|何万|条例/u,
      refs: evasion ? [[act,"228","3"]] : [[act,"228","2"], [act,"228","3"]],
    },
    {
      procedure: /物品/u, purpose: /定義|該当|登録|除外|含[むめま]|扱い/u,
      requires: /現金|代用証券/u, exclude: /現金払|現金で購入/u,
      refs: [[act,"239","1","1"], [act,"239","1"]],
      summary: "現金と、現金に代えて納付される証券は、地方自治法上の物品から除外されます。",
    },
    {
      procedure: /財務監査|財務に関する.{0,6}監査/u,
      purpose: /随時|臨時|定期.{0,10}(?:別|ほか|以外)|年度途中/u,
      exclude: /外部監査|金融機関|長の要求|監査請求|帳簿|記録の提出/u,
      refs: [[act,"199","5"], [act,"199","1"]],
    },
    {
      actor: /監査委員/u, procedure: /帳簿|記録|書類/u, purpose: /提出|出させ/u,
      exclude: /外部監査人|包括外部監査|個別外部監査|監査結果|決算の提出/u,
      refs: [[act,"199","8"]],
    },
  ];
  const matches = rules.filter(({actor,procedure,purpose,stage,requires,exclude}) =>
    procedure.test(query) && purpose.test(query) && (!actor || actor.test(query)) &&
    (!stage || stage.test(query)) && (!requires || requires.test(query)) && !exclude?.test(query));
  return matches.length === 1 ? matches[0] : null;
}

function missingProcedure(query) {
  if (/購入|買入/u.test(query) && /年度またぎ|年度替わり|年度をまた|(?:納入|納品).{0,8}支払.{0,8}(?:別の日|異な|ずれ)/u.test(query) &&
      !/見積|上限|金額|少額|随契|随意契約|入札|所属年度|支出年度|歳出年度|検査|前金払|繰越|履行後/u.test(query))
    return "購入のどの段階で、何を判断するか確認してください。";
  if (/予算/u.test(query) && /厳し|足りな|不足|心細/u.test(query) &&
      !/流用|予備費|補正|繰越|地方債|一時借入|款間|項間|歳入|収入|繰り?上|資金不足/u.test(query))
    return "予算をどう補うかで根拠が変わります。";
  if (/明許繰越|繰越明許/u.test(query) && /引き?継|担当|相談/u.test(query) &&
      !/計算書|議会|期限|いつまで|要件|条件|予算で/u.test(query))
    return "予算で定める段階と繰越後の報告を区別します。";
  if (/滞納/u.test(query) && /全体像|相談|引き?継|担当|案件/u.test(query) &&
      !/使用料|分担金|貸付金|手数料|税|債権管理|督促|時効|差し?押/u.test(query))
    return "債権の種類や管理の目的を確認してください。";
  if (/納品/u.test(query) && /相談|迷って|悩んで|何をすれ/u.test(query) &&
      !/検査|検収|数量|品質|年度|前金払|随意契約|随契|見積|上限|いくら|命令|負担行為|保証|期限|遅延/u.test(query))
    return "納品時の検査、前金払、支出年度のどれを調べるか確認してください。";
}

function followUp(query) {
  const act = "地方自治法第";
  const order = "地方自治法施行令第";
  const choices = [
    [/基金/u, "基金のどの手続を調べますか？", [
      ["基金の設置と条例", act + "241条第1項"],
      ["基金の管理と運用", act + "241条第2項"],
      ["積み立てた基金の処分", act + "241条第3項"]]],
    [/市有地|町有地|県有地|公有地|公有財産|土地|資産|財産の譲渡/u, "財産の種類と利用方法を教えてください。", [
      ["行政財産の目的外使用許可", act + "238条の4第7項"],
      ["普通財産の貸付け", act + "238条の5第1項"],
      ["土地などの無償譲渡", act + "237条第2項"],
      ["財産の分類を確認する", act + "238条第3項"]]],
    [/決算/u, "決算のどの段階を確認しますか？", [
      ["決算調製と長への提出", act + "233条第1項"],
      ["監査委員による決算審査", act + "233条第2項"],
      ["議会の認定と監査意見", act + "233条第3項"],
      ["歳計剰余金の処分", act + "233条の2"]]],
    [/監査委員|監査の準備/u, "監査委員が確認する対象は何ですか？", [
      ["毎月の現金出納検査", act + "235条の2第1項"],
      ["決算の審査", act + "233条第2項"],
      ["財務事務の監査", act + "199条第1項"]]],
    [/資金不足|借入れ|借入金/u, "資金をどのように調達する予定ですか？", [
      ["年度内の資金繰りのための一時借入", act + "235条の3"],
      ["地方債を起こす", act + "230条"]]],
    [/見積/u, "見積について何を確認しますか？", [
      ["見積先の社数や見積書の要否", "見積先の数と見積書の要否"],
      ["随意契約にできる場合", order + "167条の2第1項"]]],
    [/年度替わり|年度またぎ/u, "年度のどの処理を確認しますか？", [
      ["支出する年度を確認する", order + "143条"],
      ["収入する年度を確認する", order + "142条"],
      ["出納閉鎖後の支出", order + "165条の7"]]],
    [/伝票|起票/u, "どの手続の伝票ですか？", [
      ["発注・支出負担行為の決裁", act + "232条の3"],
      ["支出命令と支払いの確認", act + "232条の4"]]],
    [/入札|開札|応札|辞退/u, "開札の結果はどうでしたか？", [
      ["入札者が一人もいなかった", order + "167条の2第1項第8号"],
      ["他の入札者がいた", act + "234条第3項"],
      ["再度の入札でも落札者がいなかった", order + "167条の2第1項第8号"]]],
    [/持ち越|繰り?越|年度をまた/u, "翌年度に持ち越す事情を教えてください。", [
      ["事故などで年度内に完了できない", act + "220条第3項"],
      ["予算で繰越明許費を定めた", act + "213条第1項"],
      ["繰越計算書や議会報告を調べたい", order + "146条第2項"]]],
    [/納品|納入|検収|届いた|前払|先払/u, "納品や支払いのどの段階ですか？", [
      ["届いた品物の数量や履行を確認する", act + "234条の2第1項"],
      [/研修|参加費|受講|講座/u.test(query) ? "受講料や参加費を前金払にする" : "品物が届く前に代金を払う", order + "163条"],
      ["支出する年度を確認する", order + "143条"]]],
    [/督促|督促状|滞納|貸付金|給食費|差し?押/u, "確認したい債権の種類はどれですか？", [
      ["貸付金などの返済", order + "171条第1項"],
      ["分担金・使用料などの納付", act + "231条の3第1項"],
      ["債権管理の原則から調べたい", act + "240条第2項"]]],
    [/契約|随契|保守|メーカー|製造元|署名|業者/u, "契約のどの点を確認しますか？", [
      ["契約先を限定できる条件", order + "167条の2第1項第2号"],
      ["契約書や電子記録による確定", act + "234条第5項"],
      ["契約方法の選び方", act + "234条第1項"]]],
    [/予算|旅費|流用|費目/u, "予算をどのように扱う予定ですか？", [
      ["別の科目へ移す", act + "220条第2項"],
      ["予備費を使う", act + "217条"],
      ["補正予算を組む", act + "218条第1項"]]],
    [/使用料|利用料|手数料|料金/u, "何に対する料金ですか？", [
      ["施設の使用", act + "225条"], ["証明書などの事務", act + "227条"],
      ["条例で定める事項", act + "228条第1項"]]],
  ];
  // An operation on a budget takes priority over the name of the expense.
  const focus = budgetChange(query) ? "予算"
    : /年度をまた/u.test(query) && /購入|買入/u.test(query) ? "年度またぎ"
    : /見積/u.test(query) ? "見積"
    : /入札|応札|開札|辞退/u.test(query) && !/見積/u.test(query) ? "入札"
    : /滞納|督促/u.test(query) ? "督促"
    : /繰り?越|持ち越/u.test(query) ? "繰越"
    : /納品|納入|検収|届いた|前払|先払/u.test(query) ? "納品"
    : query;
  const match = choices.find(([pattern]) => pattern.test(focus));
  return match ? {question: match[1], options: match[2]}
    : {question: "対象の手続や、何をいつ行う予定かを教えてください。", options: []};
}

function askForDetail(query, result, reason, clarification = followUp(query)) {
  return {...result, points: [], confidence: {level: "weak", reason}, clarification,
    searchHint: "根拠を絞り込むため、もう少し情報が必要です。"};
}

function createLawSearch(corpus) {
  const simplify = (text) => text.normalize("NFKC").replace(/[\s　]/gu, "");
  const numberPattern = "[〇零一二三四五六七八九十百千万0-9]+";
  const articlePattern = `(${numberPattern})条((?:の${numberPattern})*)`;
  const numerals = "〇一二三四五六七八九";
  const scales = { 十: 10, 百: 100, 千: 1000, 万: 10000 };
  function numberOf(text) {
    if (/^\d+$/u.test(text)) return Number(text);
    let total = 0;
    let digit = 0;
    for (const char of text) {
      if (scales[char]) {
        total += (digit || 1) * scales[char];
        digit = 0;
      } else {
        digit = Math.max(0, numerals.indexOf(char));
      }
    }
    return total + digit;
  }

  function articleKey(main, suffix) {
    return [main, ...suffix.split("の").filter(Boolean)].map(numberOf).join("_");
  }

  const segmenter = new Intl.Segmenter("ja", { granularity: "word" });
  const commonWords = new Set([
    "ある", "する", "できる", "なる", "よい", "場合", "条件", "規定", "教え", "いくら", "いつ",
    "どれ", "どこ", "まで", "対象", "事項", "関係", "必要", "手続", "金額", "基準", "方法",
    "適用", "され", "です", "ます", "どう", "とき", "役所", "使える", "使う", "どんな", "あります",
    "ください", "について", "知り", "たい", "扱わ", "確認", "根拠", "ルール", "条文", "内容",
    "個人的", "調べ", "調べもの", "基礎", "知識", "基礎知識", "初心者", "最初", "確かめる",
    "目安", "どの", "よう", "決まる", "決ま", "簡単", "説明", "注意", "理由", "考え方",
    "一般的", "仕組み", "中学生", "分かる", "検討", "判断", "家庭", "家庭で",
    "ので", "しょう", "くだ", "さい", "てい",
  ]);
  const vocabulary = [
    [/備品|物品|購入|買う|買え|買っ|買い/u, ["財産の買入れ", "物品", "買入れ"]],
    [/入札.{0,12}(?:省|なし|せず|不要|使わ)|相見積もり/u, ["随意契約"]],
    [/少額|小口/u, ["予定価格", "随意契約"]],
    [/上限|いくら|金額|価格|何万円|限度|見込み額|予算額/u, ["予定価格"]],
    [/立替|立て替/u, ["資金前渡"]],
    [/分割払い/u, ["分割"]],
    [/(?:歳出予算|翌年度).{0,16}繰(?:り)?越|歳出予算.{0,12}翌年度.{0,8}(?:使|使用)/u, ["繰越明許費", "翌年度において使用"]],
    [/(?:応札|(?:入札|応札)者).{0,7}(?:ゼロ|なし|いない|ない)|誰も.{0,7}(?:入札|応札)/u, ["入札者がない", "入札者"]],
  ];
  const documents = corpus.laws.flatMap(({ units, ...law }) => units.map((unit) => {
    const place = unit.table
      ? `${unit.table} 第${unit.row}行`
      : `第${unit.article.replace("_", "条の").replaceAll("_", "の").replace(/^(\d+)$/u, "$1条")}第${unit.paragraph}項${unit.item ? `第${unit.item.replaceAll("_", "の")}号` : ""}${unit.subitem ? `（細目 ${unit.subitem}）` : ""}`;
    return { ...unit, law, place, heading: simplify(unit.caption ?? "").replace(/^\(|\)$/gu, ""),
      id: `source-${law.id}-${unit.table ? `table-${unit.table}-${unit.row}` : `${unit.article}-${unit.paragraph}-${unit.item ?? 0}-${unit.subitem ?? 0}`}`,
      searchable: simplify([unit.caption, unit.table, unit.category, unit.text].filter(Boolean).join(" ")) };
  }));

  function plainTerms(query) {
    return [...segmenter.segment(query)]
      .map(({ segment }) => segment)
      .filter((word) => word.length >= 2 && /[\p{L}]/u.test(word) && !commonWords.has(word));
  }

  function termList(query) {
    const expanded = vocabulary.flatMap(([pattern, terms]) => pattern.test(query) ? terms : []);
    const joined = [...query.matchAll(/[一-龯]{2,12}/gu)].map(([word]) => word).filter((word) => !commonWords.has(word));
    return [...new Set([...plainTerms(query), ...expanded, ...joined])];
  }

  function findArticleReferences(text) {
    const pattern = new RegExp(`(地方自治法施行令|地方自治法|同法|法)?第${articlePattern}(?:第(${numberPattern})項)?(?:第(${numberPattern})号)?`, "gu");
    return [...text.matchAll(pattern)].filter((match) => {
      if (match[1] === "地方自治法" || match[1] === "地方自治法施行令") return true;
      const preceding = text.slice(text.lastIndexOf("。", match.index - 1) + 1, match.index);
      if (match[1] === "同法") return false;
      if (match[1] === "法") return !/[\p{L}0-9]$/u.test(preceding) || /[のるづき従し]/u.test(preceding.at(-1));
      return !/(?:法|法律|令|条例|規則)(?:（[^）]*）)?$/u.test(preceding);
    }).map(([, law, main, suffix, paragraph, item]) => ({
      law: law === "法" ? "地方自治法" : law,
      article: articleKey(main, suffix), paragraph: paragraph && String(numberOf(paragraph)), item: item && String(numberOf(item)),
    }));
  }

  function search(rawQuery) {
    const fullQuery = simplify(rawQuery);
    const substantiveSentences = fullQuery.split(/(?<=[。！？?])/u).filter((part) => !(
      /^(?:自治体の.+を調べています|(?:実務の)?確認です|(?:起案前の)?下調べです|事務を引き継いだので確認しています|(?:条文|根拠)を確認したいです|(?:確認先|根拠(?:になる国のルール)?)も?知りたいです)[。！？?]?$/u.test(part)
    ));
    const query = substantiveSentences.join("") || fullQuery;
    const terms = termList(query);
    const wantsAmount = /いくら|上限|金額|限度|何万円|何円/u.test(query);
    const amount = wantsAmount || /見込み額|予定価格|少額/u.test(query);
    const procedure = /手続|方法|どう|何を|誰が|書類/u.test(query);
    const timing = /いつ|期限|締切|何日|何月|までに|時期/u.test(query);
    const asksQuotes = /見積/u.test(query) && /何(?:社|人|通|件|者)|必要|省略|見積.{0,12}数|一社|1社|部数/u.test(query);
    const absent = /(?:入札者|応札者)(?:は|が)?(?:(?:一|1)(?:人|社|者)も|全く)?(?:いない|いなかった|いません|ない|ありません|なし|0(?:人|社|者)?|ゼロ)|応札(?:は|が)?(?:ゼロ|0(?:件|者|社)?|なし)|誰(?:一人として|も).{0,12}(?:応札|入札)(?:しな|せず|しません)/u.test(query);
    const present = /(?:入札者|応札者)(?:は|が|も)?(?:他にも)?(?:いました|います|いる|いた|ありました|あります|[1-9]\d*(?:人|者|社)(?:残|参加|います|いました|いる|いた))/u.test(query);
    const uncertain = (present && absent) || /(?:入札者|応札者|応札).{0,18}(?:不明|未確認|かも(?:しれ|知れ)|かどうか|わけではな|とは限ら|とは言え|ではなく|ではない|か分から|か確認|か不確か)/u.test(query);
    const missingBidder = absent && !uncertain;
    const individualBidder = /一社|1社|特定の会社|候補にしていた|依頼した事業者|参加予定/u.test(query);
    const bidderWithdrawal = /(?:入札|応札|随意契約|随契)/u.test(query) &&
      /参加(?:しなかっ|してい|せず)|応札(?:しなかっ|してい|しない|を取りやめ)|辞退|会社が来(?:なかっ|ません)/u.test(query);
    const ambiguousNonParticipation = uncertain || (bidderWithdrawal && !present &&
      (!missingBidder || (individualBidder && !/(?:入札者|応札者)(?:は|が)?(?:一人も|ゼロ|なし|いません|いなかった)/u.test(query))));
    const hasPublicPurchaseContext = /自治体|地方公共団体|自治法|地方公務|役所|庁舎|庁用|公共|財産|契約|備品|物品|調達|発注|入札|予定価格|少額|歳出|予算/u.test(query);
    const leasePrice = /賃貸借|賃借|リース|借り|借入れ/u.test(query) &&
      /年額|年単位|単年度分/u.test(query) && /総額|全期間|契約全体|全契約期間/u.test(query);
    const purchasePrice = hasPublicPurchaseContext && amount && !leasePrice &&
      /購入|買入れ|買い入れ|買う/u.test(query);
    const settlementTiming = /決算/u.test(query) && /議会/u.test(query) &&
      (timing || /どの会議|次の予算/u.test(query));
    const carriesBudget = /予算|経費|支出/u.test(query) &&
      /翌(?:会計)?年度|来年度|次の年度|年度をまた/u.test(query);
    const exact = new RegExp(`^(?:地方自治法施行令|施行令|地方自治法)?第?${articlePattern}(?:第(${numberPattern})項)?(?:第(${numberPattern})号)?$`, "u").exec(query);
    const orderQuery = query.startsWith("施行令") || query.startsWith("地方自治法施行令");
    const frequencies = new Map(terms.map((term) => [term, documents.filter(({ searchable }) => searchable.includes(term)).length]));
    const score = (doc) => terms.reduce((sum, term) => {
      const count = frequencies.get(term);
      if (!count || !doc.searchable.includes(term)) return sum;
      const heading = simplify([doc.caption, doc.category].filter(Boolean).join(""));
      return sum + Math.log1p(documents.length / count) * (heading.includes(term) ? 1.35 : 1);
    }, 0);
    const scores = new Map(documents.map((doc) => {
      const lexical = score(doc);
      const priceCondition = /予定価格/u.test(doc.text) && /別表|範囲内|額を超え/u.test(doc.text);
      const amountQuestion = amount && lexical > 0 && (priceCondition || (doc.table && /万円/u.test(doc.text)));
      return [doc, lexical + (amountQuestion ? 7 : 0)];
    }));
    const byRelevance = (a, b) => scores.get(b) - scores.get(a);
    const textMatch = documents.filter((doc) => scores.get(doc) > 0)
      .sort(byRelevance);
    if (exact) {
      const [, main, suffix, paragraph, item] = exact;
      const unit = articleKey(main, suffix);
      const matches = documents.filter((doc) => doc.article === unit &&
        (!paragraph || doc.paragraph === String(numberOf(paragraph))) &&
        (!item || doc.item === String(numberOf(item))) &&
        (orderQuery ? doc.law.title.endsWith("施行令") : !query.startsWith("地方自治法") || doc.law.title === "地方自治法"));
      return { evidence: matches.map((doc) => ({ doc })), points: [], gaps: [],
        confidence: matches.length ? {level: "direct", reason: "指定した条番号に一致しました。"}
          : {level: "none", reason: "指定した条番号を収録版で確認できません。"} };
    }
    const explicitlyPrivate = /民間同士|私人間|私企業|個人旅行|家庭で/u.test(query);
    const mentionsLocalAuthority = /自治体|地方公共団体|自治法|市町村|都道府県|公金|役所/u.test(query);
    if (explicitlyPrivate && !mentionsLocalAuthority) {
      return { evidence: [], points: [], gaps: ["この質問は、収録している地方自治体の財務会計の対象外です。"],
        confidence: {level: "none", reason: "自治体の財務会計の範囲外です。"} };
    }

    const legalQuestion = /[？?]|か[。！!]?$|(?:です|ます|でしょう)か|いくら|いつ|上限|条件|どう|教え|知りたい|調べ|説明|必要|できる|少額/u.test(query);
    const best = textMatch[0];
    const originalTerms = [...new Set(plainTerms(query))];
    const hasExpansion = vocabulary.some(([pattern]) => pattern.test(query));
    const covered = originalTerms.filter((term) => best?.searchable.includes(term)).length;
    const strongHeading = originalTerms.some((term) => term.length >= 3 && best?.heading.includes(term));
    const topic = query.replace(/[。！？?]+$/u, "");
    const headingMatch = textMatch.find((doc) => doc.heading && !doc.item && (
      topic === doc.heading ||
      (doc.heading.length >= 4 && /^(?:は|について)/u.test(topic.slice(doc.heading.length)) && topic.startsWith(doc.heading))
    ));
    const provision = (law, article, paragraph, item, subitem) => documents.find((doc) => (
      doc.law.id === law && doc.article === article && doc.paragraph === paragraph && doc.item === item && doc.subitem === subitem
    ));
    const act = "322AC0000000067";
    const order = "322CO0000000016";
    const decision = identifyDecision(query, act, order);
    if (decision) {
      const docs = decision.refs.map(ref => provision(...ref));
      if (docs.every(Boolean)) return {
        evidence: docs.map(doc => ({doc})),
        points: docs.map((doc,i) => ({doc, text: i === 0 && decision.summary ? decision.summary : doc.text})),
        gaps: [], confidence: {level:"candidate", reason:"相談の手続と判断条件に対応する条項です。"},
      };
    }
    // A subject alone is insufficient. Match the requested decision as well.
    const directRules = [
      [/分割/u.test(query) && /随契|随意契約/u.test(query) && /価格|金額/u.test(query) &&
        /不落|落札者が?(?:なし|いな)|入札者が?(?:なし|いな)|落札者.{0,8}契約.{0,3}拒否/u.test(query), [order, "167_2", "4"],
        "第2項・第3項による随意契約では、予定価格または落札金額を分割して計算することができるときに限り、その価格・金額の制限内で数人に分割して契約できます。"],
      [/契約書/u.test(query) && /押印|記名/u.test(query) && /確定|誰|双方|片方/u.test(query) &&
        !/電子|電磁|省略/u.test(query), [act, "234", "5"],
        "紙の契約書を作成する場合、自治体の長またはその委任を受けた者と契約の相手方の双方が記名押印しなければ契約は確定しません。"],
      [/緊急/u.test(query) && /随意契約|随契/u.test(query) && /足り|要件|理由|必要条件/u.test(query) &&
        !/少額|上限|何社/u.test(query), [order, "167_2", "1", "5"],
        "緊急を理由に随意契約とするには、緊急の必要により競争入札に付することができないことが条件です。"],
      [/監督/u.test(query) && /発注|契約|履行|工事|請負/u.test(query) && /方法|例示/u.test(query) &&
        !/検査|委託/u.test(query), [order, "167_15", "1"],
        "契約履行の監督は、立会い、指示その他の方法で行います。"],
      [/指名競争/u.test(query) && /総合評価/u.test(query) && /通知|知らせ/u.test(query) &&
        !/一般競争/u.test(query), [order, "167_12", "4"],
        "長は通常の通知事項等に加え、総合評価指名競争入札である旨と落札者決定基準も通知します。"],
      [/物件購入費|物品購入費/u.test(query) && /年度/u.test(query) &&
        /履行後|後払|(?:納入|納品|履行).{0,18}(?:払|送金)/u.test(query) &&
        !/前払|前金|繰越|閉鎖/u.test(query), [order, "143", "1", "4"]],
      [/歳入|収入/u.test(query) && /納期.{0,5}(?:決ま|一定|定ま)/u.test(query) && /年度/u.test(query) &&
        !/特別徴収|申告|通知書|延長がある|歳出/u.test(query), [order, "142", "1", "1"],
        "納期が一定の収入は原則として納期の末日の属する年度の歳入です。休日等による延長規定を適用しない末日を基準にします。"],
      [/繰越明許費|明許繰越/u.test(query) && /財源/u.test(query) && /金額|いくら|必要額/u.test(query) &&
        !/計算書|報告/u.test(query), [order, "146", "1"],
        "繰越明許費を翌年度に繰り越して使う場合、その歳出に充てるために必要な金額を当年度から翌年度へ繰り越します。"],
      [/出納.{0,5}(?:閉じ|閉鎖|締め)/u.test(query) && /月日|何月|いつ|締切日/u.test(query) &&
        !/閉鎖後|閉鎖前|決算|未払|繰越|監査|支払|歳出|支出|過ぎ/u.test(query), [act, "235_5", "1"],
        "各年度の出納は翌年度の5月31日に閉鎖します。"],
      [/補助金/u.test(query) && /出す|交付する|支給する/u.test(query) && /判断基準|公益|法的要件/u.test(query) &&
        !/概算払|前金払|精算/u.test(query), [act, "232_2", "1"],
        "自治体が補助を行えるのは、公益上必要がある場合です。"],
      [/指定金融機関/u.test(query) && /検査/u.test(query) && /不備|検査結果/u.test(query) &&
        /求め|措置/u.test(query) && !/監査委員/u.test(query), [order, "168_4", "2"],
        "会計管理者は検査をしたとき、その結果に基づき、指定金融機関等に必要な措置を講ずべきことを求めることができます。"],
      [/交付金/u.test(query) && /概算払/u.test(query) && /何号|対象|該当|列挙/u.test(query) &&
        !/前金払|精算/u.test(query), [order, "162", "1", "3"],
        "概算払の対象として第3号に補助金、負担金、交付金が列挙されています。"],
      [/誤納|過納|二重納付/u.test(query) && /払い?戻|返金/u.test(query) &&
        !/閉鎖後|過年度|還付加算金|前渡/u.test(query), [order, "165_6", "1"],
        "歳入の誤納・過納分の払戻しは、支出の手続の例により、当該収入した歳入から戻出します。"],
      [/金銭/u.test(query) && /請求権|給付|債権/u.test(query) && /時効/u.test(query) &&
        /何年|年数|特則/u.test(query) && !/更新|中断|援用|猶予/u.test(query), [act, "236", "1"],
        "自治体が持つ金銭給付を目的とする権利は、時効について他の法律に定めがあるものを除くほか、行使できる時から五年間行使しないと時効で消滅します。自治体に対する同種の権利も同様です。"],
      [/定期監査/u.test(query) && /頻度|何回|隔年|毎年/u.test(query) &&
        !/例月|現金出納|住民監査|随時|必要に応じ|以外/u.test(query), [act, "199", "4"],
        "監査委員は毎会計年度、期日を定めて少なくとも1回、財務に関する定期監査を行います。隔年では足りません。"],
    ].filter(([matches]) => matches);
    if (directRules.length === 1) {
      const [, ref, summary] = directRules[0];
      const doc = provision(...ref);
      if (doc) {
        const [shared, check] = guidance.get((ref[0] === order ? "令" : "法") + doc.place.slice(1)) || [];
        return {evidence: [{doc}], points: [{doc, text: summary || shared || doc.text}], gaps: [],
          local: Boolean(check), localChecks: check ? [check] : [],
          confidence: {level: "candidate", reason: "手続と確認したい条件に対応する条項です。"}};
      }
    }
    const missing = missingProcedure(query);
    if (missing) return askForDetail(query, {evidence: [], points: [], gaps: []}, missing);

    // Match both the actor and the operation before broad financial terminology.
    const institution = /金融機関|銀行/u.test(query);
    const cashInspection = /例月.{0,8}検査|現金出納検査|現金の出納.{0,6}検査/u.test(query);
    const bankAudit = institution && /監査委員/u.test(query) && /監査(?!委員)/u.test(query) && /収納|支払|公金/u.test(query);
    const reporting = /報告先|報告.{0,10}(?:提出|どこ|誰)|誰に.{0,6}報告/u.test(query);
    const designation = institution && /公金|収納|支払/u.test(query) &&
      /義務|任意|指定でき|指定しなければ/u.test(query) &&
      !/監査|検査|議決|告示|指定代理|収納代理|口座振替/u.test(query);
    const municipal = /市町村|(?:市|町|村)(?:の|は|が|では)/u.test(query);
    const prefectural = /都道府県|(?:都|道|府|県)(?:の|は|が|では)/u.test(query);
    const specific = [
      [designation && prefectural,
        "235", "1", "都道府県は政令に従い金融機関を指定し、公金の収納・支払を扱わせる義務があります。"],
      [designation && municipal,
        "235", "2", "市町村は政令に従い金融機関を指定し、公金の収納・支払を扱わせることができます。指定は任意です。"],
      [/指定納付受託者/u.test(query) && /委託を受け|受託した|受託者.{0,6}納付期限/u.test(query) &&
        /いつまで|期限|何日まで/u.test(query) && !/報告|届出|届け出/u.test(query),
        "231_2_5", "1", "納付の委託を受けた指定納付受託者は、自治体が指定する日までに委託された歳入等を納付します。"],
      [bankAudit && !reporting && /きっかけ|条件|場合|どんなとき|どういうとき|いつ監査|要求/u.test(query),
        "235_2", "2", "監査委員が必要と認めるとき、または長の要求があるときに、指定金融機関の公金収納・支払事務を監査できます。"],
      [(cashInspection || bankAudit) && reporting,
        "235_2", "3", "監査委員は現金出納検査や指定金融機関の公金収納・支払事務の監査の結果を、議会と長の両方に報告書として提出します。"],
      [/監査請求/u.test(query) && /理由が?な[いし]|理由を認めな/u.test(query) && /通知|公表|書面/u.test(query) &&
        !/正当な理由/u.test(query),
        "242", "5", "監査委員は請求に理由がないと認めた場合、理由を付して書面で請求人に通知し、併せて公表します。"],
    ].filter(([matches]) => matches);
    if (specific.length === 1 || (specific.length === 2 && designation && municipal && prefectural)) {
      const points = specific.map(([, article, paragraph, text]) => ({doc: provision(act, article, paragraph), text}));
      if (points.every(({doc}) => doc)) return {evidence: points.map(({doc}) => ({doc})), points, gaps: [],
        confidence: {level: "candidate", reason: "質問の主体と手続に対応する条項です。"}};
    }
    const practical = practicalSearch(query, provision, act, order);
    if (practical) return {...practical, confidence: {level: "candidate", reason: "相談の状況に対応する条文を選びました。"}};
    const afterClosing = /出納.{0,10}(?:閉鎖|締め|締切)/u.test(query);
    const mentionsIncome = /収入|歳入/u.test(query);
    const mentionsPayment = /支出|歳出|払/u.test(query);
    const collectionTypes = [
      ["分担金", [act, "224", "1"]],
      ["使用料", [act, "225", "1"]],
      ["手数料", [act, "227", "1"]],
    ].filter(([word]) => query.includes(word));
    const negotiated = /随意契約|随契/u.test(query);
    const priceConditions = /落札(?:金)?額|予定価格|納期|履行期限|条件.{0,5}(?:変更|変え)|金額の制限/u.test(query);
    const refusal = /落札(?:者|業者|した)/u.test(query) &&
      /契約.{0,6}(?:結ばな|締結しな|締結を拒|拒否|拒ん|辞退)|落札.{0,5}辞退/u.test(query);
    const failedRebid = /再度.{0,5}入札|再入札|2回目の入札|二回目の入札/u.test(query) &&
      /不落|落札者.{0,4}(?:いな|なし|なく|なか)|落札.{0,5}(?:決まらな|なか)|決まらず|決まらな|不調/u.test(query);
    const comparison = [
      [/監査請求/u.test(query) && afterClosing && /期限|日|何年/u.test(query), [[act, "242", "2"], [act, "235_5", "1"]]],
      [collectionTypes.length > 1 && !/延滞金|督促手数料/u.test(query), [
        ...(/条例/u.test(query) ? [[act, "228", "1"]] : []),
        ...collectionTypes.map(([, reference]) => reference)]],
      [/入札保証金/u.test(query) && /契約保証金/u.test(query), [[order, "167_7", "1"], [order, "167_16", "1"]]],
      [/行政財産/u.test(query) && /普通財産/u.test(query) && /貸/u.test(query), [[act, "238_4", "1"], [act, "238_5", "1"]]],
      [afterClosing && mentionsIncome && mentionsPayment || /過年度収入/u.test(query) && /過年度支出/u.test(query),
        [[order, "160", "1"], [order, "165_7", "1"]]],
      [/予備費/u.test(query) && /補正予算/u.test(query), [[act, "217", "1"], [act, "218", "1"]]],
      [afterClosing && mentionsPayment && /いつ|何月|時期|閉鎖日|締める日/u.test(query), [[act, "235_5", "1"], [order, "165_7", "1"]]],
    ].find(([matches]) => matches)?.[1];
    // Resolve recognizable fiscal concepts to their governing clauses and necessary companion provisions.
    const financeTopic = [
      [/暫定予算/u.test(query) && /本予算|予算.{0,3}成立|効力|失効/u.test(query),
        [[act, "218", "3"], [act, "218", "2"]]],
      [/決算/u.test(query) && /公表/u.test(query) && /住民|要領/u.test(query) &&
          !/否決|不認定|改善措置|監査結果/u.test(query), [[act, "233", "6"], [act, "233", "3"]]],
      [/事故/u.test(query) && /繰り?越/u.test(query) && /準用/u.test(query),
        [[order, "150", "3"], [order, "146", "2"], [act, "220", "3"]]],
      // Conditions on a subsequent contract differ from the initial bidding procedure.
      [negotiated && priceConditions && refusal && !/分割/u.test(query),
        [[order, "167_2", "3"], [order, "167_2", "1", "9"]]],
      [negotiated && priceConditions && (failedRebid || missingBidder) && !/分割/u.test(query),
        [[order, "167_2", "2"], [order, "167_2", "1", "8"]]],
      [/一般競争/u.test(query) && /資格/u.test(query) && /公示|公表/u.test(query) && !/無効|欠格/u.test(query),
        [[order, "167_5", "2"], [order, "167_5", "1"]]],
      [/検査|監督/u.test(query) && /専門|特殊な技能|技術者/u.test(query) && /委託|外部/u.test(query),
        [[order, "167_15", "4"], [act, "234_2", "1"]]],
      [/明許|繰越計算書/u.test(query) && /計算書/u.test(query) && /様式|書式|フォーマット/u.test(query) &&
          !/継続費/u.test(query), [[order, "146", "3"]]],
      [/精算残金|精算.{0,6}(?:余り|残額)|戻入/u.test(query) && /概算払|資金前渡/u.test(query) &&
          !/出納閉鎖後|委託先/u.test(query), [[order, "159", "1"]]],
      [/督促/u.test(query) && /延滞金|督促手数料/u.test(query) && /使用料|分担金|加入金|手数料|過料/u.test(query) &&
          !/地方税|市税|貸付金/u.test(query), [[act, "231_3", "2"], [act, "231_3", "1"]]],
      [/災害|浸水|被災|盗難/u.test(query) && /履行延期|返済猶予|期限の延長/u.test(query) && !/納税/u.test(query),
        [[order, "171_6", "1", "3"], [order, "171_6", "1"]]],
      [/決算/u.test(query) && /監査委員/u.test(query) && /意見/u.test(query) && /合議/u.test(query),
        [[act, "233", "4"], [act, "233", "3"], [act, "233", "2"]]],
      [/一時借入/u.test(query) && /償還|返済/u.test(query) && /年度|歳入/u.test(query) && !/最高額|上限/u.test(query),
        [[act, "235_3", "3"], [act, "235_3", "1"]]],
      [/行政財産/u.test(query) && /借地借家法/u.test(query) && /許可/u.test(query),
        [[act, "238_4", "8"], [act, "238_4", "7"]]],
      [/普通財産/u.test(query) && /解除/u.test(query) && /補償/u.test(query) && !/行政財産|指定用途/u.test(query),
        [[act, "238_5", "5"], [act, "238_5", "4"], [act, "238_4", "5"]]],
      [/職員/u.test(query) && /公有財産|財産担当/u.test(query) && /譲受|譲り受|買受/u.test(query) && /無効|効力/u.test(query),
        [[act, "238_3", "2"], [act, "238_3", "1"]]],
      [/有価証券|現金/u.test(query) && /所有.{0,4}(?:でない|ではない|属しない)|他人の/u.test(query) && /保管|預か/u.test(query),
        [[act, "235_4", "2"]]],
      [/物品(?:」)?(?:の)?(?:定義|範囲|に含|に当た)|(?:定義|範囲).{0,5}「物品」/u.test(query) && !/少額|予定価格/u.test(query),
        [[act, "239", "1"]]],
      [/決算/u.test(query) && /区分|様式|表示方法/u.test(query) && !/認定|監査/u.test(query),
        [[order, "166", "1"]]],
      [/使用料|手数料|分担金/u.test(query) && /条例/u.test(query) && /必要|定め|新設|改定|変更/u.test(query) &&
          !/督促|指定管理|滞納|公の施設|公共施設/u.test(query), [[act, "228", "1"]]],
      [/明許/u.test(query) && /計算書|議会.{0,4}報告/u.test(query), [[order, "146", "2"]]],
      [/債権管理/u.test(query) && /基本|原則|義務/u.test(query), [[act, "240", "2"]]],
      [/一時借入/u.test(query) && /返す|返済|資金繰り|償還/u.test(query), [[act, "235_3", "1"], [act, "235_3", "2"], [act, "235_3", "3"]]],
      [/使用料/u.test(query) && /時間貸し|占用|施設の利用/u.test(query) && !/条例|滞納|督促|指定管理/u.test(query),
        [[act, "225", "1"]]],
      [/公の施設|公共施設/u.test(query) && /条例/u.test(query) && /設置|管理/u.test(query) &&
          !/指定管理者|廃止|長期|独占|審査請求|区域外|利用料/u.test(query), [[act, "244_2", "1"], [act, "244", "1"]]],
      [/公の施設|公共施設|指定管理者/u.test(query) && /審査請求/u.test(query),
        [[act, "244_4", "1"], [act, "244_4", "2"], [act, "244_4", "3"], [act, "244_4", "4"]]],
      [/公の施設|公共施設/u.test(query) && /利用.{0,8}(?:拒|断|差別)|差別的取扱|正当な理由/u.test(query),
        [[act, "244", "2"], [act, "244", "3"]]],
      [/公の施設|公共施設/u.test(query) && /区域外|他の自治体|別の自治体|他の市町村/u.test(query),
        [[act, "244_3", "1"], [act, "244_3", "2"], [act, "244_3", "3"]]],
      [/公の施設|公共施設/u.test(query) && /廃止|長期.{0,5}独占|独占.{0,5}長期/u.test(query),
        [[act, "244_2", "2"]]],
      [/指定管理者/u.test(query) && /取消|取り消|業務停止|業務.{0,8}停止|指示に従わ/u.test(query),
        [[act, "244_2", "11"], [act, "244_2", "10"]]],
      [/指定管理者/u.test(query) && /報告を求|実地調査|実地で調査|必要な指示/u.test(query),
        [[act, "244_2", "10"]]],
      [/指定管理者/u.test(query) && /利用料金/u.test(query), [[act, "244_2", "8"], [act, "244_2", "9"]]],
      [/指定管理者/u.test(query) && /事業報告書|年度.{0,18}報告/u.test(query), [[act, "244_2", "7"]]],
      [/指定管理者/u.test(query) && /指定.{0,8}(?:期間|手続)|議会.{0,5}議決/u.test(query),
        [[act, "244_2", "3"], [act, "244_2", "4"], [act, "244_2", "5"], [act, "244_2", "6"]]],
      [/包括外部監査/u.test(query) && /財政的援助|補助金|出資先|指定管理者/u.test(query),
        [[act, "252_37", "4"], [act, "199", "7"], [order, "140_7", "1"], [order, "140_7", "2"], [order, "140_7", "3"]]],
      [/包括外部監査/u.test(query) && /出頭|帳簿|書類.{0,4}提出|協議/u.test(query),
        [[act, "252_38", "1"], [act, "252_38", "5"], [order, "174_49_29", "1"]]],
      [/包括外部監査/u.test(query) && /公表|措置.{0,6}通知/u.test(query),
        [[act, "252_38", "3"], [act, "252_38", "6"], [act, "252_37", "5"]]],
      [/包括外部監査/u.test(query) && /監査.{0,7}(?:実施|何回)|結果.{0,9}(?:報告|提出)|報告書.{0,12}(?:提出|期限)/u.test(query),
        [[act, "252_37", "3"], [act, "252_37", "5"], [act, "252_36", "7"]]],
      [/包括外部監査/u.test(query) && /告示/u.test(query),
        [[act, "252_36", "6"], [act, "252_36", "5", "1"], [act, "252_36", "5", "2"],
          [order, "174_49_28", "1", "1"], [order, "174_49_28", "1", "2"]]],
      [/包括外部監査/u.test(query) && /記載|契約書|終期|支払方法/u.test(query),
        [[act, "252_36", "5"], [act, "252_36", "5", "1"], [act, "252_36", "5", "2"],
          [act, "252_36", "7"], [order, "174_49_24", "1"], [order, "174_49_27", "1"]]],
      [/包括外部監査/u.test(query) && /締結|契約|議決|監査委員|連続/u.test(query),
        [[act, "252_36", "1"], [act, "252_36", "2"], [act, "252_36", "3"], [act, "252_36", "4"], [order, "174_49_26", "1"]]],
      [/特定歳入等|特定収納事務/u.test(query) && /地方税|延滞金|督促手数料|地方税共同機構/u.test(query),
        [[act, "243_2_7", "1"], [order, "173_4", "1", "1"], [act, "243_2_7", "2"]]],
      [/補正予算/u.test(query) && /調製後|調製した後|新たな事由/u.test(query), [[act, "218", "1"]]],
      [/特別会計/u.test(query) && /業務量|弾力/u.test(query) && /経費|給料|収入|報告/u.test(query),
        [[act, "218", "4"], [order, "149", "1"]]],
      [/指定代理金融機関|収納代理金融機関/u.test(query) && /意見|聴取/u.test(query),
        [[order, "168", "7"], [order, "168", "3"], [order, "168", "4"]]],
      [/指定公金事務取扱者|委託先|受託者/u.test(query) && /支出|歳出/u.test(query) &&
          /資金.{0,6}交付|支出.{0,8}(?:報告|結果)|会計管理者.{0,6}報告/u.test(query),
        [[act, "243_2_6", "2"], [act, "243_2_6", "3"]]],
      [/契約保証金|履行保証.{0,4}担保/u.test(query) && /不履行|義務.{0,12}履行しな|違約金|損害賠償/u.test(query),
        [[act, "234_2", "2"], [order, "167_16", "2"], [order, "167_7", "2"]]],
      [/保証金|代替担保/u.test(query) && /落札/u.test(query) &&
          /帰属|没収|返還|辞退|締結しな|契約しな|結ばな/u.test(query), [[act, "234", "4"], [order, "167_7", "2"]]],
      [/指名競争入札|指名入札/u.test(query) && /保証金|代替担保/u.test(query),
        [[order, "167_13", "1"], [order, "167_7", "1"], [order, "167_7", "2"]]],
      [/指定金融機関|収納代理金融機関|指定代理金融機関/u.test(query) && /告示/u.test(query) &&
          /指定|変更|切り替え/u.test(query), [[order, "168", "8"]]],
      [/当初予算/u.test(query) && /提出期限|何日前/u.test(query), [[act, "211", "1"]]],
      [/徴収.{0,5}処分/u.test(query) && /審査請求|出訴|裁判/u.test(query) && /使用料|手数料|加入金|分担金/u.test(query),
        [[act, "229", "1"], [act, "229", "2"], [act, "229", "3"], [act, "229", "4"], [act, "229", "5"]]],
      [/支出命令/u.test(query) && /確定.{0,3}前/u.test(query) && /電話料金|通信料|電気通信役務/u.test(query),
        [[order, "160_2", "1", "2"], [order, "160_2", "1", "2", "2"], [act, "232_4", "1"]]],
      [/支出命令/u.test(query) && /会計管理者/u.test(query) && /債務の確定|法令違反/u.test(query) &&
          /確認/u.test(query) && !/確定.{0,3}前/u.test(query), [[act, "232_4", "2"], [act, "232_4", "1"]]],
      [/支出命令/u.test(query) && /債務.{0,2}確定/u.test(query) && /確定前|確定する前/u.test(query) && /水道料金|電気料金|ガス料金/u.test(query),
        [[order, "160_2", "1", "2"], [order, "160_2", "1", "2", "1"], [act, "232_4", "1"]]],
      [/支出命令/u.test(query) && /債務.{0,2}確定/u.test(query) && /確定前|確定する前/u.test(query),
        [[act, "232_4", "1"], [order, "160_2", "1", "1"], [order, "160_2", "1", "2"],
          ...["1", "2", "3"].map((subitem) => [order, "160_2", "1", "2", subitem])]],
      [/総合評価/u.test(query) && /意見.{0,2}聴|意見聴取/u.test(query),
        [[order, "167_10_2", "4"], [order, "167_10_2", "5"]]],
      [/監査/u.test(query) && /勧告/u.test(query) && /理由/u.test(query) && /公表/u.test(query), [[act, "199", "11"]]],
      [/監査/u.test(query) && /勧告/u.test(query) && /合議|決定|出せる条件|特に措置/u.test(query) &&
        !/外部監査|住民監査請求|停止/u.test(query), [[act, "199", "11"], [act, "199", "12"]]],
      [/委託手数料|委託した手数料/u.test(query) && /繰替|繰り替え/u.test(query),
        [[order, "164", "1"], [order, "164", "1", "4"]]],
      [/復権/u.test(query) && /一般競争入札/u.test(query), [[order, "167_4", "1"], [order, "167_4", "1", "2"]]],
      [/小切手/u.test(query) && /給与|退職手当/u.test(query), [[order, "165_3", "3"], [act, "232_6", "1"]]],
      [/小切手/u.test(query) && /提示/u.test(query) && /金融機関|十日|10日|一年|1年/u.test(query), [[act, "232_6", "2"], [act, "232_6", "1"]]],
      [/小切手|公金振替書/u.test(query) && /記載|受取人|振出.{0,10}通知/u.test(query),
        [[order, "165_3", "1"], [order, "165_3", "2"], [order, "165_3", "4"], [act, "232_6", "1"]]],
      [/指定金融機関/u.test(query) && /小口|現金.{0,6}支払|公金振替書/u.test(query),
        [[act, "232_6", "1"], [order, "165_3", "5"]]],
      [/小切手/u.test(query) && /償還/u.test(query) && /所持|請求|持って/u.test(query), [[order, "165_4", "1"]]],
      [/隔地払|送金/u.test(query) && /取消|取り消|歳入.{0,8}納付/u.test(query),
        [[order, "165_5", "3"], [order, "165", "1"]]],
      [/小切手/u.test(query) && /振出|未払い/u.test(query) && /翌年度|剰余金|一年|1年|繰越/u.test(query),
        [[order, "165_5", "1"], [order, "165_5", "2"]]],
      [/時効/u.test(query) && /更新/u.test(query) && /納入.{0,3}通知|督促/u.test(query), [[act, "236", "4"]]],
      [/債務名義/u.test(query) && /督促/u.test(query), [[order, "171_2", "1"], [order, "171_2", "1", "2"]]],
      [/指定金融機関/u.test(query) && /都道府県/u.test(query) && /市町村/u.test(query) && /議決/u.test(query),
        [[order, "168", "1"], [order, "168", "2"]]],
      [/監査/u.test(query) && /報告|結果/u.test(query) && /合議.{0,10}(?:不成立|成立し|できな|まとまら)|意見.{0,8}(?:一致しな|割れ|異な)/u.test(query) &&
        !/外部監査|住民監査請求/u.test(query), [[act, "199", "13"], [act, "199", "12"], [act, "199", "9"]]],
      [/監査/u.test(query) && /意見/u.test(query) && /報告.{0,10}(?:添え|付け)|監査委員の意見.{0,10}(?:公表|提出)/u.test(query) &&
        !/外部監査|一致しな|割れ/u.test(query), [[act, "199", "10"], [act, "199", "12"]]],
      [/監査/u.test(query) && /結果|報告書/u.test(query) && /提出先|提出|公表|合議/u.test(query) &&
        !/外部監査|住民監査請求|措置|勧告|意見/u.test(query), [[act, "199", "9"], [act, "199", "12"]]],
      [/監査/u.test(query) && /市長|町長|村長|知事|自治体の長/u.test(query) &&
        /要求|求め|依頼/u.test(query) && !/外部監査|住民監査請求/u.test(query), [[act, "199", "6"]]],
      [/監査/u.test(query) && /随時監査|臨時.{0,5}監査|定期.{0,10}以外|必要.{0,8}いつでも/u.test(query) &&
        !/外部監査|金融機関/u.test(query), [[act, "199", "5"], [act, "199", "1"]]],
      [/行政監査/u.test(query) && /対象|除外|労働委員会|収用委員会|法定受託事務/u.test(query),
        [[act, "199", "2"], [order, "140_5", "1"], [order, "140_5", "2"], [order, "121_4", "1"], [order, "121_4", "2"]]],
      [/行政監査|財務監査/u.test(query) && /適時|適法|法令どおり|最少の経費|最大の効果|合理化|規模の適正化/u.test(query),
        [[act, "199", "3"], [act, "2", "14"], [act, "2", "15"], ...(/行政監査/u.test(query) ? [[order, "140_6", "1"]] : [])]],
      [/財務監査/u.test(query) && /毎会計年度|会計年度ごと|定期/u.test(query), [[act, "199", "1"], [act, "199", "4"]]],
      [/監査/u.test(query) && /勧告/u.test(query) && /勧告.{0,5}(?:受けたら|後)/u.test(query), [[act, "199", "15"]]],
      [/開札/u.test(query) && /立ち会わない|立会いがな/u.test(query) && !/電子|電磁/u.test(query),
        [[order, "167_8", "1"]]],
      [/総合評価/u.test(query) && /落札者決定基準/u.test(query) && /公告/u.test(query),
        [[order, "167_10_2", "3"], [order, "167_10_2", "6"]]],
      [/不用/u.test(query) && /備品|物品/u.test(query) && /売払|売り払/u.test(query), [[order, "170_4", "1"]]],
      [/基金/u.test(query) && /目的外|別の目的/u.test(query) && /処分|取り崩/u.test(query), [[act, "241", "3"]]],
      [/旅費|出張費/u.test(query) && /概算/u.test(query) && !/二年度|年度をまた|(?:旅費|出張費)以外/u.test(query), [[order, "162", "1", "1"]]],
      [/概算払/u.test(query) && /訴訟/u.test(query) && !/一覧|精算|残金/u.test(query),
        [[order, "162", "1", "5"], [order, "162", "1"], [act, "232_5", "2"]]],
      [/前金払/u.test(query) && /委託費|委託料/u.test(query) && !/一覧|精算|保証|規則|例外|運賃/u.test(query),
        [[order, "163", "1", "2"], [order, "163", "1"], [act, "232_5", "2"]]],
      [/概算払/u.test(query) && /経費|費目|規則|対象/u.test(query) && !/年度|精算|残金/u.test(query),
        [[order, "162", "1"], ...["1", "2", "3", "4", "5", "6"].map((item) => [order, "162", "1", item]), [act, "232_5", "2"]]],
      [/前金払/u.test(query) && /経費|費目|規則|対象/u.test(query) && !/保証|公共工事|契約しがた/u.test(query),
        [[order, "163", "1"], ...["1", "2", "3", "4", "5", "6", "7", "8"].map((item) => [order, "163", "1", item]), [act, "232_5", "2"]]],
      [/資金.{0,8}前渡/u.test(query) && /他の自治体|他団体|(?:別の|隣の?|他の)(?:市|町|村|県)の職員/u.test(query), [[order, "161", "3"]]],
      [/資金.{0,8}前渡/u.test(query) && /誤納|過納|払戻|払い戻|還付加算金/u.test(query),
        [[order, "161", "2"], [order, "161", "1"], [act, "232_5", "2"]]],
      [/資金.{0,8}前渡/u.test(query) && /対象|経費|費目|財務規則|範囲|どんな費用/u.test(query) && !/精算|残金/u.test(query),
        [[order, "161", "1"], ...Array.from({ length: 17 }, (_, index) => [order, "161", "1", String(index + 1)]), [act, "232_5", "2"]]],
      [/繰替払|繰り替えて/u.test(query) && /経費|費目|報奨金|収入金|売りさばき|規則/u.test(query),
        [[order, "164", "1"], ...["1", "2", "3", "4", "5"].map((item) => [order, "164", "1", item]), [act, "232_5", "2"]]],
      [/隔地/u.test(query) && /[1一]年/u.test(query) && /過ぎ|経過/u.test(query), [[order, "165", "2"]]],
      [/再度.{0,2}入札|再入札/u.test(query) && /予定価格/u.test(query) && !negotiated && !failedRebid, [[order, "167_8", "4"]]],
      [/指名競争入札|指名.{0,12}入札日時/u.test(query) && /通知|知らせる/u.test(query), [[order, "167_12", "2"]]],
      [/会計年度/u.test(query) && /開始日|終了日|何月.{0,5}始ま/u.test(query), [[act, "208", "1"]]],
      [/総計予算主義/u.test(query) || /相殺.{0,12}差額.{0,12}予算/u.test(query), [[act, "210", "1"]]],
      [/予算/u.test(query) && /住民.{0,5}公表/u.test(query) && /送付|議長.{0,12}送/u.test(query),
        [[act, "219", "1"], [act, "219", "2"]]],
      [/誤納|過納金/u.test(query) && /戻出/u.test(query), [[order, "165_6", "1"]]],
      [/一時借入金/u.test(query) && /最高額|上限/u.test(query) && /償還|返済/u.test(query),
        [[act, "235_3", "2"], [act, "235_3", "3"]]],
      [/金銭/u.test(query) && /消滅時効/u.test(query) && /何年/u.test(query), [[act, "236", "1"]]],
      [/一般競争入札/u.test(query) && /公告/u.test(query) && /資格|無効/u.test(query),
        [[order, "167_6", "1"], [order, "167_6", "2"]]],
      [/入札書/u.test(query) && /撤回|差し替|書き?換え|書き?替え|提出後.{0,8}訂正/u.test(query), [[order, "167_8", "3"]]],
      [(/落札/u.test(query) && /同額|同価/u.test(query)) || (/入札|落札/u.test(query) && /くじ|抽選/u.test(query)), [[order, "167_9", "1"]]],
      [/徴収停止/u.test(query) && /債権.{0,4}免除|履行延期.{0,12}免除/u.test(query),
        [[order, "171_5", "1"], [order, "171_7", "1"]]],
      [/履行延期/u.test(query) && /免除/u.test(query) && /議決/u.test(query) && !/第三者|転貸/u.test(query),
        [[order, "171_7", "3"], [order, "171_7", "1"]]],
      [/第三者|転貸/u.test(query) && /貸付|貸し付|転貸/u.test(query) && /免除/u.test(query),
        [[order, "171_7", "2"], [order, "171_7", "1"], [order, "171_7", "3"], [order, "171_6", "1", "5"]]],
      [/履行延期|履行を延期/u.test(query) && /免除/u.test(query),
        [[order, "171_7", "1"], [order, "171_7", "3"]]],
      [/決算/u.test(query) && /監査委員/u.test(query) && /合議|審査に付|付議|意見.{0,8}決定/u.test(query),
        [[act, "233", "2"], [act, "233", "4"], [act, "233", "3"], [order, "166", "2"]]],
      [/決算/u.test(query) && /否決|不認定|認定されな/u.test(query) && /措置|報告|公表/u.test(query),
        [[act, "233", "7"]]],
      [/決算/u.test(query) && /議会/u.test(query) && /書類|調書|明細書|添付/u.test(query),
        [[act, "233", "5"], [order, "166", "2"], [act, "233", "3"]]],
      [/決算/u.test(query) && /会計管理者|出納閉鎖|出納の閉鎖/u.test(query) && /提出|添付|証書/u.test(query),
        [[act, "233", "1"], [order, "166", "1"], [order, "166", "2"]]],
      [/随意契約/u.test(query) && /新商品|新製品|新役務|新サービス/u.test(query),
        [[order, "167_2", "1", "4"], [act, "234", "2"]]],
      [/随意契約/u.test(query) && /障害者支援|福祉施設|障害福祉|地域活動支援|作業所|シルバー人材|母子|父子|就労訓練/u.test(query),
        [[order, "167_2", "1", "3"], [act, "234", "2"]]],
      [/分割/u.test(query) && /契約/u.test(query) && /入札者.{0,6}(?:いな|な[いし])|再入札|再度.{0,5}入札|落札/u.test(query),
        [[order, "167_2", "4"], [order, "167_2", "2"], [order, "167_2", "3"]]],
      [negotiated && /時価|市場価格|相場/u.test(query) && /著しく.{0,4}有利/u.test(query),
        [[order, "167_2", "1", "7"], [act, "234", "2"]]],
      [negotiated && /競争入札/u.test(query) && /不利/u.test(query),
        [[order, "167_2", "1", "6"], [act, "234", "2"]]],
      [/随意契約/u.test(query) && /緊急|災害/u.test(query) && /入札/u.test(query),
        [[order, "167_2", "1", "5"], [act, "234", "2"]]],
      [/随意契約/u.test(query) && /性質|目的/u.test(query) && /競争入札.{0,8}適(?:し|さ)な/u.test(query),
        [[order, "167_2", "1", "2"], [act, "234", "2"]]],
      [refusal && !/入札保証金/u.test(query),
        [[order, "167_2", "1", "9"], [order, "167_2", "3"], [act, "234", "2"]]],
      [failedRebid,
        [[order, "167_2", "1", "8"], [order, "167_2", "2"], [act, "234", "2"]]],
      [/指定納付受託者/u.test(query) && /取消|取り消/u.test(query) && /告示/u.test(query) &&
          !/事由|要件|場合|条件|報告|虚偽|違反|取消しと|取り消せ/u.test(query),
        [[act, "231_2_7", "2"], [act, "231_2_7", "1"]]],
      [/指定納付受託者/u.test(query) && /取消|取り消/u.test(query),
        [[act, "231_2_7", "1"], [act, "231_2_7", "1", "1"], [act, "231_2_7", "1", "2"],
          [act, "231_2_7", "1", "3"], [act, "231_2_7", "1", "4"], [act, "231_2_7", "2"], [order, "158", "1"]]],
      [/指定納付受託者/u.test(query) && /立入|立ち入|検査/u.test(query) && /証明書|身分/u.test(query),
        [[act, "231_2_6", "4"], [act, "231_2_6", "3"]]],
      [/指定納付受託者/u.test(query) && /立入|立ち入|監督|報告.{0,8}求/u.test(query) && /長|職員|自治体/u.test(query),
        [[act, "231_2_6", "3"], [act, "231_2_6", "2"], [act, "231_2_6", "5"]]],
      [/指定納付受託者/u.test(query) && /帳簿/u.test(query) && /保存|備え付け|備付|記載/u.test(query),
        [[act, "231_2_6", "1"]]],
      [/指定納付受託者/u.test(query) && /変更/u.test(query) && /届出|届け|告示/u.test(query),
        [[act, "231_2_3", "3"], [act, "231_2_3", "4"]]],
      [/指定納付受託者/u.test(query) && /告示|公告/u.test(query), [[act, "231_2_3", "2"]]],
      [/指定納付受託者/u.test(query) && /報告/u.test(query) && /受託|委託/u.test(query), [[act, "231_2_5", "2"]]],
      [/指定納付受託者/u.test(query) && /委託日|期限|納付日|納付.{0,8}みな/u.test(query),
        [[act, "231_2_5", "1"], [act, "231_2_5", "3"]]],
      [/指定納付受託者|納付事務/u.test(query) && /資格|要件|財産的基礎|社会的信用/u.test(query),
        [[order, "158", "1", "1"], [order, "158", "1", "2"], [order, "158", "1"]]],
      [/証券|小切手/u.test(query) && /取立|取り立て/u.test(query) && /再委託|金融機関.{0,8}委託/u.test(query),
        [[order, "157", "3"], [act, "231_2", "5"]]],
      [/証券|小切手/u.test(query) && /取立|取り立て/u.test(query) && /委託|費用|手数料/u.test(query),
        [[order, "157", "1"], [order, "157", "2"], [act, "231_2", "5"], [order, "156", "1"]]],
      [/証券|小切手/u.test(query) && /不渡り|支払われな|支払.{0,8}拒絶|支払がな/u.test(query) && /通知|還付|返却/u.test(query),
        [[order, "156", "3"], [act, "231_2", "4"]]],
      [/証券|小切手/u.test(query) && /受領|受取/u.test(query) && /拒絶|断|確実/u.test(query),
        [[order, "156", "2"], [order, "156", "1", "1"]]],
      [/納入通知|納入の通知/u.test(query) && /口頭|掲示|通知書|記載|書面/u.test(query),
        [[order, "154", "3"], [order, "154", "2"], [act, "231", "1"]]],
      [/納入通知|納入の通知/u.test(query) && /歳入|地方交付税|補助金|地方債|地方譲与税|滞納処分費/u.test(query) &&
        /必要|不要|例外|省略|要る|しなく/u.test(query),
        [[order, "154", "2"], [act, "231", "1"]]],
      [/分担金/u.test(query) && /課税|水利地益税|共同施設税/u.test(query),
        [[order, "153", "1"], [act, "224", "1"]]],
      [/予算/u.test(query) && /執行計画|配当/u.test(query) && /計画|定期|臨時|手続|配当/u.test(query) && !/配当.{0,10}通知|会計管理者/u.test(query),
        [[order, "150", "1"], [order, "150", "1", "1"], [order, "150", "1", "2"], [act, "220", "1"], [order, "151", "1"]]],
      [/流用/u.test(query) && /款|項|歳出予算/u.test(query),
        [[act, "220", "2"], [order, "151", "1"]]],
      [/規則|規程/u.test(query) && /制定|改正|作る|変更/u.test(query) && /新た.{0,8}予算|予算措置|予算上の措置|追加.{0,6}予算/u.test(query),
        [[act, "222", "2"]]],
      [/信託/u.test(query) && /議会/u.test(query) && /書類|提出|計算期/u.test(query),
        [[act, "243_3", "3"], [order, "173_6", "2"], [act, "221", "3"], [order, "152", "5"]]],
      [/法人|株式会社/u.test(query) && /議会/u.test(query) && /経営状況|事業計画|決算|書類/u.test(query),
        [[act, "243_3", "2"], [order, "173_6", "1"], [act, "221", "3"]]],
      [/信託/u.test(query) && /調査|報告を求め|報告徴収/u.test(query),
        [[order, "152", "5"], [act, "221", "3"], [act, "221", "2"]]],
      [/法人|株式会社/u.test(query) && /債務.{0,5}負担|保証|損失補償/u.test(query) && /調査|報告徴収/u.test(query),
        [[order, "152", "4"], [order, "152", "4", "1"], [order, "152", "4", "2"], [act, "221", "3"]]],
      [/法人|株式会社/u.test(query) && /出資|設立/u.test(query) && /調査|報告徴収/u.test(query),
        [[order, "152", "1"], [order, "152", "1", "2"], [order, "152", "1", "3"], [act, "221", "3"]]],
      [/予算.{0,6}執行|執行状況/u.test(query) && /委員会|委員の所管/u.test(query) && /実地|調査|報告|措置/u.test(query),
        [[act, "221", "1"]]],
      [/予算.{0,6}執行|執行状況/u.test(query) && /請負|納入者|補助金|補助団体|補助先|交付金|貸付金|委託/u.test(query) && /調査|報告/u.test(query),
        [[act, "221", "2"]]],
      [/監査委員/u.test(query) && /金融機関|銀行/u.test(query) && /検査/u.test(query) && /報告|結果.{0,12}聞/u.test(query),
        [[order, "168_4", "3"], [order, "168_4", "1"]]],
      [/指定金融機関/u.test(query) && /検査/u.test(query) && /措置/u.test(query), [[order, "168_4", "2"]]],
      [/指定金融機関/u.test(query) && /会計管理者/u.test(query) && /検査|調べ/u.test(query), [[order, "168_4", "1"]]],
      [/公金|歳入|指定公金事務取扱者/u.test(query) && /払込|払い込/u.test(query) && /計算書|内訳/u.test(query), [[order, "173_2", "2"]]],
      [/繰上充用/u.test(query) || (/歳入不足|歳入が歳出に不足/u.test(query) && /翌年度|翌年/u.test(query)), [[order, "166_2", "1"]]],
      [/財産/u.test(query) && /公有財産以外|定義|財産には|債権.{0,8}基金/u.test(query), [[act, "237", "1"]]],
      [/行政財産/u.test(query) && /審査請求/u.test(query),
        [[act, "238_7", "1"], [act, "238_7", "2"], [act, "238_7", "3"], [act, "238_7", "4"]]],
      [/旧慣/u.test(query) && /公有財産|使用/u.test(query), [[act, "238_6", "1"], [act, "238_6", "2"]]],
      [/普通財産/u.test(query) && /指定用途|用途.{0,6}(?:供|廃止)/u.test(query) && /解除/u.test(query),
        [[act, "238_5", "6"], [act, "238_5", "7"], [act, "238_5", "8"]]],
      [/公有財産|行政財産/u.test(query) && /協議/u.test(query) && /長|委員/u.test(query),
        [[act, "238_2", "2"]]],
      [/行政財産/u.test(query) && /用途.{0,5}廃止/u.test(query) && /引継|引き継|引き渡/u.test(query),
        [[act, "238_2", "3"]]],
      [/普通財産|行政財産/u.test(query) && /貸付|貸し付|借受|契約/u.test(query) && /解除|補償/u.test(query) &&
        /公用|公共用|損失|補償/u.test(query),
        [[act, "238_5", "4"], [act, "238_5", "5"], [act, "238_4", "5"]]],
      [/行政財産/u.test(query) && /使用許可|使用.{0,5}許可/u.test(query) && /取消|取り消/u.test(query),
        [[act, "238_4", "9"], [act, "238_4", "7"]]],
      [/行政財産|区分所有/u.test(query) && /特定施設|建物.{0,5}一部/u.test(query) && /譲渡|譲受/u.test(query) && /貸/u.test(query),
        [[act, "238_4", "3"], [act, "238_4", "4"], [act, "238_4", "2", "2"]]],
      [/行政財産/u.test(query) && /地上権/u.test(query),
        [[act, "238_4", "2", "5"], [act, "238_4", "2"], [order, "169_4", "1"], [order, "169_4", "2"],
          ...["1", "2", "3", "4", "5", "6"].map(item => [order, "169_4", "1", item]),
          ...["1", "2", "3", "4", "5", "6", "7"].map(item => [order, "169_4", "2", item])]],
      [/行政財産/u.test(query) && /地役権/u.test(query),
        [[act, "238_4", "2", "6"], [act, "238_4", "2"], [order, "169_5", "1"], [order, "169_5", "2"]]],
      [/行政財産/u.test(query) && /隣接地|隣の土地|またが/u.test(query) && /区分所有|区分して所有/u.test(query) && /貸/u.test(query),
        [[act, "238_4", "2", "3"], [act, "238_4", "2"]]],
      [/行政財産/u.test(query) && /区分所有|区分して所有/u.test(query) && /貸/u.test(query),
        [[act, "238_4", "2", "2"], [act, "238_4", "2"], [order, "169_2", "1"],
          ...["1", "2", "3", "4"].map(item => [order, "169_2", "1", item])]],
      [/行政財産/u.test(query) && /堅固|工作物|鉄骨造|コンクリート造/u.test(query) && /貸/u.test(query),
        [[act, "238_4", "2", "1"], [act, "238_4", "2"], [order, "169", "1"]]],
      [/庁舎/u.test(query) && /余裕|空き|未使用/u.test(query) && /貸/u.test(query),
        [[act, "238_4", "2", "4"], [act, "238_4", "2"], [order, "169_3", "1"]]],
      [/物品|基金.{0,6}動産/u.test(query) && /出納/u.test(query) && /長.{0,6}通知|会計管理者|通知.{0,3}必要/u.test(query),
        [[order, "170_3", "1"], [order, "168_7", "2"]]],
      [/職員/u.test(query) && /物品|備品/u.test(query) && /譲り受け|譲受け|買い取/u.test(query),
        [[act, "239", "2"], [order, "170_2", "1"], [order, "170_2", "1", "1"], [order, "170_2", "1", "2"]]],
      [/債権/u.test(query) && /督促/u.test(query), [[act, "240", "2"], [order, "171", "1"]]],
      [/債権/u.test(query) && /履行延期|履行期限.{0,8}(?:延ば|延長)|分割/u.test(query), [[order, "171_6", "1"], [order, "171_6", "2"]]],
      [/公金|指定公金事務取扱者/u.test(query) && /支出|歳出|支払/u.test(query) && /委託/u.test(query),
        [[act, "243_2_6", "1"], [order, "173_3", "1"]]],
      [/公金/u.test(query) && /私人|民間/u.test(query), [[act, "243", "1"]]],
      [/行政財産/u.test(query) && /使用許可|使用.{0,6}許可/u.test(query) && /使用料/u.test(query),
        [[act, "225", "1"], [act, "238_4", "7"]]],
      [/予備費/u.test(query) && /議会.{0,16}(?:否決|退け|認められな)/u.test(query), [[act, "217", "2"]]],
      [/出納(?:整理|を締め切|の締切)/u.test(query) && /期間|何月|いつ|締切/u.test(query), [[act, "235_5", "1"]]],
      [/歳計現金/u.test(query) && /安全|確実|効率|有利/u.test(query), [[act, "235_4", "1"], [order, "168_6", "1"]]],
      [/歳入歳出.{0,8}現金|歳計現金/u.test(query) && /金融機関|預け|預金|保管/u.test(query), [[order, "168_6", "1"]]],
      [/監査請求/u.test(query) && /期間|期限|何年|1年|一年|正当な理由/u.test(query), [[act, "242", "2"]]],
      [/公の施設|公共施設|自治体の施設|市民会館/u.test(query) && /使用料|利用料/u.test(query), [[act, "225", "1"]]],
      [/手数料/u.test(query) && /事務|証明|申請|交付/u.test(query), [[act, "227", "1"]]],
      [/調定|歳入.{0,24}納入/u.test(query), [[act, "231", "1"], [order, "154", "1"]]],
      [/公益|自治体|地方公共団体|団体|市の予算/u.test(query) && /補助|寄附|寄付/u.test(query), [[act, "232_2", "1"]]],
      [/支出命令/u.test(query) || (/会計管理者/u.test(query) && /長の命令|長が命じ|支出.{0,12}確認/u.test(query)), [[act, "232_4", "1"], [act, "232_4", "2"]]],
      [/支出負担行為|支出の原因/u.test(query) && /従う|契約|法令|予算/u.test(query), [[act, "232_3", "1"]]],
      [/剰余金|決算.{0,24}(?:余った|余り|基金)/u.test(query), [[act, "233_2", "1"]]],
      [/契約の履行の確保|(?:納品|納入|給付|契約|履行).{0,30}(?:検査|監督)/u.test(query) ||
          (/委託|請負/u.test(query) && /監督/u.test(query) && /検査/u.test(query) && !/監査委員/u.test(query)),
        [[act, "234_2", "1"], [order, "167_15", "2"], [order, "167_15", "1"], [order, "167_15", "3"], [order, "167_15", "4"]]],
      [/長期継続契約/u.test(query) && /条例/u.test(query) && /対象|範囲/u.test(query),
        [[order, "167_17", "1"], [act, "234_3", "1"]]],
      [/長期継続契約/u.test(query), [[act, "234_3", "1"], [order, "167_17", "1"]]],
      [/行政財産|行政目的に使う財産/u.test(query) && /貸|管理及び処分/u.test(query), [[act, "238_4", "1"], [act, "238_4", "2"]]],
      [/基金/u.test(query) && /設置|設け|作る|積み立て/u.test(query), [[act, "241", "1"]]],
      // Require both the procedure and its object or purpose before lexical ranking.
      [/随契|随意契約|特命/u.test(query) && /(?:メーカー|製造元|一社|1社)しか|相手方を限定/u.test(query),
        [[order, "167_2", "1", "2"], [order, "167_2", "1"], [act, "234", "2"]]],
      [/継続費/u.test(query) && /総額|年割額|全体額|年度ごと/u.test(query) && !/精算|逓次/u.test(query), [[act, "212", "1"], [act, "212", "2"]]],
      [/予算/u.test(query) && /議長/u.test(query) && /送付|送る/u.test(query) && !/決算/u.test(query), [[act, "219", "1"]]],
      [/会計年度独立|年度独立の原則/u.test(query), [[act, "208", "2"]]],
      [/債権者/u.test(query) && /支出/u.test(query) && /債権者のため/u.test(query), [[act, "232_5", "1"]]],
      [periodical.test(query) && /前金払|前払い/u.test(query), [[order, "163", "1", "5"], [order, "163", "1"]]],
      [/債務負担行為/u.test(query) && /予算/u.test(query) && !/比較|違い/u.test(query), [[act, "214", "1"]]],
      [/繰越明許費/u.test(query) && /計上|予算で定め|設定の条件/u.test(query) && !/計算書|報告/u.test(query), [[act, "213", "1"]]],
      [/事故繰り?越/u.test(query) && /根拠|契約後|中断|発注後|例外|法律/u.test(query), [[act, "220", "3"], [order, "150", "3"], [order, "146", "2"]]],
      [/戻入/u.test(query) && /誤|過渡|支払|二重|返納通知/u.test(query), [[order, "159", "1"]]],
      [/口座(?:振替|に振り?替)/u.test(query) && /支出|振込|支払|代金|受注者|債権者/u.test(query) && !/歳入|納付|納入義務者/u.test(query), [[order, "165_2", "1"]]],
      [/隔地払/u.test(query) && /送金|受取|方法/u.test(query), [[order, "165", "1"], [order, "165", "2"]]],
      [/使用料/u.test(query) && /徴収|取る|使用料を求め|使用料を課/u.test(query) && !/督促|指定管理|滞納|免除/u.test(query), [[act, "225", "1"]]],
      [/貸付金/u.test(query) && /督促/u.test(query) && /返済|履行期限/u.test(query), [[order, "171", "1"], [act, "240", "2"]]],
      [/公有財産/u.test(query) && /分類|範囲/u.test(query), [[act, "238", "3"], [act, "238", "4"], [act, "238", "1", "1"]]],
      [/行政財産/u.test(query) && /目的外使用|使用許可/u.test(query), [[act, "238_4", "7"], [act, "238_4", "8"]]],
      [/財産|土地|資産/u.test(query) && /無償譲渡|無償で譲/u.test(query), [[act, "237", "2"]]],
      // General procedure questions follow the narrower exceptions and comparisons above.
      [/(?:せり|競り)売り?/u.test(query) && /場合|条件|対象|でき|可能|要件/u.test(query), [[order, "167_3", "1"]]],
      [/総合評価/u.test(query) && /一般競争|入札/u.test(query) && /手順|手続|流れ|価格以外/u.test(query) && !/指名競争/u.test(query),
        ["1", "3", "4", "5", "6"].map(p => [order, "167_10_2", p])],
      [/くじ|抽選/u.test(query) && /提示額|最低額|最低価格|応札/u.test(query) && /同額|同価|並ん|同じ/u.test(query),
        [[order, "167_9", "1"]]],
      [/予算/u.test(query) && /総計予算|収入と支出|歳入と歳出/u.test(query) && /両方|すべて|全て|総計|計上|載せ/u.test(query),
        [[act, "210", "1"]]],
      [/予算(?:を|の)?(?:構成|内容を列挙)|予算に含まれる事項/u.test(query),
        [[act, "215", "1"], ...Array.from({length:7}, (_, i) => [act, "215", "1", String(i+1)])]],
      [/予算/u.test(query) && /款.{0,6}項/u.test(query) && /分け|区分|分類|基準/u.test(query) && !/流用|様式/u.test(query),
        [[act, "216", "1"]]],
      [/地方債|起債/u.test(query) && /予算/u.test(query) && /限度額|利率|償還|定める事項/u.test(query),
        [[act, "230", "2"], [act, "230", "1"]]],
      [/会計年度/u.test(query) && /始期|終期|始まり|いつから|開始日|終了日/u.test(query), [[act, "208", "1"]]],
      [afterClosing && mentionsIncome && /閉鎖(?:後|してから)|締めた後/u.test(query) && !/還付|過納/u.test(query),
        [[order, "160", "1"]]],
      [afterClosing && /閉鎖日|いつ閉鎖|閉鎖.{0,4}いつ|閉鎖の期限/u.test(query) && !/決算|閉鎖後/u.test(query),
        [[act, "235_5", "1"]]],
      [/債権者|受給者|本人/u.test(query) && /支払|支出/u.test(query) && /原則|例外/u.test(query) && !/支出命令|口座/u.test(query),
        [[act, "232_5", "1"], [act, "232_5", "2"]]],
      [/還付|払い戻/u.test(query) && /歳入|納めすぎ|払いすぎ|過納|誤納/u.test(query) && !/資金前渡|還付加算金/u.test(query),
        [[order, "165_6", "1"]]],
      [/不用(?:の)?決定/u.test(query) && /売り?払|売却/u.test(query), [[order, "170_4", "1"]]],
      [/普通財産/u.test(query) && /貸し?付|貸す/u.test(query) && !/解除|補償|無償|減額/u.test(query),
        [[act, "238_5", "1"]]],
      [/職員/u.test(query) && /管財|財産管理|公有財産/u.test(query) && /買い?受|譲り?受|自己の所有物/u.test(query),
        [[act, "238_3", "1"], [act, "238_3", "2"]]],
    ].find(([matches]) => matches)?.[1] ?? [];
    const fiscalSources = (comparison ?? financeTopic).map((reference) => provision(...reference)).filter(Boolean);
    const localQuoteWarning = "見積先の数や見積書の要否は、表示した国の根拠から確認できません。対象自治体の規則や事務要領を確認してください。";
    const guaranteeForfeiture = fiscalSources[0] === provision(act, "234", "4") &&
      fiscalSources.includes(provision(order, "167_7", "2"));
    if (negotiated && priceConditions && !/分割/u.test(query) &&
        ((refusal && (failedRebid || missingBidder)) ||
          (!refusal && !failedRebid && !missingBidder && /入札後|入札から|不調後/u.test(query) &&
            /変更|変え|引き上げ/u.test(query)))) {
      return askForDetail(query, {evidence: [], points: [], gaps: []},
        "入札が成立しなかった場合と、落札後に契約を締結しなかった場合では変更できる条件が異なります。", {
          question: "随意契約に移る理由はどちらですか？",
          options: [
            ["入札者なし、または再度入札で落札者なし", "地方自治法施行令第167条の2第2項"],
            ["落札者が契約を締結しない", "地方自治法施行令第167条の2第3項"]
          ]
        });
    }
    if (ambiguousNonParticipation && !guaranteeForfeiture) {
      return askForDetail(query, {
        evidence: [], points: [],
        gaps: ["参加しなかった業者がいるのか、入札者が一人もいなかったのかを区別できませんでした。入札結果を確認し、該当する状況を入力してください。"],
        local: true,
        localChecks: ["一社の辞退と入札者全員の不在を区別し、開札調書で他の入札者の有無と落札結果を確認してください。随意契約への変更を検討する前に契約規則の手続を確認してください。"],
      }, "一部の業者の辞退だけでは、他の入札者の有無が分かりません。");
    }
    const confirmed = !comparison && !guaranteeForfeiture && (
      (present && (bidderWithdrawal || /他の入札者|他の応札者/u.test(query)) && !uncertain && provision(act, "234", "3")) ||
      (best !== provision(act, "231_3", "1") && /使用料|分担金/u.test(query) && /督促/u.test(query) && !/手数料|時効|強制徴収|差押/u.test(query) &&
        provision(act, "231_3", "1")) ||
      (/契約方法|契約の方法/u.test(query) && /種類|どんな|何が|以外|選択肢/u.test(query) &&
        !missingBidder && provision(act, "234", "1")));
    if (confirmed && (!fiscalSources.length || present)) {
      return {evidence: [{doc: confirmed}], points: [{doc: confirmed, text: confirmed.text}], gaps: [],
        confidence: {level: "direct", reason: "明記された手続や条件に対応する条文を選びました。"}};
    }
    const targeted = (comparison ? fiscalSources[0] : null) ??
      (fiscalSources[0]?.article === "167_2" ? fiscalSources[0] : null) ??
      (missingBidder ? provision(order, "167_2", "1", "8") : null) ??
      (leasePrice || purchasePrice ? provision(order, "167_2", "1", "1") : null) ??
      (settlementTiming ? provision(act, "233", "3") : null) ??
      fiscalSources[0] ??
      (carriesBudget ? provision(act, "220", "3") : null);
    const hasContextualExpansion = hasExpansion && hasPublicPurchaseContext;
    const personalQuestion = /家庭|個人的|民間同士|個人旅行|中学生|基礎知識|初心者/u.test(query) &&
      !hasPublicPurchaseContext && !targeted;
    // A subject name can match an unrelated schedule even when no action was given.
    if (!exact && !personalQuestion && !targeted) {
      const unspecified =
        (/借入金|借入れ/u.test(query) && !/一時借入|地方債|起債|年度内|資金繰り|償還|上限/u.test(query) &&
          /迷|相談|扱い|何を/u.test(query)) ||
        (/市有地|町有地|県有地|公有地/u.test(query) && !/譲|使用|貸|取得|買|売|処分|交換|分類/u.test(query)) ||
        (/明許繰越|繰越明許/u.test(query) && /担当|相談|準備/u.test(query) && !/計算書|報告|予算|設定/u.test(query)) ||
        (/年度替わり|年度末|年度またぎ/u.test(query) && /代|費|料金/u.test(query) && /処理|相談|どうす/u.test(query) &&
          !/支出命令|検査|閉鎖|所属|繰越/u.test(query));
      if (unspecified) return askForDetail(query, {evidence: [], points: [], gaps: []},
        "対象に関する手続を確認してから根拠を絞ります。");
    }
    // An identified subject alone cannot justify answering a procedural question.
    // Keep explicit routes above, and ask before falling back to incidental text hits.
    if (!targeted && !personalQuestion && !headingMatch) {
      const empty = {evidence: [], points: [], gaps: []};
      const vague = [
        [/基金/u, /設置|運用|処分|取崩|積立|目的外|管理方法/u],
        [/監査委員/u, /現金|出納|財務監査|審査|決定|合議|任期|勧告|公表|監査請求/u],
        [/決算/u, /調製|監査|審査|剰余金|認定|提出期限|公表/u],
        [/滞納/u, /使用料|分担金|税|貸付|督促|時効|給食費|差押|家賃/u],
        [/契約/u, /入札|金額|契約書|確定|随意|契約方法|検査|解除|保証|履行/u],
      ].some(([subject, specific]) => subject.test(query) && !specific.test(query) &&
        /担当|相談|引き継|引継|準備|最初|どうす|何を|処理|どう進|手順|順序|注意点|何から/u.test(query));
      if (vague) return askForDetail(query, empty,
        "対象は分かりましたが、確認する手続によって根拠が異なります。");
      if (/見積書/u.test(query) && !asksQuotes && /処理|進め|どうす|次に|次は|受け取|迷って|相談/u.test(query))
        return askForDetail(query, empty, "見積書を受け取った後の確認事項が複数あります。");
      if (/入札|応札/u.test(query) && /降り|降ろ|取り下げ|不参加/u.test(query) && !present)
        return askForDetail(query, empty, "参加を取りやめた業者以外の入札状況を確認してください。");
      if (/繰り?越|持ち越/u.test(query) && /準備|何から|どの手続|相談/u.test(query) &&
          !/明許費|計算書|事故|継続費/u.test(query))
        return askForDetail(query, empty, "繰越の理由と現在の段階を確認してください。");
      if ((/届いた|受領した|納品処理/u.test(query) && /処理|次に|迷って/u.test(query) &&
          !/年度所属|履行|検査|検収|納品日/u.test(query)) ||
          (/納入|納品/u.test(query) && /支払/u.test(query) && /順番|前後|どちらが先/u.test(query)))
        return askForDetail(query, empty, "納品後の検査、支払い、年度の扱いでは参照先が異なります。");
      if (/督促状/u.test(query) && /納期限|滞納/u.test(query) && !/使用料|貸付|分担金|債権|手数料|税/u.test(query))
        return askForDetail(query, empty, "債権の種類が分かると督促の規定を絞れます。");
      if (/年度をまた/u.test(query) && /納品/u.test(query) && /迷って|相談/u.test(query) &&
          !/所属|支出年度|検査|繰越|何年度/u.test(query))
        return askForDetail(query, empty, "年度区分と納品時の検査のどちらを確認するか教えてください。");
      const inferred = inferFinanceTopic(query, provision, act, order);
      if (inferred) return inferred;
      if (budgetChange(query) && !/補正|流用|予備費|繰り?上|繰り?越|年度経過/u.test(query))
        return askForDetail(query, empty, "予算を変更する方法によって確認先が異なります。");
      if (/繰り?越/u.test(query) && /議会/u.test(query) && !/明許費|事故|計算書|報告|議決|継続費/u.test(query))
        return askForDetail(query, empty, "予算で繰越を定める段階と繰越後の議会報告では手続が異なります。");
    }
    if (!targeted && (personalQuestion || !best || scores.get(best) < 2 ||
        (legalQuestion && !hasContextualExpansion && !headingMatch && !strongHeading && covered < 2))) {
      const empty = asksQuotes
        ? { evidence: [], points: [], gaps: [localQuoteWarning], local: true, localQuote: true }
        : { evidence: [], points: [], gaps: [] };
      if (personalQuestion || !query || /天気|予報|量子コンピュータ/u.test(query))
        return {...empty, confidence: {level: "none", reason: "収録範囲の手続を特定できません。"}};
      return askForDetail(query, empty, "原文と対応する手掛かりが足りません。");
    }
    const evidence = [];
    function add(doc, via) {
      if (doc && !evidence.some((entry) => entry.doc === doc)) evidence.push({ doc, via });
    }
    const candidates = textMatch.filter((doc) => scores.get(doc) >= Math.max(2, (scores.get(best) ?? 0) * 0.55));
    const purchaseRow = purchasePrice && documents.find((doc) => doc.law.id === order &&
      doc.table === "別表第五" && doc.category?.includes("財産の買入れ"));
    const relevantRow = purchaseRow || candidates.find((doc) => doc.table && doc.category &&
      terms.some((term) => term.length >= 3 && simplify(doc.category).includes(term)));
    const rowReference = relevantRow && findArticleReferences(relevantRow.relatedArticle ?? "")[0];
    const tableRule = rowReference && documents.filter((doc) => doc.law === relevantRow.law &&
      doc.article === rowReference.article && doc.text.includes(relevantRow.table)).sort(byRelevance)[0];
    const emptyBid = terms.includes("入札者がない")
      ? textMatch.find((doc) => doc.law.title === "地方自治法施行令" && doc.item && doc.text.includes("入札者がない"))
      : null;
    const keywordSummary = !legalQuestion && Boolean(headingMatch || strongHeading || covered >= 2);
    const primary = targeted ?? emptyBid ?? tableRule ?? headingMatch ?? best;
    const mainMatch = primary.law.title === "地方自治法" && primary.article ? primary : null;
    add(primary);
    if (primary === fiscalSources[0]) {
      for (const source of fiscalSources.slice(1)) add(source, primary);
    }

    const gaps = new Set();
    function resolveReferences(doc) {
      const previous = /前項(?:第([〇零一二三四五六七八九十百千万0-9]+)号)?/u.exec(doc.text);
      if (doc.article && previous && Number(doc.paragraph) > 1) {
        const item = previous[1] && String(numberOf(previous[1]));
        add(documents.find((candidate) => candidate.law === doc.law && candidate.article === doc.article &&
          candidate.paragraph === String(Number(doc.paragraph) - 1) && candidate.item === item), doc);
      }
      for (const ref of findArticleReferences(doc.text)) {
        const law = ref.law && ref.law !== "同法" ? ref.law : doc.law.title;
        const matches = documents.filter((candidate) => candidate.law.title === law && candidate.article === ref.article &&
          (!ref.paragraph || candidate.paragraph === ref.paragraph) && (!ref.item || candidate.item === ref.item));
        if (!matches.length) continue;
        const [match] = matches.sort(byRelevance);
        add(match, doc);
      }
      for (const [name] of doc.text.matchAll(new RegExp(`別表(?:第${numberPattern})?`, "gu"))) {
        const rows = documents.filter((candidate) => candidate.law === doc.law && candidate.table &&
          simplify(candidate.table) === name);
        const categoryMatch = purchaseRow && rows.includes(purchaseRow) ? purchaseRow
          : rows.filter((row) => terms.some((term) => simplify(row.category).includes(term))).sort(byRelevance)[0];
        if (categoryMatch) {
          const relevantRows = rows.filter((candidate) => candidate.category === categoryMatch.category);
          for (const row of relevantRows) add(row, doc);
          const municipalDefinition = rows.find((row) => /市町村（[^）]+以下この表において同じ/u.test(row.text));
          if (municipalDefinition && relevantRows.some((row) => /^市町村[\s　]/u.test(row.text))) {
            add(municipalDefinition, doc);
          }
        } else {
          gaps.add(`${doc.law.title}の${name}で該当する行を特定できませんでした。`);
        }
      }
      if (/(?:総務省令|内閣府令|総務省令等)で定め/u.test(doc.text)) {
        gaps.add("省令に委ねられた事項は、参照先の省令を確認してください。");
      }
    }

    if (primary.law.title === "地方自治法施行令" && primary.article) {
      const parent = documents.find((doc) => doc.law === primary.law && doc.article === primary.article &&
        doc.paragraph === primary.paragraph && !doc.item);
      add(parent, primary);
      if (parent) resolveReferences(parent);
    }

    const carrySources = carriesBudget && primary === provision(act, "220", "3") ? [
      [provision(act, "213", "1"), primary],
      [provision(order, "150", "3"), primary],
      [provision(order, "146", "2"), provision(order, "150", "3")],
    ] : [];
    for (const [source, via] of carrySources) add(source, via);
    if (carrySources.some(([source]) => !source)) {
      gaps.add("繰越の要件または手続の根拠を一部確認できませんでした。");
    }
    // The order prescribes this procedure without citing its enabling paragraph.
    const debtDemandRule = primary === provision(act, "240", "2") && fiscalSources.includes(primary);
    if (debtDemandRule) {
      const demand = provision(order, "171", "1");
      if (demand) resolveReferences(demand);
      else gaps.add("債権の督促に関する施行令の根拠を特定できませんでした。");
    }
    if (mainMatch && !carrySources.length && !debtDemandRule) {
      const delegate = documents.filter((candidate) => candidate.law.title === mainMatch.law.title && candidate.article === mainMatch.article &&
        (!fiscalSources.includes(primary) || candidate.paragraph === mainMatch.paragraph) &&
        !/政令に特別の定めがある/u.test(candidate.text) &&
        /政令.{0,20}(?:定め|委任)/u.test(candidate.text)).sort(byRelevance)[0];
      const cancellationQualification = mainMatch === provision(act, "231_2_7", "1") &&
        fiscalSources.some((source) => source === provision(order, "158", "1"));
      const contractGuarantee = mainMatch === provision(act, "234_2", "2") &&
        fiscalSources.includes(provision(order, "167_16", "2")) && fiscalSources.includes(provision(order, "167_7", "2"));
      const externalAuditScope = mainMatch === provision(act, "252_37", "4") &&
        ["1", "2", "3"].every((p) => fiscalSources.includes(provision(order, "140_7", p)));
      if (delegate && !cancellationQualification && !guaranteeForfeiture && !contractGuarantee && !externalAuditScope) {
        add(delegate, mainMatch);
        const order = documents.filter((doc) => doc.law.title === "地方自治法施行令" && doc.article && !doc.item &&
          findArticleReferences(doc.text).some((ref) => ref.law === "地方自治法" && ref.article === delegate.article &&
            (!ref.paragraph || ref.paragraph === delegate.paragraph))).sort(byRelevance)[0];
        if (order) {
          add(order, delegate);
          const items = documents.filter((doc) => doc.law === order.law && doc.article === order.article &&
            doc.paragraph === order.paragraph && doc.item && scores.get(doc) > 0).sort(byRelevance);
          if (items.length) add(items[0], order);
        } else {
          gaps.add("政令に委ねられた条件の参照先を特定できませんでした。");
        }
      }
    }

    // A resolved procedure already has its governing clauses and cross-references.
    if (!legalQuestion && !tableRule && primary !== fiscalSources[0]) {
      const related = keywordSummary ? candidates.filter((doc) => doc.law === primary.law && doc.article === primary.article) : candidates;
      for (const candidate of related.slice(0, 8)) add(candidate);
    }
    resolveReferences(primary);
    if (primary.item) {
      const conditions = documents.filter((doc) => doc.law === primary.law && doc.article === primary.article &&
        Number(doc.paragraph) === Number(primary.paragraph) + 1 && !doc.item &&
        [...doc.text.matchAll(new RegExp(`前項第(${numberPattern})号`, "gu"))]
          .some(([, number]) => String(numberOf(number)) === primary.item));
      for (const condition of conditions) add(condition, primary);
    }
    if (mainMatch) {
      const related = textMatch.find((doc) => {
        const caption = doc.caption?.replace(/^（|）$/gu, "");
        return doc.law === mainMatch.law && doc.article !== mainMatch.article &&
          caption?.length >= 3 && mainMatch.text.includes(caption);
      });
      add(related, mainMatch);
    }

    const hasDomainTerms = terms.some((term) => frequencies.get(term) && term.length >= 2);
    const points = (targeted || legalQuestion || tableRule || keywordSummary) && (targeted || hasDomainTerms) ? evidence.filter(({ doc }) => {
      if (primary === fiscalSources[0] && fiscalSources.includes(doc)) return true;
      if (debtDemandRule && doc === provision(act, "231_3", "1")) return true;
      if (keywordSummary && !targeted && !tableRule && (doc.law !== primary.law || doc.article !== primary.article)) return false;
      if (doc.table) {
        return Boolean(relevantRow) && (doc.category === relevantRow.category || /以下この表において同じ/u.test(doc.text));
      }
      if (doc.item && /次に掲げ/u.test(doc.text)) return false;
      if (!doc.item && /次に掲げる場合とする。$/u.test(doc.text)) return false;
      if (carrySources.some(([source]) => source === doc)) return true;
      if (missingBidder && doc.law.id === order && doc.article === "167_2" && doc.paragraph === "2") return true;
      if (timing) return doc === primary || /までに|以内に|経過した日|限り/u.test(doc.text);
      return doc === primary || scores.get(doc) > 0 || evidence.some(({ via }) => via === doc) ||
        (doc.article === primary.article && doc.law === primary.law && /前項第.{1,5}号/u.test(doc.text));
    }).slice(0, Math.max(8, fiscalSources.length)).sort((a, b) => {
      if (wantsAmount && Boolean(a.doc.table) !== Boolean(b.doc.table)) return a.doc.table ? -1 : 1;
      if (procedure) {
        const method = (entry) => /手続|方法|書面|通知|徴/u.test(entry.doc.text) ? 1 : 0;
        return method(b) - method(a);
      }
      return 0;
    }).map(({ doc }) => {
      let text = doc.text;
      if (primary.article === "238_5" && doc.article === "238_4" && doc.paragraph === "5") {
        text = "関連規定（行政財産への準用）　" + text;
      }
      if (doc.table) {
        const definition = doc.category !== relevantRow?.category && /市町村（(.+?)。以下この表において同じ。?）/u.exec(text);
        text = definition ? `表中の「市町村」は、${definition[1]}区分です。`
          : text.replace(new RegExp(`(${numberPattern})万円`, "gu"), (_, number) => `${numberOf(number)}万円`);
      }
      const ceiling = /^.+?でその(予定価格)（(.+?)）が(別表.+?範囲内)において(.+?規則で定める額)を超えないものをするとき。$/u.exec(text);
      if (ceiling) {
        const [, price, exception, table, localLimit] = ceiling;
        const exceptionText = exception.replace("貸借の契約にあつては、", "貸借の場合は、");
        text = `${price}が、${localLimit}以下であることが条件です。規則で定める額は、${table}です。${exceptionText}を使います。`;
      }
      return { doc, text };
    }) : [];
    const checksByProvision = [
      [act, "199", "11", "監査結果報告書と勧告書で、対象事項、理由、勧告の公表を確認する。"],
      [act, "211", "1", "自治体の区分と議会の議案提出日・議決日で、実際の提出・議決の時期を確認する。"],
      [act, "229", "1", "処分通知書の教示欄と該当する使用料・手数料の条例で、処分の内容と審査請求先を確認する。"],
      [act, "233", "6", "議会への決算提出記録と、自治体が住民に示した決算の公表資料を確認する。"],
      [act, "238_3", "1", "公有財産台帳と事務分担で、財産の区分と担当職員の取扱範囲を確認する。"],
      [order, "160_2", "1", "契約書、履行・検査記録、支出命令書と財務規則で、債務の確定日と確定前に支出する経費に該当するか確認する。"],
      [order, "167_10_2", "4", "入札説明書、落札者決定基準、学識経験者の意見聴取記録と適用される総務省令を確認する。"],
      [order, "168", "8", "指定または変更の告示で、金融機関名、取扱区分、適用日を確認する。"],
      [act, "209", "2", "対象自治体の特別会計設置条例で、事業と区分経理の対象を確認する。"],
      [act, "218", "2", "暫定予算書と議会の議決記録で、対象期間を確認する。"],
      [act, "218", "3", "本予算の議決日と暫定予算の執行記録で、失効時点と既執行分を確認する。"],
      [act, "222", "1", "議案と予算案・財源資料で、必要な予算措置の見込みを確認する。"],
      [act, "230", "2", "予算書の地方債の表で、当該起債の目的、限度額、方法、利率、償還方法を確認する。"],
      [act, "234", "5", "紙の契約書は双方の記名押印、電子契約は地方自治法施行規則第12条の4の2と締結記録で、作成者と電子署名の措置を確認する。"],
      [act, "235_3", "2", "予算書の一時借入金の欄と借入・償還記録で、最高額と返済財源を確認する。"],
      [act, "241", "3", "基金条例で、基金の設置目的と処分に関する規定を確認する。"],
      [act, "243_2_2", "1", "適用される総務省令と委託契約書で、帳簿の記載事項、保存の方法と期間を確認する。"],
      [act, "243_3", "1", "対象自治体の財政状況の公表を定める条例で、公表時期と方法を確認する。"],
      [order, "165_2", "1", "債権者の申出書と自治体の会計規則で、振込口座と取扱金融機関を確認する。"],
      [order, "167_8", "4", "予定価格調書と開札記録で、制限の範囲に入る入札があったか確認する。"],
      [order, "167_10", "2", "入札公告・入札説明書と自治体の最低制限価格の取扱要領で、当該入札の条件を確認する。"],
      [order, "167_10_2", "3", "入札公告と落札者決定基準で、当該入札の評価項目や配点を確認する。"],
      [order, "168", "2", "指定金融機関に関する告示と議会の議決記録で、対象自治体の指定状況を確認する。"],
      [order, "169_7", "2", "売買契約案と自治体の財産規則で、延納の対象、担保、利息、期間を確認する。"],
      [order, "170_4", "1", "物品台帳と不用決定書で、売払い用の物品か、不用の決定をした物品かを確認する。"],
    ];
    const localChecks = checksByProvision.filter(([law, article, paragraph]) =>
      points.some(({ doc }) => doc.law.id === law && doc.article === article && doc.paragraph === paragraph
        && (doc === primary || fiscalSources.includes(doc)))).map(([, , , check]) => check);
    const qualitativePriceCriterion = primary === provision(order, "167_2", "1", "7");
    if (qualitativePriceCriterion) {
      localChecks.push("時価調査・見積書を同じ取引条件で比較し、著しく有利な価格で締結できると見込む根拠を確認する。");
    }
    const local = localChecks.length > 0 || points.some(({ text }) => /規則|条例|予定価格|長が定め/u.test(text));
    const asksSpecificAmount = /いくら|何万円|何円|(?:額|金額|上限).{0,3}は(?:何|どのくらい)/u.test(query);
    const asksAboutBudgetCeiling = localChecks.length > 0 &&
      ((primary.law.id === act && ["230", "235_3"].includes(primary.article))
        || (primary.law.id === order && primary.article === "167_8"));
    if (amount && (!qualitativePriceCriterion || asksSpecificAmount) && (!asksAboutBudgetCeiling || asksSpecificAmount) &&
        !points.some(({ text }) => /万円|円|金額|額以下|額を超え/u.test(text))) {
      gaps.add("質問に対応する金額を収録法令から確認できませんでした。");
    }
    if (asksQuotes && !points.some(({ text }) => /見積/u.test(text))) {
      gaps.add(localQuoteWarning);
    }
    const result = { evidence, points, gaps: [...gaps], local: local || asksQuotes, localChecks, localQuote: gaps.has(localQuoteWarning) };
    const lexicalOnly = !targeted && !headingMatch && !emptyBid && !tableRule;
    const sparse = covered < 2 || covered * 2 < originalTerms.length;
    const corroborated = [
      [act, "231_3", /使用料|分担金/u],
      [act, "214", /債務/u], [act, "217", /予備費/u], [act, "224", /分担|便益/u],
      [act, "237", /財産|譲渡/u], [act, "234_3", /電気|長期継続/u],
      [order, "161", /前渡/u], [order, "167_2", /緊急|少額|見積/u],
    ].some(([id, article, pattern]) => primary.law.id === id && primary.article === article && pattern.test(query));
    const timingConflict = primary.article === "167_2" && /納入|納品/u.test(query) &&
      /前払|先払|支払期限/u.test(query) && !wantsAmount;
    const inconsistent = (/開札|入札/u.test(query) && /参加者ゼロ|応募者がいな/u.test(query) && !missingBidder) ||
      (/予算/u.test(query) && /別の節|別の項/u.test(query) && primary.article !== "220");
    if (timingConflict || inconsistent || (lexicalOnly && !strongHeading && !corroborated && sparse)) {
      return askForDetail(query, result, timingConflict
        ? "購入金額と支払いの時期では確認する規定が異なります。"
        : "一部の語句が一致しましたが、質問の論点を特定できません。");
    }
    return {...result, confidence: targeted || headingMatch || emptyBid || tableRule
      ? {level: "direct", reason: "質問の論点または見出しに対応する条文があります。"}
      : {level: "candidate", reason: "質問と条文に共通する語句から候補を選びました。"}};
  }
  // Resolve only within the choices offered for the previous question.
  // Only attach guidance to a target offered by the original clarification.
  // Each summary is paired with its own retrieved provision.
  const guidance = new Map([
    ["法240条第2項", ["長は政令に従い、督促・強制執行など債権の保全と取立てに必要な措置をとります。", "債権の種類、履行期限と督促履歴を確認し、適用できる手続を区別してください。"]],
    ["令146条第2項", ["繰越明許費を繰り越したときは、長が翌年度5月31日までに繰越計算書を調製し、次の会議で議会に報告します。", "繰越額と計算書の提出日程を確認してください。"]],
    ["令165条の7第1項", ["出納閉鎖後の支出は現年度の歳出とします。", "閉鎖日と未払の経緯、現年度の予算科目を確認してください。"]],
    ["令142条第1項", ["歳入の所属年度は、納期が一定か、随時の収入で通知書等を発するかなどで異なります。", "納期の末日、通知書の発行日、領収日を記録し、第1項各号と例外を照合してください。"]],
    ["令143条第1項", ["歳出の所属年度は経費区分により異なります。", "支払期日、対象期間、履行日、支出負担行為の日を各号と照合してください。"]],
    ["令163条第1項", ["前金払は各号に掲げる経費について認められます。", "経費の性質と該当号、財務規則の支払条件を確認してください。"]],
    ["令163条第1項第2号", ["補助金・負担金・交付金・委託費は前金払の対象です。", "交付条件や委託契約の支払条項と財務規則を確認してください。"]],
    ["令163条第1項第5号", ["定期刊行物の代価などは前金払の対象です。", "定期刊行物に当たるか、購読期間と請求条件を確認してください。"]],
    ["令163条第1項第8号", ["他の号に当たらない経費では、性質上前金でなければ事務に支障が生じることと、自治体の規則に定めがあることが必要です。", "支払期限と財務規則の対象経費を照合してください。"]],
    ["令167条の2第1項", ["随意契約を選べるのは各号のいずれかに該当する場合です。", "予定価格、契約の性質、緊急性等から該当号を絞り、契約規則と照合してください。"]],
    ["法233条の2第1項", ["決算剰余金は原則翌年度の歳入に編入します。条例の定めか議会の議決により全部または一部を基金に編入できます。", "剰余金の額と基金編入の根拠を確認してください。"]],
    ["法238条第3項", ["公有財産は行政財産と普通財産に区分します。", "財産台帳の区分と現在の用途を確認してください。"]],
    ["法238条の4第7項", ["行政財産の使用許可は、用途または目的を妨げない範囲に限られます。", "使用目的、期間、本来の利用への影響を確認してください。"]],
    ["法238条の5第1項", ["普通財産は貸付けが可能です。", "財産台帳の区分、貸付料の算定と契約期間を確認してください。"]],
    ["法241条第1項", ["特定の目的のための財産取得、資金積立て、定額資金の運用のため、条例で基金を設けることができます。", "基金条例の設置目的と積立て・運用の区分を確認してください。"]],
    ["法234条第1項", ["契約方法は一般競争入札、指名競争入札、随意契約、せり売りです。", "候補の方法の適用条件と契約規則の決裁区分を確認してください。"]],
    ["法234条第5項", ["契約書を作る場合は長または受任者と相手方双方の記名押印、電子記録なら双方の作成を示し改変の有無を確認できる総務省令所定の措置がなければ確定しません。", "委任範囲と双方の署名・電子記録の検証手順を確認してください。"]],
    ["法234条第3項", ["競争入札では予定価格の範囲内で最高または最低価格の申込者を選びます。購入は原則最低価格ですが、支出契約には政令による例外があります。", "有効な札と公告時の落札者決定基準を照合してください。"]],
    ["令167条の2第1項第2号", ["契約の性質や目的が競争入札に適しない場合は随意契約を検討できます。", "代替業者の有無と競争が適さない具体的な理由を記録してください。"]],
    ["令167条の2第1項第8号", ["競争入札で入札者がない場合、または再度の入札でも落札者がない場合は随意契約を検討できます。", "開札記録で入札者の有無と再度入札の結果を区別し、当初条件の変更制限を確認してください。"]],
    ["令167条の2第2項", ["入札者なし・再度入札で落札者なしを理由に随意契約に移る場合、契約保証金と履行期限を除き、当初の予定価格その他の条件は変更できません。", "当初の仕様書、予定価格調書と契約案を照合してください。"]],
    ["令167条の2第3項", ["落札者が契約を結ばず随意契約に移る場合、落札金額が上限です。履行期限以外の当初条件は変更できません。", "契約辞退の記録と落札金額、当初の仕様書を確認してください。"]],
    ["法217条第1項", ["予備費は予算外の支出や予算超過の支出に備えるものです。", "予備費残高、充用手続と議会の審議記録を確認してください。"]],
    ["法217条第2項", ["議会が否決した費途には予備費を充てられません。"]],
    ["法218条第1項", ["予算調製後の事情で追加や変更が必要なとき、長は補正予算を調製し議会に提出できます。", "変更理由と補正額、議案の提出日程を確認してください。"]],
    ["法220条第2項", ["款の間の流用はできません。項の間では執行上必要な場合に予算の定めに従って流用できます。", "流用元と先の款・項、予算の流用条項を照合してください。"]],
    ["法213条第1項", ["経費の性質や予算成立後の事情で年度内に支出を終えない見込みなら、予算で定めて翌年度に繰り越せます。", "繰越明許費の事業名と限度額を予算書で確認してください。"]],
    ["法220条第3項", ["繰越明許費のほか、年度内に支出負担行為をし、避け難い事故で年度内に支出を終えられない場合に事故繰越が可能です。", "契約日、事故の経緯と未払額を整理してください。"]],
    ["令143条第1項第4号", ["工事請負費・物件購入費・運賃・補助費の類で履行完了後に支払う場合、支払日ではなく履行日の属する年度の歳出です。", "経費区分と後払いの条件、納品書や完了報告書の履行日を照合してください。"]],
    ["法232条の3第1項", ["発注など支出の原因となる契約その他の行為が支出負担行為です。法令または予算の定めに従います。", "発注前に予算残額と決裁権者を確認してください。"]],
    ["法232条の4第1項", ["会計管理者が支出するには、長の命令が必要です。", "支出命令書を契約書、検査記録、請求額と照合してください。"]],
    ["法232条の4第2項", ["命令後も会計管理者は支出負担行為の法令・予算への適合と債務の確定を確認してから支出します。"]],
    ["法234条の2第1項", ["請負や物件購入などでは、自治体の職員が適正な履行の確保や給付完了の確認のため、必要な監督または検査を行います。部分払いの既済部分等も対象です。", "検査担当者と仕様書上の数量・品質、検査記録を確認してください。"]],
    ["令163条第1項第3号", ["前金でなければ契約しがたい請負・買入れ・借入れの経費は前金払の対象になります。", "後払いで契約しがたい理由と財務規則の手続を確認してください。"]],
    ["法225条第1項", ["許可を受けた行政財産の使用や公の施設の利用に対して使用料を徴収できます。", "施設条例の料金表、減免条件と利用区分を確認してください。"]],
    ["法227条第1項", ["自治体の事務で特定の人のために行うものには手数料を徴収できます。", "申請内容と手数料条例の対象事務・金額を照合してください。"]],
    ["法228条第1項", ["分担金・使用料・加入金・手数料に関する事項は条例で定めます。", "現行条例と別表、変更の施行日を確認してください。"]],
    ["令171条第1項", ["法231条の3第1項の歳入に係る債権を除き、履行期限を過ぎても履行がなければ長は期限を指定して督促します。", "債権区分と契約上の履行期限、督促状に記載する期限を確認してください。"]],
    ["法231条の3第1項", ["使用料や分担金などの歳入が納期限までに納付されない場合、長は期限を指定して督促します。", "納期限と入金状況、督促状の指定期限を確認してください。"]],
    ["法241条第3項", ["財産取得や資金積立てのための基金は、条例で定めた特定の目的のために限り処分できます。", "基金条例の処分条件と今回の使途を照合してください。"]],
    ["法241条第2項", ["基金は条例で定める特定の目的に応じ、確実かつ効率的に運用します。", "運用方針と資金需要、安全性、利回りを確認してください。"]],
    ["法237条第2項", ["法238条の4第1項が適用される場合を除き、適正な対価なしの譲渡や貸付けには条例の根拠または議会の議決が必要です。", "財産台帳の分類、評価額と無償譲渡の条例要件を確認してください。"]],
    ["法230条第1項", ["別に法律で定める場合に予算の定めにより地方債を起こせます。", "起債予定表と予算の地方債の表を照合してください。"]],
    ["法230条第2項", ["起債の目的、限度額、起債の方法、利率、償還の方法を予算で定めます。"]],
    ["法233条第1項", ["会計管理者は毎年度決算を調製し、出納閉鎖後3か月以内に証書類などとともに長に提出します。", "出納閉鎖日から期限を算出し、添付書類を点検してください。"]],
    ["法233条第2項", ["長は決算と関係書類を監査委員の審査に付します。", "審査資料の一覧と監査委員への提出日を確認してください。"]],
    ["法233条第3項", ["長は監査委員の審査を経た決算に監査委員の意見を付け、議会の認定に付します。", "意見書の添付と議会への提出日程を確認してください。"]],
    ["法235条の2第1項", ["監査委員は毎月例日を定め、現金の出納を検査します。", "例月検査の日程と残高照合資料を確認してください。"]],
  ]);

  function explain(target, context, label) {
    const result = search(target);
    if (!result.evidence.length || result.points.length || result.clarification) return result;
    let focus;
    if (target === "地方自治法施行令第143条") {
      if (/購入|製本|工事|納品|物件|後払|補助費|運賃/u.test(context)) focus = "4";
      else if (/賃借|光熱|電信電話|社会保険/u.test(context)) focus = "3";
    }
    if (target === "地方自治法施行令第163条") {
      if (periodical.test(context) || /購読/u.test(context)) focus = "5";
      else if (/委託|補助金|負担金/u.test(context)) focus = "2";
      else if (/研修|受講|参加費/u.test(context)) focus = "8";
      else if (/請負|買入|購入|納品|発注|契約|品物/u.test(context)) focus = "3";
    }
    const points = [];
    const localChecks = [];
    for (const {doc} of result.evidence) {
      if (focus && doc.item !== focus) continue;
      const key = (doc.law.title.endsWith("施行令") ? "令" : "法") + doc.place.slice(1);
      const [summary, check] = guidance.get(key) || [];
      if (check) localChecks.push(check);
      if (summary) points.push({doc, text: summary});
      else if (focus || result.evidence.length <= 3 || !doc.item) {
        const prefix = target.endsWith("令第163条") ? "前金払の対象区分：" : "";
        points.push({doc, text: prefix + doc.text});
      }
    }
    if (!points.length) return result;
    if (!localChecks.length) localChecks.push("該当する手続の対象・条件と、自治体の例規や決裁手続を照合してください。");
    const evidence = focus ? result.evidence.filter(({doc}) => !doc.item && doc.paragraph === "1" || doc.item === focus) : result.evidence;
    const topic = label ? "「" + label + "」" : "元の相談と補足";
    return {...result, evidence, points, local: true, localChecks,
      confidence: {...result.confidence, reason: topic + "に対応する条文です。適用条件を確認してください。"}};
  }

  const replyIntents = new Map([
    ["地方自治法第238条の4第7項", /目的外使用|行政財産の使用/u],
    ["地方自治法第238条の5第1項", /普通財産.{0,6}貸/u],
    ["地方自治法第238条第3項", /財産の(?:分類|区分)/u],
    ["地方自治法第233条の2", /剰余金/u],
    ["地方自治法第199条第1項", /財務事務/u],
    ["地方自治法第240条第2項", /債権管理/u],
    ["地方自治法施行令第165条の7", /出納閉鎖後/u],
    ["地方自治法施行令第167条の2第1項", /随意契約|随契/u],
    ["地方自治法第230条", /地方債|起債/u],
    ["地方自治法第235条の3", /一時借入/u],
    ["地方自治法第241条第1項", /基金.{0,6}設置/u],
    ["地方自治法第241条第2項", /運用|基金の管理/u],
    ["地方自治法第241条第3項", /処分|取崩|取り崩/u],
    ["地方自治法第237条第2項", /無償譲渡|無償で譲/u],
    ["地方自治法第233条第2項", /^(?!.*認定).*審査/u],
    ["地方自治法第233条第3項", /議会.{0,5}認定|監査意見/u],
    ["地方自治法第232条の4", /支出命令|会計管理者.{0,15}命令/u],
    ["地方自治法施行令第167条の2第2項", /入札者(?:が|は)?(?:いな|なし)|再(?:度の?)?入札.{0,10}(?:不落|落札者なし|決まら)/u],
    ["地方自治法施行令第167条の2第3項", /落札.{0,10}契約.{0,5}(?:拒|辞退|結ば|締結しな)/u],
    ["見積先の数と見積書の要否", /見積.{0,12}(?:何社|何者|何通|社数|要否)|何社.{0,8}見積/u],
    ["地方自治法第234条第1項", /契約(?:の)?(?:方法|方式).{0,10}(?:一覧|選|種類|一通り)|選べる契約(?:方法|方式)/u],
    ["地方自治法第234条第5項", /電子署名|電子記録|契約.{0,5}確定/u],
    ["地方自治法施行令第167条の2第1項第2号", /(?:開発元|製造元|製造会社|メーカー).{0,6}(?:だけ|しか|限定|限られる)|(?:対応|修理|整備|できる).{0,8}(?:一社|1社)(?:だけ|しか)|唯一.{0,6}(?:会社|業者)/u],
    ["地方自治法施行令第167条の2第1項第8号", /(?:一|1)社も応札が?な[いくか]|(?:入札書|応札|入札者).{0,12}(?:ゼロ|0社|(?:一|1)(?:人|社|件)も(?:いな|な[いく]))|誰も(?:応札|入札)しな|(?:再度|再入札|二回目|2回目).{0,20}(?:予定(?:価)?額に収まる札がな|落札者なし)/u],
    ["地方自治法第234条第3項", /(?:残る|他の|ほかの|別の).{0,12}(?:応札した|入札済|入札した|応札済)|(?:者|社)の入札が有効/u],
    ["地方自治法第217条", /予備費/u],
    ["地方自治法第218条第1項", /補正予算|予算を補正|補正案/u],
    ["地方自治法第220条第2項", /流用|別の(?:項|科目).{0,8}(?:回|移)/u],
    ["地方自治法第213条第1項", /^(?!.*(?:計算書|議会.{0,4}報告)).*明許費/u],
    ["地方自治法施行令第146条第2項", /繰越計算書|議会.{0,4}報告/u],
    ["地方自治法第220条第3項", /事故繰越/u],
    ["地方自治法施行令第143条", /^(?!.*(?:出納閉鎖|繰越))(?=.*年度).*(?:支出|歳出)/u],
    ["地方自治法施行令第142条", /^(?=.*年度).*(?:収入|歳入)/u],
    ["地方自治法第234条の2第1項", /(?:数量|台数|品質|仕様書|型番).{0,14}(?:検査|照合|確認)|検査.{0,8}(?:数量|品質)/u],
    ["地方自治法第232条の3", /(?:発注|注文).{0,12}負担行為|支出負担行為の決裁/u],
    ["地方自治法施行令第163条", /前金払|(?:発送|納品|届く).{0,9}前に.{0,10}(?:払|送る|送金)/u],
    ["地方自治法第225条", /^(?!.*条例).*(?:占用|時間貸し|(?:施設|作業場|会場).{0,5}(?:使|利用))/u],
    ["地方自治法第227条", /証明書.{0,12}(?:発行|交付|作成)/u],
    ["地方自治法第228条第1項", /条例/u],
    ["地方自治法施行令第171条第1項", /貸付金|(?:貸し付けた|貸した).{0,10}返済/u],
    ["地方自治法第235条の2第1項", /例月検査|現金出納検査/u],
    ["地方自治法第233条第1項", /会計管理者.{0,8}(?:市長|町長|村長|長へ).{0,12}(?:渡す|提出)/u],
    ["地方自治法第231条の3第1項", /使用料|分担金/u],
  ]);
  return function searchWithContext(rawQuery, previousQuery, choice) {
    const result = search(rawQuery);
    if (typeof previousQuery !== "string" || !previousQuery || previousQuery.length > 200) return result;
    const reply = simplify(rawQuery).replace(/[。!]+$/u, "");

    const prior = search(previousQuery).clarification;
    if (!prior) return result;
    const resolve = target => {
      const labels = prior.options.filter(([, q]) => q === target).map(([label]) => label);
      const label = labels.find(text => text === choice && rawQuery === target || simplify(text) === reply)
        ?? (labels.length === 1 ? labels[0] : "");
      return explain(target, previousQuery + " " + reply + " " + label, label);
    };
    const selected = prior.options.find(([label, target]) => simplify(label) === reply || target === rawQuery);
    if (selected) return resolve(selected[1]);
    if (/^(?:地方自治法|施行令|第[0-9]+条)/u.test(reply)) return result;

    const ambiguous = /未確認|不明|かも(?:しれ|知れ)|かどうか|分かりません|わかりません|ではな|じゃな|とは限ら|以外(?!も含)|未定|取り消|(?:使|行|扱)わな|しません|しない|なかったわけ|ありません|使いません|見送り|見送る|否定|誤り/u.test(reply);
    const matches = [...new Set(prior.options.map(([, target]) => target)
      .filter(target => replyIntents.get(target)?.test(reply)))];
    if (!ambiguous && matches.length === 1) return resolve(matches[0]);
    if (matches.length) return {...result, evidence: [], points: [], unresolved: true, clarification: null,
      searchHint: "補足の条件を一つに絞れませんでした。",
      confidence: {level: "weak", reason: "当てはまる手続を確認してください。"}, alternatives: prior.options};
    if (!ambiguous && !prior.options.length) {
      if (/購読|専門誌|雑誌|書籍/u.test(previousQuery) && /前金払|届く前に払/u.test(reply))
        return resolve("地方自治法施行令第163条");
      if (/年度|三月|3月/u.test(previousQuery) && /年度/u.test(reply) && /支出|歳出/u.test(reply) && !/閉鎖|繰越/u.test(reply))
        return resolve("地方自治法施行令第143条");
      if (/請求書/u.test(previousQuery) && /支出命令/u.test(reply) && /受け|確認/u.test(reply))
        return resolve("地方自治法第232条の4第2項");
      if (/着いた|届い/u.test(previousQuery) && /数量|数えて|履行を確認/u.test(reply))
        return resolve("地方自治法第234条の2第1項");
    }
    if (prior.question === "開札の結果はどうでしたか？") {
      if (/^(?:一人も|一社も|誰も)(?:いない|いなかった|いませんでした|いません)$/u.test(reply))
        return resolve("地方自治法施行令第167条の2第1項第8号");
      if (/^他に(?:も)?(?:いる|いた|います|いました)$/u.test(reply))
        return resolve("地方自治法第234条第3項");
    }
    if (prior.question.includes("債権の種類") && /^(?:施設の)?(?:使用料|分担金)(?:です)?$/u.test(reply))
      return resolve("地方自治法第231条の3第1項");
    if (result.clarification?.question !== prior.question &&
        !/^(?:まだ)?(?:不明|分かりません|わかりません|未確認)(?:です)?$/u.test(reply)) return result;
    return {...result, evidence: [], points: [], unresolved: true, clarification: null,
      searchHint: "補足だけでは根拠を絞れませんでした。",
      confidence: {level: "weak", reason: "分かっている事実に合う項目を選ぶか、手続名を指定して検索できます。"},
      alternatives: prior.options};
  };
}

if (typeof module !== "undefined") module.exports = { createLawSearch };
