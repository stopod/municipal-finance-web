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
    const missingBidder = /(?:入札者|応札者)(?:は|が)?(?:一(?:人|社|者)も|全く)?(?:いない|いません|ない|ありません|なし|0(?:人|社|者)?|ゼロ)|応札(?:は|が)?(?:ゼロ|0(?:件|者|社)?|なし)|誰(?:一人として|も).{0,12}(?:応札|入札)/u.test(query);
    const individualBidder = /一社|1社|特定の会社|候補にしていた|依頼した事業者|参加予定/u.test(query);
    const bidderWithdrawal = /(?:入札|応札|随意契約|随契)/u.test(query) &&
      /参加(?:しなかっ|してい|せず)|応札(?:しなかっ|してい|しない|を取りやめ)|辞退|会社が来(?:なかっ|ません)/u.test(query);
    const ambiguousNonParticipation = bidderWithdrawal && (individualBidder || !missingBidder);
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
      return { evidence: matches.map((doc) => ({ doc })), points: [], gaps: [] };
    }
    const explicitlyPrivate = /民間同士|私人間|私企業|個人旅行|家庭で/u.test(query);
    const mentionsLocalAuthority = /自治体|地方公共団体|自治法|市町村|都道府県|公金|役所/u.test(query);
    if (explicitlyPrivate && !mentionsLocalAuthority) {
      return { evidence: [], points: [], gaps: ["この質問は、収録している地方自治体の財務会計の対象外です。"] };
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
    const afterClosing = /出納.{0,10}(?:閉鎖|締め|締切)/u.test(query);
    const mentionsIncome = /収入|歳入/u.test(query);
    const mentionsPayment = /支出|歳出|払/u.test(query);
    const collectionTypes = [
      ["分担金", [act, "224", "1"]],
      ["使用料", [act, "225", "1"]],
      ["手数料", [act, "227", "1"]],
    ].filter(([word]) => query.includes(word));
    const comparison = [
      [/監査請求/u.test(query) && afterClosing && /期限|日|何年/u.test(query), [[act, "242", "2"], [act, "235_5", "1"]]],
      [collectionTypes.length > 1, collectionTypes.map(([, reference]) => reference)],
      [/入札保証金/u.test(query) && /契約保証金/u.test(query), [[order, "167_7", "1"], [order, "167_16", "1"]]],
      [/行政財産/u.test(query) && /普通財産/u.test(query) && /貸/u.test(query), [[act, "238_4", "1"], [act, "238_5", "1"]]],
      [afterClosing && mentionsIncome && mentionsPayment || /過年度収入/u.test(query) && /過年度支出/u.test(query),
        [[order, "160", "1"], [order, "165_7", "1"]]],
      [/予備費/u.test(query) && /補正予算/u.test(query), [[act, "217", "1"], [act, "218", "1"]]],
      [afterClosing && mentionsPayment && /いつ|何月|時期|閉鎖日|締める日/u.test(query), [[act, "235_5", "1"], [order, "165_7", "1"]]],
    ].find(([matches]) => matches)?.[1];
    // Resolve recognizable fiscal concepts to their governing clauses and necessary companion provisions.
    const financeTopic = [
      [/指定金融機関|収納代理金融機関|指定代理金融機関/u.test(query) && /告示/u.test(query) &&
          /指定|変更|切り替え/u.test(query), [[order, "168", "8"]]],
      [/当初予算/u.test(query) && /提出期限|何日前/u.test(query), [[act, "211", "1"]]],
      [/徴収処分/u.test(query) && /審査請求/u.test(query) && /使用料|手数料|加入金|分担金/u.test(query),
        [[act, "229", "1"], [act, "229", "2"]]],
      [/支出命令/u.test(query) && /債務.{0,2}確定/u.test(query) && /確定前|確定する前/u.test(query),
        [[act, "232_4", "1"], [order, "160_2", "1", "1"], [order, "160_2", "1", "2"],
          ...["1", "2", "3"].map((subitem) => [order, "160_2", "1", "2", subitem])]],
      [/総合評価/u.test(query) && /意見.{0,2}聴|意見聴取/u.test(query),
        [[order, "167_10_2", "4"], [order, "167_10_2", "5"]]],
      [/監査/u.test(query) && /勧告/u.test(query) && /理由/u.test(query) && /公表/u.test(query), [[act, "199", "11"]]],
      [/委託手数料|委託した手数料/u.test(query) && /繰替|繰り替え/u.test(query),
        [[order, "164", "1"], [order, "164", "1", "4"]]],
      [/復権/u.test(query) && /一般競争入札/u.test(query), [[order, "167_4", "1"], [order, "167_4", "1", "2"]]],
      [/小切手/u.test(query) && /振出済/u.test(query) && /翌年度|剰余金/u.test(query), [[order, "165_5", "1"]]],
      [/時効/u.test(query) && /更新/u.test(query) && /納入.{0,3}通知|督促/u.test(query), [[act, "236", "4"]]],
      [/債務名義/u.test(query) && /督促/u.test(query), [[order, "171_2", "1"], [order, "171_2", "1", "2"]]],
      [/指定金融機関/u.test(query) && /都道府県/u.test(query) && /市町村/u.test(query) && /議決/u.test(query),
        [[order, "168", "1"], [order, "168", "2"]]],
      [/財務監査/u.test(query) && /毎会計年度|会計年度ごと|定期/u.test(query), [[act, "199", "1"], [act, "199", "4"]]],
      [/監査/u.test(query) && /勧告/u.test(query) && /勧告.{0,5}(?:受けたら|後)/u.test(query), [[act, "199", "15"]]],
      [/開札/u.test(query) && /立ち会わない|立会いがな/u.test(query) && !/電子|電磁/u.test(query),
        [[order, "167_8", "1"]]],
      [/総合評価/u.test(query) && /落札者決定基準/u.test(query) && /公告/u.test(query),
        [[order, "167_10_2", "3"], [order, "167_10_2", "6"]]],
      [/不用/u.test(query) && /備品|物品/u.test(query) && /売払|売り払/u.test(query), [[order, "170_4", "1"]]],
      [/基金/u.test(query) && /目的外|別の目的/u.test(query) && /処分|取り崩/u.test(query), [[act, "241", "3"]]],
      [/旅費|出張費/u.test(query) && /概算/u.test(query) && !/二年度|年度をまた/u.test(query), [[order, "162", "1", "1"]]],
      [/資金.{0,8}前渡/u.test(query) && /他の自治体|他団体/u.test(query), [[order, "161", "3"]]],
      [/隔地/u.test(query) && /[1一]年/u.test(query) && /過ぎ|経過/u.test(query), [[order, "165", "2"]]],
      [/再度入札|再入札/u.test(query) && /予定価格/u.test(query), [[order, "167_8", "4"]]],
      [/指名競争入札/u.test(query) && /通知|知らせる/u.test(query), [[order, "167_12", "2"]]],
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
      [/入札書/u.test(query) && /撤回|差し替/u.test(query), [[order, "167_8", "3"]]],
      [/落札/u.test(query) && /同額|同価/u.test(query), [[order, "167_9", "1"]]],
      [/徴収停止/u.test(query) && /債権.{0,4}免除|履行延期.{0,12}免除/u.test(query),
        [[order, "171_5", "1"], [order, "171_7", "1"]]],
      [/指定金融機関/u.test(query) && /検査/u.test(query) && /措置/u.test(query), [[order, "168_4", "2"]]],
      [/指定金融機関/u.test(query) && /会計管理者/u.test(query) && /検査|調べ/u.test(query), [[order, "168_4", "1"]]],
      [/公金|歳入|指定公金事務取扱者/u.test(query) && /払込|払い込/u.test(query) && /計算書|内訳/u.test(query), [[order, "173_2", "2"]]],
      [/繰上充用/u.test(query) || (/歳入不足|歳入が歳出に不足/u.test(query) && /翌年度|翌年/u.test(query)), [[order, "166_2", "1"]]],
      [/財産/u.test(query) && /公有財産以外|定義|財産には|債権.{0,8}基金/u.test(query), [[act, "237", "1"]]],
      [/職員/u.test(query) && /物品|備品/u.test(query) && /譲り受け|譲受け/u.test(query), [[act, "239", "2"]]],
      [/債権/u.test(query) && /督促/u.test(query), [[act, "240", "2"], [order, "171", "1"]]],
      [/債権/u.test(query) && /履行延期|履行期限.{0,8}(?:延ば|延長)|分割/u.test(query), [[order, "171_6", "1"], [order, "171_6", "2"]]],
      [/公金|指定公金事務取扱者/u.test(query) && /支出|歳出|支払/u.test(query) && /委託/u.test(query),
        [[act, "243_2_6", "1"], [order, "173_3", "1"]]],
      [/公金/u.test(query) && /私人|民間/u.test(query), [[act, "243", "1"]]],
      [/行政財産/u.test(query) && /使用許可|使用.{0,6}許可/u.test(query) && /使用料/u.test(query),
        [[act, "225", "1"], [act, "238_4", "7"]]],
      [/予備費/u.test(query) && /議会.{0,16}(?:否決|退け|認められな)/u.test(query), [[act, "217", "2"]]],
      [/出納(?:整理|を締め切|の締切)/u.test(query) && /期間|何月|いつ|締切/u.test(query), [[act, "235_5", "1"]]],
      [/歳入歳出.{0,8}現金|歳計現金/u.test(query) && /金融機関|預け|預金|保管/u.test(query), [[order, "168_6", "1"]]],
      [/監査請求/u.test(query) && /期間|期限|何年|1年|一年|正当な理由/u.test(query), [[act, "242", "2"]]],
      [/公の施設|公共施設|自治体の施設|市民会館/u.test(query) && /使用料|利用料/u.test(query), [[act, "225", "1"]]],
      [/手数料/u.test(query) && /事務|証明|申請|交付/u.test(query), [[act, "227", "1"]]],
      [/調定|歳入.{0,24}納入/u.test(query), [[act, "231", "1"], [order, "154", "1"]]],
      [/公益|自治体|地方公共団体|団体|市の予算/u.test(query) && /補助|寄附|寄付/u.test(query), [[act, "232_2", "1"]]],
      [/支出命令/u.test(query) || (/会計管理者/u.test(query) && /長の命令|長が命じ|支出.{0,12}確認/u.test(query)), [[act, "232_4", "1"], [act, "232_4", "2"]]],
      [/支出負担行為|支出の原因/u.test(query) && /従う|契約|法令|予算/u.test(query), [[act, "232_3", "1"]]],
      [/剰余金|決算.{0,24}(?:余った|余り|基金)/u.test(query), [[act, "233_2", "1"]]],
      [/契約の履行の確保|(?:納品|納入|給付|契約).{0,30}検査/u.test(query), [[act, "234_2", "1"], [order, "167_15", "2"]]],
      [/長期継続契約/u.test(query), [[act, "234_3", "1"], [order, "167_17", "1"]]],
      [/行政財産|行政目的に使う財産/u.test(query) && /貸|管理及び処分/u.test(query), [[act, "238_4", "1"], [act, "238_4", "2"]]],
      [/基金/u.test(query) && /設置|設け|作る|積み立て/u.test(query), [[act, "241", "1"]]],
    ].find(([matches]) => matches)?.[1] ?? [];
    const fiscalSources = (comparison ?? financeTopic).map((reference) => provision(...reference)).filter(Boolean);
    const localQuoteWarning = "見積先の数や見積書の要否は、表示した国の根拠から確認できません。対象自治体の規則や事務要領を確認してください。";
    if (ambiguousNonParticipation) {
      return {
        evidence: [], points: [],
        gaps: ["参加しなかった業者がいるのか、入札者が一人もいなかったのかを区別できませんでした。入札結果を確認し、該当する状況を入力してください。"],
      };
    }
    const targeted = (comparison ? fiscalSources[0] : null) ??
      (missingBidder ? provision(order, "167_2", "1", "8") : null) ??
      (leasePrice || purchasePrice ? provision(order, "167_2", "1", "1") : null) ??
      (settlementTiming ? provision(act, "233", "3") : null) ??
      fiscalSources[0] ??
      (carriesBudget ? provision(act, "220", "3") : null);
    const hasContextualExpansion = hasExpansion && hasPublicPurchaseContext;
    const personalQuestion = /家庭|個人的|民間同士|個人旅行|中学生|基礎知識|初心者/u.test(query) &&
      !hasPublicPurchaseContext && !targeted;
    if (!targeted && (personalQuestion || !best || scores.get(best) < 2 ||
        (legalQuestion && !hasContextualExpansion && !headingMatch && !strongHeading && covered < 2))) {
      return asksQuotes
        ? { evidence: [], points: [], gaps: [localQuoteWarning], local: true }
        : { evidence: [], points: [], gaps: [] };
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
        /政令.{0,20}(?:定め|委任)/u.test(candidate.text)).sort(byRelevance)[0];
      if (delegate) {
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

    if (!legalQuestion && !tableRule) {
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
    }).slice(0, 8).sort((a, b) => {
      if (wantsAmount && Boolean(a.doc.table) !== Boolean(b.doc.table)) return a.doc.table ? -1 : 1;
      if (procedure) {
        const method = (entry) => /手続|方法|書面|通知|徴/u.test(entry.doc.text) ? 1 : 0;
        return method(b) - method(a);
      }
      return 0;
    }).map(({ doc }) => {
      let text = doc.text;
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
      [act, "234", "5", "契約書または電子契約の締結記録と適用される総務省令で、作成者と措置の内容を確認する。"],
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
    const local = localChecks.length > 0 || points.some(({ text }) => /規則|条例|予定価格|長が定め/u.test(text));
    const asksSpecificAmount = /いくら|何万円|何円|(?:額|金額|上限).{0,3}は(?:何|どのくらい)/u.test(query);
    const asksAboutBudgetCeiling = localChecks.length > 0 &&
      ((primary.law.id === act && ["230", "235_3"].includes(primary.article))
        || (primary.law.id === order && primary.article === "167_8"));
    if (amount && (!asksAboutBudgetCeiling || asksSpecificAmount) && !points.some(({ text }) => /万円|円|金額|額以下|額を超え/u.test(text))) {
      gaps.add("質問に対応する金額を収録法令から確認できませんでした。");
    }
    if (asksQuotes && !points.some(({ text }) => /見積/u.test(text))) {
      gaps.add(localQuoteWarning);
    }
    return { evidence, points, gaps: [...gaps], local: local || asksQuotes, localChecks };
  }
  return search;
}

if (typeof module !== "undefined") module.exports = { createLawSearch };
