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
      [/概算払/u.test(query) && /経費|費目|規則|対象/u.test(query) && !/年度|精算|残金/u.test(query),
        [[order, "162", "1"], ...["1", "2", "3", "4", "5", "6"].map((item) => [order, "162", "1", item]), [act, "232_5", "2"]]],
      [/前金払/u.test(query) && /経費|費目|規則|対象/u.test(query) && !/保証|公共工事|契約しがた/u.test(query),
        [[order, "163", "1"], ...["1", "2", "3", "4", "5", "6", "7", "8"].map((item) => [order, "163", "1", item]), [act, "232_5", "2"]]],
      [/資金.{0,8}前渡/u.test(query) && /他の自治体|他団体/u.test(query), [[order, "161", "3"]]],
      [/資金.{0,8}前渡/u.test(query) && /誤納|過納|払戻|払い戻|還付加算金/u.test(query),
        [[order, "161", "2"], [order, "161", "1"], [act, "232_5", "2"]]],
      [/資金.{0,8}前渡/u.test(query) && /対象|経費|費目|財務規則/u.test(query) && !/精算|残金/u.test(query),
        [[order, "161", "1"], ...Array.from({ length: 17 }, (_, index) => [order, "161", "1", String(index + 1)]), [act, "232_5", "2"]]],
      [/繰替払|繰り替えて/u.test(query) && /経費|費目|報奨金|収入金|売りさばき|規則/u.test(query),
        [[order, "164", "1"], ...["1", "2", "3", "4", "5"].map((item) => [order, "164", "1", item]), [act, "232_5", "2"]]],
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
      [/随意契約/u.test(query) && /時価|市場価格/u.test(query) && /著しく.{0,4}有利/u.test(query),
        [[order, "167_2", "1", "7"], [act, "234", "2"]]],
      [/随意契約/u.test(query) && /競争入札/u.test(query) && /不利/u.test(query),
        [[order, "167_2", "1", "6"], [act, "234", "2"]]],
      [/随意契約/u.test(query) && /緊急|災害/u.test(query) && /入札/u.test(query),
        [[order, "167_2", "1", "5"], [act, "234", "2"]]],
      [/随意契約/u.test(query) && /性質|目的/u.test(query) && /競争入札.{0,8}適(?:し|さ)な/u.test(query),
        [[order, "167_2", "1", "2"], [act, "234", "2"]]],
      [/落札者/u.test(query) && /契約.{0,6}(?:結ばな|締結しな|締結を拒|辞退)|落札.{0,5}辞退/u.test(query),
        [[order, "167_2", "1", "9"], [order, "167_2", "3"], [act, "234", "2"]]],
      [/再度.{0,5}入札|再入札/u.test(query) && /落札者.{0,4}(?:いな|なし|なく|なか)|落札.{0,5}(?:決まらな|なか)/u.test(query),
        [[order, "167_2", "1", "8"], [order, "167_2", "2"], [act, "234", "2"]]],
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
      [/予算.{0,6}執行|執行状況/u.test(query) && /請負|納入者|補助金|交付金|貸付金|委託/u.test(query) && /調査|報告/u.test(query),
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
      [/歳入歳出.{0,8}現金|歳計現金/u.test(query) && /金融機関|預け|預金|保管/u.test(query), [[order, "168_6", "1"]]],
      [/監査請求/u.test(query) && /期間|期限|何年|1年|一年|正当な理由/u.test(query), [[act, "242", "2"]]],
      [/公の施設|公共施設|自治体の施設|市民会館/u.test(query) && /使用料|利用料/u.test(query), [[act, "225", "1"]]],
      [/手数料/u.test(query) && /事務|証明|申請|交付/u.test(query), [[act, "227", "1"]]],
      [/調定|歳入.{0,24}納入/u.test(query), [[act, "231", "1"], [order, "154", "1"]]],
      [/公益|自治体|地方公共団体|団体|市の予算/u.test(query) && /補助|寄附|寄付/u.test(query), [[act, "232_2", "1"]]],
      [/支出命令/u.test(query) || (/会計管理者/u.test(query) && /長の命令|長が命じ|支出.{0,12}確認/u.test(query)), [[act, "232_4", "1"], [act, "232_4", "2"]]],
      [/支出負担行為|支出の原因/u.test(query) && /従う|契約|法令|予算/u.test(query), [[act, "232_3", "1"]]],
      [/剰余金|決算.{0,24}(?:余った|余り|基金)/u.test(query), [[act, "233_2", "1"]]],
      [/契約の履行の確保|(?:納品|納入|給付|契約).{0,30}(?:検査|監督)/u.test(query),
        [[act, "234_2", "1"], [order, "167_15", "2"], [order, "167_15", "1"], [order, "167_15", "3"], [order, "167_15", "4"]]],
      [/長期継続契約/u.test(query), [[act, "234_3", "1"], [order, "167_17", "1"]]],
      [/行政財産|行政目的に使う財産/u.test(query) && /貸|管理及び処分/u.test(query), [[act, "238_4", "1"], [act, "238_4", "2"]]],
      [/基金/u.test(query) && /設置|設け|作る|積み立て/u.test(query), [[act, "241", "1"]]],
    ].find(([matches]) => matches)?.[1] ?? [];
    const fiscalSources = (comparison ?? financeTopic).map((reference) => provision(...reference)).filter(Boolean);
    const localQuoteWarning = "見積先の数や見積書の要否は、表示した国の根拠から確認できません。対象自治体の規則や事務要領を確認してください。";
    const guaranteeForfeiture = fiscalSources[0] === provision(act, "234", "4") &&
      fiscalSources.includes(provision(order, "167_7", "2"));
    if (ambiguousNonParticipation && !guaranteeForfeiture) {
      return {
        evidence: [], points: [],
        gaps: ["参加しなかった業者がいるのか、入札者が一人もいなかったのかを区別できませんでした。入札結果を確認し、該当する状況を入力してください。"],
      };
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
    if (!targeted && (personalQuestion || !best || scores.get(best) < 2 ||
        (legalQuestion && !hasContextualExpansion && !headingMatch && !strongHeading && covered < 2))) {
      return asksQuotes
        ? { evidence: [], points: [], gaps: [localQuoteWarning], local: true, localQuote: true }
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
    }).slice(0, Math.max(8, fiscalSources.length)).sort((a, b) => {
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
    return { evidence, points, gaps: [...gaps], local: local || asksQuotes, localChecks, localQuote: gaps.has(localQuoteWarning) };
  }
  return search;
}

if (typeof module !== "undefined") module.exports = { createLawSearch };
