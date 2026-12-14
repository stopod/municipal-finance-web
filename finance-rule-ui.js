const carryQuestions = {
  expectedUnspent: "経費の性質または予算成立後の事情で、年度内に支出を終えない見込みがある",
  budgetAuthorization: "繰越明許費として予算に定められている",
  commitment: "年度内に支出負担行為をした",
  unavoidable: "避けがたい事故があった",
  unfinishedBecauseOfAccident: "その事故により年度内に支出を終えなかった",
};

// 018: These questions ask users to verify facts in records, not to derive a new result.
const reviewOnlyFinanceFacts = new Set([
  "cash-inspection",
  "customary-property-use-council-resolution",
  "public-property-prior-consultation",
  "administrative-property-discontinued-use-handover",
  "expenditure-commitment-compliance",
  "designated-payment-receipt-report",
  "gross-budget",
  "approved-budget-accounting-notice",
  "audit-request-by-executive",
  "bank-inspection",
  "appointed-bank-announcement",
  "settlement-public-summary",
  "cash-keeping"
]);
// These checklists must still let the reader choose the edition (including article renumbering).
const editionSensitiveFinanceChecklists = new Set(["corporation-operating-documents", "real-estate-trust-operating-documents"]);

function renderFinanceRuleForms({ points, localQuote }, query) {
  const container = document.querySelector("#finance-checks");
  const evaluator = createFinanceRuleEvaluator(financeRuleTables);
  const includes = (law, article, paragraph, item) => points.some(({ doc }) =>
    doc.law.id === law && doc.article === article && doc.paragraph === paragraph && doc.item === item);
  const showsContract = includes("322CO0000000016", "167_2", "1", "1");
  const showsCarry = includes("322AC0000000067", "213", "1") || includes("322AC0000000067", "220", "3");
  const factOptions = [["unknown", "未確認"], ["satisfied", "該当する"], ["unsatisfied", "該当しない"]];

  function setControl(form, name, label, control) {
    const row = element("div");
    control.name = name;
    control.id = `${form.id}-${name}`;
    const caption = element("label", label);
    caption.htmlFor = control.id;
    row.append(caption, control);
    form.append(row);
    return control;
  }

  function select(options) {
    const control = element("select");
    for (const [value, label] of options) {
      const option = element("option", label);
      option.value = value;
      control.append(option);
    }
    return control;
  }

  function field(form, name, label, type = "text", hint = "") {
    const input = element("input");
    input.type = type;
    if (type === "text") input.maxLength = 160;
    input.placeholder = hint;
    return setControl(form, name, label, input);
  }

  function yen(form, name, label) {
    const input = field(form, name, label, "text", "例 1000000");
    input.inputMode = "numeric";
    input.maxLength = 18;
  }

  function addSourceLinks(result, rules, checklist = false) {
    const list = element("ul");
    if (checklist) list.setAttribute("data-checklist-sources", "");
    for (const source of rules.sources) {
      const item = element("li");
      const link = element("a", source.label);
      link.href = source.url;
      item.append(link, `（参照版の施行日 ${source.effective}）`);
      list.append(item);
    }
    result.append(list);
  }

  function renderChecklist({ id, title, introduction, provenance, scope, items, followup }) {
    const guide = element("section");
    guide.id = id;
    guide.className = "card finance-checklist";
    const heading = element("h3", `確認事項：${title}`);
    heading.id = `${id}-checklist-title`;
    guide.setAttribute("aria-labelledby", heading.id);
    guide.append(heading);
    if (introduction) guide.append(element("p", introduction));
    if (scope) guide.append(element("p", `対象：${scope}`));
    const list = element("ul");
    list.setAttribute("data-checklist-items", "");
    for (const item of items) list.append(element("li", item));
    guide.append(list, element("p", `確認資料：${provenance.replace(/^例\s*/u, "")}`));
    if (followup) guide.append(element("p", followup));
    const rules = evaluator.findRulesForDate(financeRuleSources, id, lawCorpus.asOf);
    if (rules?.sources.length) {
      guide.append(element("p", `根拠（収録基準日 ${lawCorpus.asOf}）。案件の適用日は、資料と原文で別に確認してください。`));
      addSourceLinks(guide, rules, true);
    } else {
      guide.append(element("p", "収録基準日の根拠を確認できません。案件に適用される版をe-Gov法令検索で確認してください。"));
    }
    container.append(guide);
  }

  function createForm(id, title, introduction, provenanceHint, fields, check) {
    const disclosure = element("details");
    disclosure.className = "card finance-check";
    const form = element("form");
    form.id = id;
    const date = field(form, "date", "案件の適用日", "date");
    date.value = lawCorpus.asOf;
    fields(form);
    field(form, "provenance", "入力値・事実を確認した資料", "text", provenanceHint);
    const button = element("button", "確認する");
    button.type = "submit";
    form.append(button);

    const result = element("div");
    result.className = "finance-check-result";
    result.setAttribute("role", "status");
    const availableDates = financeRuleSources.map(({ from, through }) => from === through ? from : `${from}〜${through}`);
    disclosure.append(element("summary", `条件判定：${title}`), element("p", introduction),
      element("p", `確認済みの適用日 ${availableDates.join("、")}`), form, result);
    container.append(disclosure);
    form.addEventListener("input", () => result.replaceChildren());
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      result.replaceChildren();
      const data = Object.fromEntries(new FormData(form));
      const rules = evaluator.findRulesForDate(financeRuleSources, id, data.date);
      if (!rules) {
        result.append(element("p", "入力した適用日の法令版で判定できません。適用日とe-Gov法令検索の版を確認してください。"));
        return;
      }
      if (!data.provenance.trim()) {
        result.append(element("p", "入力値・事実を確認した資料名を入力してください。"));
        addSourceLinks(result, rules);
        return;
      }
      result.append(element("p", `適用日 ${data.date}　入力の出典 ${data.provenance.trim()}`));
      check(data, rules, result);
      addSourceLinks(result, rules);
    });
  }

  function createFactForm({ id, title, introduction, provenance, facts, assess, outcomes, followup }) {
    if (reviewOnlyFinanceFacts.has(id)) {
      const { inScope, ...items } = facts;
      renderChecklist({ id, title, introduction, provenance, scope: inScope, items: Object.values(items), followup });
      return;
    }
    createForm(id, title, introduction, provenance, (form) => {
      for (const [name, label] of Object.entries(facts)) {
        setControl(form, name, label, select(factOptions));
      }
    }, (data, rules, result) => {
      const check = assess(data);
      result.append(element("p", outcomes[check.status]));
      if (check.status !== "outside-scope" && check.missing.length) result.append(element("p", `未確認　${check.missing.map((name) => facts[name]).join("／")}`));
      result.append(element("p", typeof followup === "function" ? followup(rules) : followup));
    });
  }

  function createChecklistForm(id, title, provenance, scopeLabel, actions, followup) {
    if (!editionSensitiveFinanceChecklists.has(id) && actions.every(([, , applies]) => !applies)) {
      renderChecklist({ id, title, provenance, scope: scopeLabel, items: actions.map(([, label]) => label), followup });
      return;
    }
    createForm(id, title, "該当する手続と、実施した内容を記録で確認します。",
      provenance, (form) => {
        setControl(form, "inScope", scopeLabel, select(factOptions));
        for (const [name, label] of actions) setControl(form, name, label, select(factOptions));
      }, (data, rules, result) => {
        const outcomes = { satisfied: "確認済み", unsatisfied: "条件を満たしていません", unknown: "要確認", "outside-scope": "対象外" };
        const list = element("ul");
        for (const [name, label, applies] of actions) {
          const inScope = applies && !applies(rules) ? "unsatisfied" : data.inScope;
          const check = evaluator.assessScopedRequirement({ inScope, requiredFact: data[name] });
          list.append(element("li", `${label} — ${outcomes[check.status]}`));
        }
        result.append(list, element("p", followup));
      });
  }

  if (includes("322AC0000000067", "199", "9")) {
    createChecklistForm("audit-result-report", "監査結果報告の決定・提出・公表を確認",
      "例 監査実施計画、合議記録、監査結果報告書、提出記録、公表資料",
      "第199条第1項・第2項・第7項の監査、議会の請求による監査、または自治体の長の要求による監査である",
      [
        ["decision", "監査委員の合議で監査結果報告を決定した"],
        ["filing", "議会、長および関係する委員会・委員に報告を提出した"],
        ["publication", "監査結果報告を公表した"],
      ], "監査の種類と提出先を監査実施計画・提出記録で確認し、合議記録と公表資料を照合してください。");
  }

  if (includes("322AC0000000067", "199", "10")) {
    createFactForm({
      id: "audit-opinion-submission", title: "監査結果報告に添える意見の提出条件を確認",
      introduction: "報告の根拠と、意見を添える必要性・目的を確認します。",
      provenance: "例 監査結果報告書、意見案、監査委員の協議記録",
      facts: { inScope: "第75条第3項または第199条第9項による監査結果報告に添える意見である",
        requiredFact: "監査委員が結果に基づき必要と認め、組織と運営の合理化に資するために提出する" },
      assess: evaluator.assessScopedRequirement,
      outcomes: { satisfied: "入力上、報告に添えて意見を提出できる条件に該当します。", unsatisfied: "入力上、必要性または目的の条件に該当しません。",
        "outside-scope": "入力上、この規定が対象とする監査結果報告に該当しません。", unknown: "監査結果報告の根拠、必要性、提出の目的を確認してください。" },
      followup: "実際に提出した意見については、合議による決定と意見の公表も確認してください。",
    });
    createChecklistForm("audit-opinion-publication", "提出した監査意見の決定・公表を確認",
      "例 合議記録、提出した意見書、監査結果報告書、公表資料",
      "第199条第10項に基づき監査結果報告に意見を添えて提出した",
      [["decision", "監査委員の合議で意見を決定した"], ["publication", "意見の内容を公表した"]],
      "合議記録、提出した意見書と公表資料を照合してください。");
  }
  if (includes("322AC0000000067", "199", "13")) {
    createChecklistForm("audit-result-no-consensus", "監査結果報告の合議不成立時の手続を確認",
      "例 合議記録、監査結果報告書、各監査委員の意見書、提出記録、公表資料",
      "第199条第9項の報告の決定で、各監査委員の意見が一致せず合議で決定できない事項がある",
      [
        ["filing", "決定できなかった旨と各委員の意見を、議会・長・関係委員会等に提出した"],
        ["publication", "決定できなかった旨と各委員の意見を公表した"],
      ], "決定できなかった事項を合議記録で特定し、当該事項についての各委員の意見と提出先・公表資料を照合してください。");
  }

  if (includes("322CO0000000016", "140_5", "1") && includes("322AC0000000067", "199", "2")) {
    createFactForm({
      id: "administrative-audit-scope", title: "行政監査の対象と除外事由を確認",
      introduction: "対象事務と、自治事務・法定受託事務ごとの除外事由を照合します。",
      provenance: "例 監査実施計画、事務分掌、根拠法令、監査対象とする情報の確認記録",
      facts: {
        trigger: "自治体の事務の執行について、監査委員が第199条第2項による監査を必要と認めた",
        exception: "施行令第140条の5が準用する第121条の4第1項または第2項により、対象の事務または部分が除外される",
      },
      assess: evaluator.assessDutyUnlessExcepted,
      outcomes: {
        satisfied: "入力上、第199条第2項による監査を行える条件に該当します。",
        "exception-applies": "入力上、対象の事務または部分に政令の除外が適用されます。",
        "outside-scope": "入力上、第199条第2項による監査の前提に該当しません。",
        unknown: "対象事務の種類と監査の必要性、除外の有無を確認してください。",
      },
      followup: "自治事務では労働委員会・収用委員会の権限と組織・庶務の扱いを確認してください。法定受託事務では国の安全・個人の秘密に該当する部分と、収用委員会の権限に属する事務を確認してください。",
    });
  }
  if (includes("322AC0000000067", "199", "3")) {
    createChecklistForm("audit-administration-principles", "財務監査・行政監査で特に留意する事項を確認",
      "例 監査実施計画、費用・成果資料、組織と事務処理の資料、監査調書",
      "地方自治法第199条第1項または第2項による監査を行う",
      [
        ["benefits", "住民福祉の増進と、最少の経費で最大の効果を挙げる趣旨に照らして確認した"],
        ["organisation", "組織・運営の合理化と、他団体の協力による規模の適正化の趣旨に照らして確認した"],
      ], "監査対象の事務・事業に即して、確認した資料と監査調書を照合してください。");
  }
  if (includes("322CO0000000016", "140_6", "1")) {
    createChecklistForm("administrative-audit-timeliness", "行政監査での適時の法令適合性の確認",
      "例 根拠法令、対象事務の執行記録、監査計画と監査調書",
      "地方自治法第199条第2項による行政監査を行う",
      [["timelyAudit", "事務の執行が法令に従って適正かを適時に監査した"]],
      "適用法令、監査の時期、執行記録と監査調書を照合してください。");
  }

  if (showsContract) {
    createForm("contract-amount", "少額随意契約の金額要件を確認", "確認済みの基準額を使用します。貸借の場合は、予定賃貸借料の年額または総額のうち、根拠条項が定める額を入力してください。",
      "例 契約規則第○条、予定価格調書", (form) => {
        const categories = Object.keys(financeRuleSources.at(-1).rules["contract-amount"].ceilings);
        setControl(form, "category", "別表第五の契約区分", select([["", "選択してください"], ...categories.map((category) => [category, category])]));
        setControl(form, "authority", "自治体の区分", select([["", "選択してください"],
          ["prefecture-or-designated", "都道府県・指定都市"], ["municipality", "市町村（指定都市を除く）"]]));
        yen(form, "estimate", "予定価格（円）");
        yen(form, "limit", "自治体の規則等で確認した基準額（円）");
      }, (data, rules, result) => {
        const assessment = evaluator.assessContract(data, rules);
        if (assessment.error === "classification") {
          result.append(element("p", "契約区分と自治体の区分を選択してください。"));
          return;
        }
        result.append(element("p", `国の上限 ${BigInt(assessment.ceiling).toLocaleString("ja-JP")}円`));
        if (assessment.error === "ceiling-conflict") {
          result.append(element("p", "入力した基準額が国の上限を超えています。自治体の規則と適用時点を確認してください。"));
        } else if (assessment.status === "unknown") {
          const amounts = { estimate: "予定価格", limit: "自治体の基準額" };
          result.append(element("p", `${assessment.missing.map((key) => amounts[key]).join("・")}を整数円で入力してください。`));
        } else {
          result.append(element("p", assessment.status === "satisfied" ? "金額要件を満たします。" : "金額要件を満たしません。"));
          result.append(element("p", `予定価格 ${BigInt(data.estimate.trim().normalize("NFKC")).toLocaleString("ja-JP")}円　基準額 ${BigInt(data.limit.trim().normalize("NFKC")).toLocaleString("ja-JP")}円`));
          result.append(element("p", "見積徴取などの手続は、自治体の契約規則・事務要領と案件資料を確認してください。"));
        }
      });
  }
  if (showsCarry) {
    createForm("budget-carryover", "予算を繰り越すための要件を確認", "繰越明許費と事故繰越しについて、案件の事実から候補と不足事項を確認できます。",
      "例 補正予算書、支出負担行為の記録、事故・遅延の記録", (form) => {
        for (const [name, label] of Object.entries(carryQuestions)) {
          setControl(form, name, label, select(factOptions));
        }
      }, (data, _rules, result) => {
        const assessment = evaluator.assessCarryover(data);
        const statuses = { satisfied: "入力上、要件に該当", unsatisfied: "該当しない要件あり", unknown: "要件の確認が必要" };
        for (const [key, label] of [["carryAuthorization", "繰越明許費"], ["accidentCarry", "事故繰越し"]]) {
          const check = assessment[key];
          result.append(element("p", `${label}　${statuses[check.status]}`));
          if (check.missing.length) result.append(element("p", `未確認　${check.missing.map((name) => carryQuestions[name]).join("／")}`));
        }
        result.append(element("p", "繰越の手続、繰越計算書、議会報告は自治体の財務規則と案件資料を確認してください。"));
      });
  }
  if (includes("322AC0000000067", "235_5", "1")) {
    createForm("account-closing", "出納閉鎖日との前後を確認", "確認済みの所属年度を入力すると、その年度の出納閉鎖日と照合できます。",
      "例 歳入簿・歳出簿、収納・支払記録", (form) => {
        const fiscalYear = field(form, "fiscalYear", "所属年度の開始年（西暦4桁）", "text", "例 2025");
        fiscalYear.inputMode = "numeric";
        fiscalYear.maxLength = 4;
        field(form, "activityDate", "収納・支払の日付", "date");
      }, (data, _rules, result) => {
        const check = evaluator.assessAccountClosing(data);
        if (check.deadline) result.append(element("p", `出納閉鎖日 ${check.deadline}`));
        const statuses = {
          satisfied: "入力した日付は出納閉鎖日以前です。",
          unsatisfied: "入力した日付は出納閉鎖後です。",
          unknown: "所属年度の開始年と収納・支払日を確認してください。",
        };
        result.append(element("p", statuses[check.status]), element("p", "年度所属と閉鎖後の経理は、財務規則と収納・支払記録も確認してください。"));
      });
  }
  if (includes("322CO0000000016", "170_4", "1")) {
    createFactForm({
      id: "goods-sale", title: "物品の売払いと不用決定を確認",
      introduction: "物品の売払いに先立って不用決定が必要か、資料で確認した事実を入力します。",
      provenance: "例 物品台帳、不用決定書",
      facts: { intendedForSale: "売払いを目的とする物品である", declaredSurplus: "不用の決定をした" },
      assess: evaluator.assessGoodsSale,
      outcomes: { satisfied: "入力上、第170条の4の条件を満たします。", unsatisfied: "売払い前に不用の決定が必要です。", unknown: "売払いの目的または不用の決定を確認してください。" },
      followup: "売払いの方法や必要な決裁は自治体の物品管理規則と案件資料を確認してください。",
    });
  }
  if (includes("322AC0000000067", "235_2", "1")) {
    createFactForm({
      id: "cash-inspection", title: "現金出納の例月検査を確認",
      introduction: "確認する月について、検査日と監査委員による検査の記録を確認します。",
      provenance: "例 12月の例月現金出納検査の記録",
      facts: { regularDaySet: "対象月に例日を定めた", inspectorsChecked: "対象月の現金出納を監査委員が検査した" },
      assess: evaluator.assessCashInspection,
      outcomes: { satisfied: "入力上、この月の例月検査の条件を満たします。", unsatisfied: "例日または監査委員による検査の条件を満たしていません。", unknown: "例日と監査委員による検査の記録を確認してください。" },
      followup: "検査の対象月、担当者と出納資料は監査日程と検査記録を確認してください。",
    });
  }
  if (includes("322AC0000000067", "236", "4")) {
    createFactForm({
      id: "limitation-renewal", title: "納入通知・督促の時効更新要件を確認",
      introduction: "今回の通知や督促が、第236条第4項の対象かを確認します。",
      provenance: "例 納入通知書・督促状、発出記録、根拠法令",
      facts: { noticeOrDemand: "納入の通知または督促に当たる", madeByMunicipalityUnderLaw: "自治体が法令の規定に基づいて行った" },
      assess: evaluator.assessLimitationRenewal,
      outcomes: { satisfied: "入力上、第236条第4項の時効更新の要件に該当します。", unsatisfied: "第236条第4項の要件に該当しない項目があります。", unknown: "通知・督促の種類、発出主体、法令上の根拠を確認してください。" },
      followup: "時効の起算日・完成や他の法令による更新事由は、債権の種類、適用法令、債権管理台帳を確認してください。",
    });
  }
  if (includes("322AC0000000067", "238_3", "1")) {
    createFactForm({
      id: "staff-property-restriction", title: "担当職員による公有財産の譲受け・交換を確認",
      introduction: "職員による譲受けまたは私物との交換が、第238条の3の禁止に当たるかを確認します。",
      provenance: "例 公有財産台帳、事務分担、譲渡・交換の契約案",
      facts: { handlesProperty: "職員が当該公有財産を取り扱う事務に従事している", takesOrExchanges: "その職員が財産を譲り受ける、または自己の所有物と交換する" },
      assess: evaluator.assessStaffPropertyRestriction,
      outcomes: { satisfied: "入力上、第238条の3第1項の禁止に該当します。違反行為は第2項で無効とされます。", unsatisfied: "入力上、第238条の3第1項の禁止要件の一部に該当しません。", unknown: "財産の取扱者と譲受け・交換の内容を確認してください。" },
      followup: "別の処分制限や契約手続は公有財産台帳、財務規則、契約案を確認してください。",
    });
  }
  if (includes("322AC0000000067", "199", "11")) {
    createFactForm({
      id: "audit-recommendation-disclosure", title: "監査委員の勧告の理由と公表を確認",
      introduction: "第199条第11項に基づく勧告について、理由と公表の記録を確認します。",
      provenance: "例 監査結果報告書、勧告書、公表資料",
      facts: { statesReasons: "勧告に理由を付した", published: "監査委員が勧告の内容を公表した" },
      assess: evaluator.assessAuditRecommendationDisclosure,
      outcomes: { satisfied: "入力上、勧告の理由と内容の公表を確認できました。", unsatisfied: "理由または公表の要件を満たしていない項目があります。", unknown: "勧告書の理由と内容の公表記録を確認してください。" },
      followup: "勧告できる事項に該当するかは、監査結果報告書と勧告書の対象事項を確認してください。",
    });
  }
  if (includes("322AC0000000067", "199", "11") && includes("322AC0000000067", "199", "12")) {
    createFactForm({
      id: "audit-recommendation-eligibility", title: "監査委員が勧告できる事項を確認",
      introduction: "報告の種類と、対象となる機関に特に措置を求める必要性を確認します。",
      provenance: "例 監査結果報告書、措置の必要性の検討記録、勧告案",
      facts: { inScope: "第75条第3項または第199条第9項による監査結果報告に含まれる事項である",
        requiredFact: "監査委員が、議会・長・法定の委員会または委員において特に措置を講ずる必要があると認めた" },
      assess: evaluator.assessScopedRequirement,
      outcomes: { satisfied: "入力上、対象の機関に必要な措置を勧告できる条件に該当します。",
        unsatisfied: "入力上、特に措置を講ずる必要性の条件に該当しません。",
        "outside-scope": "入力上、対象となる監査結果報告の事項に該当しません。",
        unknown: "監査結果報告の根拠と、措置を求める相手・必要性を確認してください。" },
      followup: "勧告の決定は監査委員の合議によります。勧告する場合は理由と内容の公表も確認してください。",
    });
    createChecklistForm("audit-recommendation-decision", "勧告の合議による決定を確認",
      "例 監査結果報告書、合議記録、勧告書",
      "第199条第11項に基づく勧告を決定した",
      [["decision", "監査委員の合議で勧告を決定した"]],
      "決定の対象と合議の記録を勧告書と照合してください。");
  }
  const scopedForms = [
    {
      reference: ["322AC0000000067", "199", "5"],
      id: "discretionary-financial-audit", title: "定期監査に加えて財務監査を行える条件を確認",
      introduction: "第199条第1項の監査を定期監査に加えて行う場合を確認します。",
      provenance: "例 監査実施計画、監査対象事務の資料、必要性の検討記録",
      facts: { inScope: "第199条第1項の財務に関する事務の執行または経営に係る事業の管理について、定期監査に加えて監査する",
        requiredFact: "監査委員が監査の必要があると認めた" },
      outcomes: { satisfied: "入力上、監査委員は必要に応じていつでも監査を行うことができます。",
        unsatisfied: "入力上、監査委員が監査の必要を認める条件に該当しません。" },
      followup: "対象事務と監査委員が必要性を認めた経緯を、監査実施計画と検討記録で確認してください。",
    },
    {
      reference: ["322CO0000000016", "165_2", "1"],
      id: "bank-transfer-expenditure", title: "債権者の申出による口座振替を確認",
      introduction: "指定金融機関がある自治体で、債権者への支出を口座振替で行う前提を確認します。",
      provenance: "例 債権者の申出、取扱金融機関の資料、金融機関への通知記録",
      facts: { inScope: "指定金融機関がある自治体の支出について、所定の金融機関に口座を設けている債権者から申出があった", requiredFact: "会計管理者が指定金融機関または指定代理金融機関に口座振替を通知する" },
      outcomes: { satisfied: "入力上、第165条の2の口座振替の条件を満たしています。", unsatisfied: "入力上、金融機関への通知の条件を満たしていません。" },
      followup: "債権者の申出と口座、長が定める取扱金融機関、通知の記録を照合してください。",
    },
    {
      reference: ["322AC0000000067", "238_5", "6"],
      id: "ordinary-property-designated-use-termination", title: "指定用途に供しない普通財産の契約解除を確認",
      introduction: "対象となる手続と、案件資料で確認した条件を照合します。",
      provenance: "例 契約、用途・期日・期間の指定記録、利用状況",
      facts: { inScope: "長が用途、用途に供すべき期日および期間を指定した普通財産の貸付け・売払い・譲与・土地の信託に該当する", requiredFact: "指定期日を過ぎても指定用途に供していない、または供した後に指定期間内にその用途を廃止した" },
      outcomes: { satisfied: "入力上、解除の条件に該当します。", unsatisfied: "入力上、この条項の対象となる条件を満たしていません。" },
      followup: "案件の適用日と、入力の根拠となる記録を確認してください。",
    },
    {
      reference: ["322AC0000000067", "238_6", "1"],
      id: "customary-property-use-council-resolution", title: "旧慣による公有財産の使用と議会の議決を確認",
      introduction: "対象となる手続と、案件資料で確認した条件を照合します。",
      provenance: "例 旧慣と利用者の資料、議決記録、使用許可書",
      facts: { inScope: "旧慣に基づく使用について、旧慣を変更・廃止するか、新たな使用を市町村長が許可しようとする", requiredFact: "市町村議会の議決を経た" },
      outcomes: { satisfied: "入力上、議会の議決の条件を満たしています。", unsatisfied: "入力上、この条項の対象となる条件を満たしていません。" },
      followup: "案件の適用日と、入力の根拠となる記録を確認してください。",
    },
    {
      reference: ["322AC0000000067", "238_2", "2"],
      id: "public-property-prior-consultation", title: "公有財産に関する長への事前協議を確認",
      introduction: "委員会等による財産取得、用途変更、土地貸付け・私権設定、使用許可について事前協議の対象を確認します。",
      provenance: "例 事務分掌、長の指定の根拠、財産の決裁案、協議記録",
      facts: { inScope: "権限のある委員会等が予定する行為は、長の指定の扱いを含め、第238条の2第2項の事前協議の対象に当たる", requiredFact: "当該行為をする前に自治体の長に協議した" },
      outcomes: { satisfied: "入力上、長への事前協議を確認できています。", unsatisfied: "入力上、当該行為の前に長への協議が必要です。" },
      followup: "予定する行為と委員会等の権限、長の指定の範囲を協議記録や財産規則で確認してください。",
    },
    {
      reference: ["322AC0000000067", "238_2", "3"],
      id: "administrative-property-discontinued-use-handover", title: "用途を廃止した行政財産の長への引継ぎを確認",
      introduction: "委員会等が管理する行政財産の用途を廃止した場合の引継ぎを確認します。",
      provenance: "例 財産台帳、用途廃止決裁、引継書・受領記録",
      facts: { inScope: "権限のある委員会等が、その管理に属する行政財産の用途を廃止した", requiredFact: "用途廃止後、直ちに当該財産を自治体の長に引き継いだ" },
      outcomes: { satisfied: "入力上、第238条の2第3項の引継ぎを確認できています。", unsatisfied: "入力上、用途廃止後に当該財産を直ちに長に引き継ぐ条件を満たしていません。" },
      followup: "用途廃止日と引継ぎの実施を決裁・受領記録で確認してください。",
    },
    {
      reference: ["322AC0000000067", "238_4", "3"],
      id: "administrative-land-transfer-of-facility", title: "特定施設の譲受人への土地の貸付けを確認",
      introduction: "区分所有建物の特定施設を譲渡する場合の貸付けと、再譲渡への準用を確認します。",
      provenance: "例 既存の貸付契約・決裁、区分所有の登記、施設譲渡案、譲受予定者の審査記録",
      facts: { inScope: "同条第2項第2号または第3項・第4項で貸し付けられた行政財産の土地上の特定施設を、自治体以外の者に譲渡する予定である", requiredFact: "その譲受予定者を、当該行政財産の適正な管理を行う上で適当と自治体が認めた" },
      outcomes: { satisfied: "入力上、特定施設の譲受予定者への土地貸付けの条件に該当します。", unsatisfied: "入力上、譲受予定者に関する管理上の条件に該当しません。" },
      followup: "既存貸付けの根拠、特定施設の譲渡記録、第5項が準用する貸付け後の規定を確認してください。",
    },
    {
      reference: ["322AC0000000067", "238_4", "2", "4"],
      id: "administrative-building-surplus-space-lease", title: "行政財産の庁舎等の余裕部分を貸し付ける条件を確認",
      introduction: "地方自治法第238条の4第2項第4号の貸付けについて、対象部分と相手方を確認します。",
      provenance: "例 公有財産台帳、配置図、庁舎等の利用計画、相手方の審査記録",
      facts: { inScope: "行政財産の庁舎等の床または敷地の貸付けで、同項第1号から第3号までに該当しない", requiredFact: "貸付けが用途・目的を妨げず、対象部分は事務・事業に現に使わず使うことが確実でもなく、相手方は管理上適当と自治体が認めた外部の者である" },
      outcomes: { satisfied: "入力上、庁舎等の余裕部分を貸し付ける第4号の条件に該当します。", unsatisfied: "入力上、用途・目的、庁舎等の余裕部分または相手方に関する条件に該当しません。" },
      followup: "貸付けの範囲は現況と利用計画で、相手方の適切性は審査・貸付決裁で確認してください。",
    },
    {
      reference: ["322CO0000000016", "170_3", "1"],
      id: "goods-issue-chief-notice", title: "物品等の出納に必要な長の通知を確認",
      introduction: "施行令第170条の3が準用する、出納前の通知要件を確認します。",
      provenance: "例 物品・基金台帳、長の通知、出納記録",
      facts: { inScope: "会計管理者が物品または基金に属する動産を出納する", requiredFact: "出納に当たり自治体の長の通知がある" },
      outcomes: { satisfied: "入力上、物品等の出納に必要な長の通知を確認できています。", unsatisfied: "入力上、長の通知がないため、会計管理者は当該出納を行えません。" },
      followup: "対象物品と通知の記録を照合してください。",
    },
    {
      reference: ["322CO0000000016", "161", "2"],
      id: "cash-advance-for-revenue-refund", title: "誤納・過納の払戻しに必要な資金の前渡を確認",
      introduction: "歳入の誤納・過納の払戻しに必要な場合の前渡を確認します。",
      provenance: "例 誤納・過納の記録、払戻決裁、還付加算金の算定資料",
      facts: { inScope: "歳入の誤納または過納となった金額を払い戻す", requiredFact: "払戻しのため、会計管理者等が第161条第1項の例により資金を前渡する必要がある" },
      outcomes: { satisfied: "入力上、第161条第2項の資金前渡の条件に該当します。", unsatisfied: "入力上、第161条第2項の資金前渡の条件に該当しません。" },
      followup: "払戻金に係る還付加算金を含む前渡額と手続を、算定資料・払戻決裁で確認してください。",
    },
    {
      reference: ["322CO0000000016", "165_3", "3"],
      id: "staff-payroll-check-restriction", title: "職員給与の小切手振出しの制限を確認",
      introduction: "第232条の6第1項本文による小切手を職員給与の支出に用いる場合を確認します。",
      provenance: "例 給与・退職手当の明細、支出命令、支払方法の記録",
      facts: { inScope: "第232条の6第1項本文による小切手を用いようとしている", requiredFact: "支出は職員に支給する給与で、退職手当ではない" },
      outcomes: { satisfied: "入力上、第165条の3第3項により小切手を振り出せません。", unsatisfied: "入力上、第165条の3第3項の給与に係る禁止の条件に該当しません。" },
      followup: "支出の内訳と、関係する支払方法の規定を確認してください。",
    },
    {
      reference: ["322AC0000000067", "232_6", "2"],
      id: "designated-bank-check-presentation", title: "小切手の提示に対する金融機関の支払を確認",
      introduction: "振出日から10日以上かつ1年未満の場合に、第232条の6第2項の支払義務を確認します。",
      provenance: "例 小切手、振出記録、提示・支払記録",
      facts: { inScope: "第232条の6第1項の金融機関に、会計管理者が振り出した小切手が提示された", requiredFact: "提示時に振出日付から10日以上が経過し、1年を経過していない" },
      outcomes: { satisfied: "入力上、第232条の6第2項により金融機関は支払わなければなりません。", unsatisfied: "入力上、第232条の6第2項に明記された提示期間には該当しません。" },
      followup: "振出日と提示日を記録で照合してください。1年経過後の未払資金の整理は施行令第165条の5を確認します。",
    },
    {
      reference: ["322CO0000000016", "165_3", "5"],
      id: "designated-bank-payment-instruments", title: "指定金融機関がある自治体での現金払いの例外を確認",
      introduction: "指定金融機関がある自治体では、小切手の振出しまたは公金振替書の交付により支出するのが本文の方法です。",
      provenance: "例 金融機関の指定資料、債権者からの申出、支出命令と支払記録",
      facts: { inScope: "金融機関を指定している自治体で、第232条の6第1項により小切手を振り出すべき支出である", requiredFact: "債権者から現金払いの申出がある" },
      outcomes: { satisfied: "入力上、会計管理者が自ら現金で小口の支払をするか、当該金融機関に現金で支払わせる条件に該当します。", unsatisfied: "入力上、第232条の6第1項ただし書の債権者からの申出の条件に該当しません。" },
      followup: "実施する場合は、債権者の申出、小口払の範囲や手続、金融機関への指示を関係資料で確認してください。",
    },
    {
      reference: ["322AC0000000067", "232_3", "1"],
      id: "expenditure-commitment-compliance", title: "支出負担行為が法令と予算に従っているか確認",
      introduction: "支出の原因となる契約その他の行為について確認します。",
      provenance: "例 契約案、支出負担行為の決裁、歳出予算書、関係法令",
      facts: { inScope: "自治体の支出の原因となる契約その他の行為に該当する", requiredFact: "当該行為は適用される法令・予算の定めに従っている" },
      outcomes: { satisfied: "入力上、支出負担行為は第232条の3の条件を満たしています。", unsatisfied: "入力上、支出負担行為は第232条の3の条件を満たしていません。" },
      followup: "契約等の内容、法令上の支出根拠、予算の科目や額を確認してください。",
    },
    {
      reference: ["322CO0000000016", "167_2", "1", "2"],
      id: "discretionary-contract-unsuitable-competition", title: "契約の性質・目的が競争入札に適しない場合を確認",
      introduction: "施行令第167条の2第1項第2号の条件を確認します。",
      provenance: "例 契約の目的、必要な仕様、代替方法の調査記録",
      facts: { inScope: "第167条の2第1項第2号の適用を確認する契約である", requiredFact: "契約の性質または目的が競争入札に適しないことを資料で確認した" },
      outcomes: { satisfied: "入力上、第2号の随意契約の条件に該当します。", unsatisfied: "入力上、この条項の条件を満たしていません。" },
      followup: "契約目的、仕様、代替手段の有無を随意契約理由書と照合してください。",
    },
    {
      reference: ["322CO0000000016", "167_2", "1", "5"],
      id: "discretionary-contract-urgency", title: "緊急時の随意契約を確認",
      introduction: "施行令第167条の2第1項第5号の条件を確認します。",
      provenance: "例 緊急の事情が分かる記録、対応期限、調達日程",
      facts: { inScope: "緊急の必要がある", requiredFact: "その緊急の必要により競争入札に付することができない" },
      outcomes: { satisfied: "入力上、第5号の随意契約の条件に該当します。", unsatisfied: "入力上、この条項の条件を満たしていません。" },
      followup: "緊急の事情、対応期限、入札に必要な日程を確認してください。",
    },
    {
      reference: ["322CO0000000016", "167_2", "1", "6"],
      id: "discretionary-contract-disadvantage", title: "競争入札が不利と認められる場合を確認",
      introduction: "施行令第167条の2第1項第6号の条件を確認します。",
      provenance: "例 調達方法の比較資料、工程・費用資料、随意契約理由書",
      facts: { inScope: "第167条の2第1項第6号の適用を確認する契約である", requiredFact: "競争入札に付することが不利と自治体が認めた" },
      outcomes: { satisfied: "入力上、第6号の随意契約の条件に該当します。", unsatisfied: "入力上、この条項の条件を満たしていません。" },
      followup: "競争入札で具体的に生じる不利益と、判断の根拠を確認してください。",
    },
    {
      reference: ["322CO0000000016", "167_2", "1", "7"],
      id: "discretionary-contract-favorable-price", title: "時価より著しく有利な契約価格を確認",
      introduction: "施行令第167条の2第1項第7号の条件を確認します。",
      provenance: "例 時価調査、見積書、取引条件の比較資料",
      facts: { inScope: "同じ取引条件に引き直して比較できる時価を確認した", requiredFact: "時価に比べて著しく有利な価格で契約できる見込みがある" },
      outcomes: { satisfied: "入力上、第7号の随意契約の条件に該当します。", unsatisfied: "入力上、この条項の条件を満たしていません。" },
      followup: "時価と見積りの比較条件、判断の根拠、契約成立の見込みを確認してください。",
    },
    {
      reference: ["322CO0000000016", "167_2", "4"],
      id: "discretionary-contract-bid-procedure-split", title: "入札後に数人へ分けて随意契約する条件を確認",
      introduction: "施行令第167条の2第4項の条件を確認します。",
      provenance: "例 入札結果、予定価格調書または落札記録、分割計算資料、契約案",
      facts: { inScope: "第167条の2第2項または第3項に基づいて随意契約する", requiredFact: "予定価格または落札金額を分割して計算でき、分割案が当該価格・金額の制限内である" },
      outcomes: { satisfied: "入力上、第4項の分割契約の条件に該当します。", unsatisfied: "入力上、この条項の条件を満たしていません。" },
      followup: "分割できる根拠と各契約の金額・条件を確認してください。",
    },
    {
      reference: ["322AC0000000067", "231_2_5", "2"],
      id: "designated-payment-receipt-report", title: "納付の委託を受けたときの報告を確認",
      introduction: "指定納付受託者から自治体の長への報告を確認します。",
      provenance: "例 受託記録、報告書、送信記録、関係総務省令",
      facts: { inScope: "指定納付受託者が地方自治法第231条の2の2に基づく委託を受けた", requiredFact: "委託を受けた旨と受けた年月日を遅滞なく自治体の長に報告した" },
      outcomes: { satisfied: "入力上、法律に明記された報告内容と時期の条件を確認できています。", unsatisfied: "入力上、法律に明記された報告内容または時期の条件を満たしていません。" },
      followup: "報告事項の詳細と方法は、適用時点の地方自治法施行規則を確認してください。",
    },
    {
      reference: ["322CO0000000016", "157", "3"],
      id: "revenue-security-collection-reentrustment", title: "証券の取立てを金融機関に再委託できるか確認",
      introduction: "証券の取立て・納付を受託した会計管理者が取立てを再委託する場合を確認します。",
      provenance: "例 受託記録、再委託決裁、金融機関の選定資料",
      facts: { inScope: "第231条の2第5項に基づく取立て・納付の委託を受けた", requiredFact: "会計管理者が再委託を必要と認め、再委託先の金融機関を確実と認めた" },
      outcomes: { satisfied: "入力上、第157条第3項に基づき、その金融機関に取立てを再委託できます。", unsatisfied: "入力上、第157条第3項の必要性または金融機関の確実性の条件に該当しません。" },
      followup: "再委託の必要性と金融機関の選定理由を決裁資料で確認してください。",
    },
    {
      reference: ["322CO0000000016", "156", "2"],
      id: "revenue-security-refusal", title: "支払が確実でない証券の受領を拒めるか確認",
      introduction: "施行令第156条第1項第1号の証券を対象に、会計管理者等による支払の確実性の確認結果を照合します。",
      provenance: "例 証券の券面、支払の確実性を確認した記録",
      facts: { inScope: "納付に使う証券は第156条第1項第1号の証券に該当する", requiredFact: "会計管理者等が、その支払が確実でないと認めた" },
      outcomes: { satisfied: "入力上、会計管理者等は第156条第2項に基づいて証券の受領を拒絶できます。", unsatisfied: "入力上、第156条第2項の支払が確実でないという条件に該当しません。" },
      followup: "証券の種類・要件は券面などで、支払の確実性についての判断は確認記録で確認してください。",
    },
    {
      reference: ["322CO0000000016", "153", "1"],
      id: "contribution-duplicate-tax-prohibition", title: "課税と同じ事件に関する分担金徴収の制限を確認",
      introduction: "施行令第153条が定める課税との重複を確認します。",
      provenance: "例 対象事業資料、分担金の徴収決裁、課税の根拠資料と賦課記録",
      facts: { inScope: "分担金と課税は同一の事件に関する", requiredFact: "地方税法第7条の不均一課税・一部課税、同法第703条の水利地益税、または同法第703条の2の共同施設税を課す" },
      outcomes: { satisfied: "入力上、施行令第153条により、同一の事件に関し分担金を徴収できません。", unsatisfied: "入力上、施行令第153条の課税による徴収禁止の条件に該当しません。" },
      followup: "課税の根拠と対象範囲は賦課記録で、分担金の徴収要件は地方自治法第224条と対象自治体の条例で確認してください。",
    },
    {
      reference: ["322CO0000000016", "152", "5"],
      id: "real-estate-trust-oversight", title: "調査等の対象となる不動産信託の受託者を確認",
      introduction: "地方自治法第221条第3項と施行令第152条第5項が定める受託者の範囲を確認します。",
      provenance: "例 信託契約書、受益権を確認できる資料、信託不動産の登記事項",
      facts: { inScope: "対象者は当該信託の受託者である", requiredFact: "自治体が当該不動産信託の受益権を有する" },
      outcomes: { satisfied: "入力上、当該受託者は第221条第3項の調査等の対象に該当します。", unsatisfied: "入力上、自治体が受益権を有する不動産信託という条件に該当しません。" },
      followup: "調査や報告徴収を行う場合は、予算の執行の適正を期する目的と求める内容を確認してください。",
    },
    {
      reference: ["322AC0000000067", "218", "2"],
      id: "interim-budget-preparation", title: "暫定予算を調製・提出する条件を確認",
      introduction: "暫定予算を調製する必要性と対象期間を確認します。",
      provenance: "例 暫定予算案、年度の予算編成日程、調製の決裁",
      facts: { inScope: "普通地方公共団体の長が暫定予算を調製する必要がある", requiredFact: "暫定予算案の対象が一会計年度のうちの一定期間である" },
      outcomes: { satisfied: "入力上、第218条第2項の暫定予算を調製し議会へ提出できる条件に該当します。", unsatisfied: "入力上、第218条第2項が定める対象期間の条件に該当しません。" },
      followup: "調製の必要性、対象期間と議会への提出日程を案と決裁で確認してください。",
    },
    {
      reference: ["322AC0000000067", "209", "2"],
      id: "special-account-creation", title: "特別会計の設置条件を確認",
      introduction: "特定の事業等に係る区分経理の必要性と、条例による設置の定めを確認します。",
      provenance: "例 事業計画、収支見込、特別会計設置条例・条例案",
      facts: { inScope: "特定の事業等で特定の歳入を特定の歳出に充て、一般の歳入歳出から区分して経理する必要がある", requiredFact: "対象の特別会計を設置することが条例で定められている" },
      outcomes: { satisfied: "入力上、第209条第2項の区分経理と条例の条件に該当します。", unsatisfied: "入力上、第209条第2項の条例で設置するという条件に該当しません。" },
      followup: "対象事業、歳入・歳出、区分経理の理由、条例の施行日を資料で確認してください。",
    },
    {
      reference: ["322AC0000000067", "210", "1"],
      id: "gross-budget", title: "総計予算主義に基づく予算への編入を確認",
      introduction: "対象会計年度に属する収入・支出について、歳入歳出予算への編入を確認します。",
      provenance: "例 歳入歳出予算書、予算明細、収入・支出の積算資料",
      facts: { inScope: "対象となる金額が自治体の当該会計年度の収入または支出に該当する", requiredFact: "当該収入・支出が全額、歳入歳出予算に編入されている" },
      outcomes: { satisfied: "入力上、第210条の予算への編入を確認しました。", unsatisfied: "入力上、第210条が求める全額の予算への編入を満たしていません。" },
      followup: "所属年度、予算に編入する額と科目を積算資料・予算書で照合してください。",
    },
    {
      reference: ["322CO0000000016", "167_8", "4"],
      id: "second-bid-price-limit", title: "価格条件を理由とする再度入札を確認",
      introduction: "予定価格の範囲内で、最低制限価格を設定した場合はその額以上の入札があるかを確認します。",
      provenance: "例 開札調書、予定価格調書、最低制限価格の決裁",
      facts: { inScope: "第167条の8第1項により一般競争入札を開札した", requiredFact: "予定価格の範囲内、かつ最低制限価格を設定した場合はその額以上の入札が一件もない" },
      outcomes: { satisfied: "入力上、第167条の8第4項により、直ちに再度の入札をすることができる条件に該当します。", unsatisfied: "入力上、第167条の8第4項の価格条件を理由とする再度入札の条件に該当しません。" },
      followup: "全入札の価格、予定価格の制限、最低制限価格の有無と金額は調書と決裁で確認してください。",
    },
    {
      reference: ["322CO0000000016", "167_10", "2"],
      id: "minimum-price", title: "請負の最低制限価格を設定できる条件を確認",
      introduction: "請負の一般競争入札で、最低制限価格をあらかじめ設定する条件を確認します。",
      provenance: "例 入札公告、仕様書、最低制限価格の設定決裁",
      facts: { inScope: "工事、製造その他の請負契約を一般競争入札で締結しようとしている", requiredFact: "契約内容に適合した履行を確保するため、特に必要があると長が認めた" },
      outcomes: { satisfied: "入力上、第167条の10第2項により最低制限価格をあらかじめ設けられる条件に該当します。予定価格の範囲内かつ最低制限価格以上の入札のうち、最低の価格を確認します。", unsatisfied: "入力上、履行確保のために特に必要と長が認めるという設定条件に該当しません。" },
      followup: "設定の時点と理由、予定価格の範囲、最低制限価格と全入札価格を公告・決裁・開札調書で確認してください。",
    },
    {
      reference: ["322CO0000000016", "167_8", "1"],
      id: "physical-bid-opening", title: "一般競争入札の開札で立ち会う者を確認",
      introduction: "立会いを省略する場合を除き、開札の立会者を確認します。",
      provenance: "例 入札公告、開札調書、立会者の記録",
      facts: { inScope: "一般競争入札の開札で、第167条の8第2項による立会いの省略をしない", requiredFact: "入札者が開札に立ち会わない" },
      outcomes: { satisfied: "入力上、当該入札事務に関係のない職員を立ち会わせる必要があります。", unsatisfied: "入力上、第1項の原則どおり入札者を立ち会わせて開札します。" },
      followup: "開札の場所、時刻、立会者と入札事務への関与の有無を確認してください。",
    },
    {
      reference: ["322CO0000000016", "167_8", "2"],
      id: "electronic-bid-opening", title: "電子入札で開札の立会いを省略できる条件を確認",
      introduction: "電磁的記録で入札書の事項を提出する一般競争入札について確認します。",
      provenance: "例 電子入札の公告・提出記録、長の判断を記録した決裁",
      facts: { inScope: "入札書に記載すべき事項を電磁的記録で提出する一般競争入札である", requiredFact: "長が入札事務の公正かつ適正な執行の確保に支障がないと認めた" },
      outcomes: { satisfied: "入力上、第167条の8第2項により、入札者と入札事務に関係のない職員を立ち会わせないことができます。", unsatisfied: "入力上、同項の立会い省略の要件を満たしていません。" },
      followup: "電子入札の方法、長の判断とその根拠、開札の手続は、公告・決裁・開札調書を確認してください。",
    },
    {
      reference: ["322CO0000000016", "167_9", "1"],
      id: "tie-breaking-bid", title: "落札となる同価の入札とくじを確認",
      introduction: "同価の入札者が二人以上いる場合と、くじを引かない入札者の扱いを確認します。",
      provenance: "例 開札結果、入札者とくじの記録",
      facts: { inScope: "落札となるべき同価の入札者が二人以上いる", requiredFact: "対象の入札者のうち、くじを引かない者がいる" },
      outcomes: {
        satisfied: "入力上、直ちにくじで落札者を定め、引かない入札者に代えて、その入札事務に関係のない職員がくじを引きます。",
        unsatisfied: "入力上、直ちに、対象の入札者にくじを引かせて落札者を定めます。",
      },
      followup: "同価の対象者と、くじを引かない者の有無を開札結果と記録で確認してください。",
    },
    {
      reference: ["322AC0000000067", "217", "2"],
      id: "reserve-rejected", title: "議会が否決した費途への予備費充当を確認",
      introduction: "予備費で支出しようとする費途と、議会が否決した費途を照合します。",
      provenance: "例 議案、議決記録、予備費充当の起案",
      facts: { inScope: "予備費を当該費途に充てようとしている", requiredFact: "その費途を議会が否決した" },
      outcomes: { satisfied: "入力上、第217条第2項により、その費途に予備費を充てることはできません。", unsatisfied: "入力上、議会が否決した費途への充当という禁止条件に該当しません。" },
      followup: "費途が同一かは、議決内容と充当の起案を照合してください。他の充当要件は予算と財務規則を確認してください。",
    },
    {
      reference: ["322AC0000000067", "238_2", "1"],
      id: "property-chief-oversight", title: "公有財産の取得・管理に関する長の調整権を確認",
      introduction: "長が、権限を持つ委員会・委員等に報告や措置を求め、または実地調査する条件を確認します。",
      provenance: "例 公有財産台帳、所掌事務の規程、調査・措置要求の決裁",
      facts: { inScope: "公有財産の取得または管理について権限を持つ機関への報告要求・実地調査・調査結果に基づく措置要求を検討している", requiredFact: "長が、公有財産の効率的運用を図るため必要と認めた" },
      outcomes: { satisfied: "入力上、第238条の2第1項の調整権を行使できる条件に該当します。", unsatisfied: "入力上、長が必要と認めるという条件に該当しません。" },
      followup: "対象機関の権限、措置要求と調査結果の対応、必要性の判断は所掌規程と決裁で確認してください。",
    },
    {
      reference: ["322AC0000000067", "241", "1"],
      id: "fund", title: "自治体の基金の設置条件を確認",
      introduction: "基金の設置目的と条例による定めを照合します。",
      provenance: "例 基金条例または条例案、設置目的を記載した資料",
      facts: { inScope: "特定の目的のための財産維持・資金の積立て、または定額資金の運用を目的とする基金を設ける", requiredFact: "その基金を設けることが条例で定められている" },
      outcomes: { satisfied: "入力上、第241条第1項の基金の設置目的と条例の条件に該当します。", unsatisfied: "入力上、基金を条例で定めるという条件に該当しません。" },
      followup: "条例の施行日、設置目的、管理・処分の規定を確認してください。",
    },
    {
      reference: ["322AC0000000067", "232_2", "1"],
      id: "public-subsidy", title: "自治体による寄附・補助の公益要件を確認",
      introduction: "寄附または補助について、公益上の必要性を確認した記録に基づいて照合します。",
      provenance: "例 補助金交付要綱、申請書、公益上の必要性を確認した決裁書",
      facts: { inScope: "普通地方公共団体が行う寄附または補助を検討している", requiredFact: "この寄附または補助について公益上必要があると確認できた" },
      outcomes: { satisfied: "入力上、第232条の2の公益上の必要性の条件に該当します。", unsatisfied: "入力上、第232条の2の公益上の必要性の条件に該当しません。" },
      followup: "審査や交付の要件、公益上の必要性は、補助金交付要綱・予算書・案件の決裁書を確認してください。",
    },
    {
      reference: ["322CO0000000016", "162", "1", "1"],
      id: "travel-estimated-payment", title: "旅費が概算払の対象経費に当たるか確認",
      introduction: "支払おうとする費目が第162条第1項第1号の旅費かを確認します。",
      provenance: "例 旅行命令書、旅費計算書、支出の決裁",
      facts: { inScope: "自治体の経費について概算払を検討している", requiredFact: "支払う経費が旅費に該当する" },
      outcomes: { satisfied: "入力上、第162条第1項第1号の旅費として概算払の対象経費に該当します。", unsatisfied: "入力上、第162条第1項第1号の旅費には該当しません。" },
      followup: "概算額、精算の期限・方法、旅費以外の対象経費は、財務規則、旅費関係規程、第162条の他の号を確認してください。",
    },
    {
      reference: ["322CO0000000016", "161", "3"],
      id: "other-municipality-advance", title: "他自治体の職員への資金前渡を確認",
      introduction: "他の自治体の職員への資金前渡について、対象と特別の必要性を確認します。",
      provenance: "例 資金前渡の決裁、対象経費の明細、他自治体との協議記録",
      facts: { inScope: "第161条第1項または第2項による資金前渡で、受け手が他の普通地方公共団体の職員である", requiredFact: "当該職員への資金前渡について特に必要がある" },
      outcomes: { satisfied: "入力上、第161条第3項により他の自治体の職員に前渡できる条件に該当します。", unsatisfied: "入力上、第161条第3項の特に必要があるという条件に該当しません。" },
      followup: "対象経費、職員の所属、特に必要な理由は、決裁、対象経費の明細、協議記録と自治体の財務規則で確認してください。",
    },
    {
      reference: ["322AC0000000067", "222", "1"],
      id: "new-cost-ordinance-introduction", title: "新たに予算を伴う議案の提出条件を確認",
      introduction: "議会の議決を要する案件について、提出前の予算措置の見込みを確認します。",
      provenance: "例 議案、予算措置の確認記録",
      facts: { inScope: "長が議会に提出する議決案件で、新たに予算を伴う", requiredFact: "必要な予算上の措置が適確に講じられる見込みが得られている" },
      outcomes: { satisfied: "入力上、第222条第1項の予算措置の見込みを確認できています。", unsatisfied: "入力上、第222条第1項により、見込みが得られるまで議会に提出できません。" },
      followup: "予算措置の見込みと議会提出に必要な他の手続は、議案と予算の確認記録を照合してください。",
    },
    {
      reference: ["322AC0000000067", "222", "2"],
      id: "new-cost-rule-enactment", title: "新たに予算を伴う規則等の制定・改正の条件を確認",
      introduction: "制定または改正の前に必要な予算上の措置が確保されたかを確認します。",
      provenance: "例 規則・規程案、積算資料、予算措置を確認できる記録",
      facts: { inScope: "長、委員会等が権限に属する事務の規則等を制定・改正し、新たに予算を伴う", requiredFact: "必要な予算上の措置が適確に講じられることとなっている" },
      outcomes: { satisfied: "入力上、第222条第2項の予算措置の条件を満たしています。", unsatisfied: "入力上、必要な予算措置が適確に講じられることとなるまで、制定・改正できません。" },
      followup: "規則・規程案で制定・改正主体と事務の権限を、積算資料・予算措置の確認記録で必要額と予算措置を確認してください。",
    },
    {
      reference: ["322CO0000000016", "151", "1"],
      id: "approved-budget-accounting-notice", title: "予算成立等の会計管理者への通知を確認",
      introduction: "予算成立、歳出予算の配当、予備費充当、法第220条第2項ただし書による流用が対象です。",
      provenance: "例 予算議決書、配当・予備費充当・流用の決裁、通知の発出記録",
      facts: { inScope: "施行令第151条で通知を求める事由が発生した", requiredFact: "自治体の長が直ちに会計管理者へ通知した" },
      outcomes: { satisfied: "入力上、第151条の会計管理者への通知要件を満たしています。", unsatisfied: "入力上、第151条の会計管理者への通知要件を満たしていません。" },
      followup: "事由と時点、通知先と発出時点を決裁書・通知の発出記録で確認してください。",
    },
    {
      reference: ["322CO0000000016", "155", "1"],
      id: "bank-transfer-revenue", title: "歳入を口座振替で納付する条件を確認",
      introduction: "納入義務者の口座と、金融機関への請求の状況を確認します。",
      provenance: "例 納入通知書、取扱金融機関の案内、口座振替の申請記録",
      facts: { inScope: "納入義務者が第155条に掲げる取扱金融機関に預金口座を設けている", requiredFact: "納入義務者がその金融機関に口座振替による納付を請求した" },
      outcomes: { satisfied: "入力上、第155条の口座振替納付の条件に該当します。", unsatisfied: "入力上、その金融機関への口座振替の請求が確認できていません。" },
      followup: "取扱金融機関と受付状況は自治体の案内と申請記録を確認してください。",
    },
    {
      reference: ["322CO0000000016", "164", "1", "4"],
      id: "revenue-collection-fee-offset", title: "歳入の徴収・収納委託手数料の繰替払を確認",
      introduction: "支払う費目と繰り替えて使う収入金が第164条第1項第4号の組合せかを確認します。",
      provenance: "例 徴収・収納委託契約、手数料内訳、収納記録",
      facts: { inScope: "支払う費目が自治体の歳入の徴収または収納の委託手数料である", requiredFact: "使う現金がその委託により徴収または収納した収入金である" },
      outcomes: { satisfied: "入力上、第164条第1項第4号に掲げる費目と収入金の組合せです。", unsatisfied: "入力上、第164条第1項第4号に掲げる収入金には該当しません。" },
      followup: "繰り替えて使用する者と手続は第164条第1項本文、会計規則、委託契約と収納記録で確認してください。",
    },
    {
      reference: ["322CO0000000016", "171_4", "1"],
      id: "receivable-bankruptcy-filing", title: "破産等の手続で債権申出の措置を確認",
      introduction: "債務者の破産手続開始等を把握した後の、施行令第171条の4第1項の措置を確認します。",
      provenance: "例 裁判所等の通知、債権台帳、申出の根拠法令",
      facts: { inScope: "債務者の強制執行または破産手続開始の決定等を自治体が知った", requiredFact: "法令に基づき自治体が債権者として配当要求・債権の申出をできる" },
      outcomes: { satisfied: "入力上、自治体の長は直ちに配当要求等のための措置をとる必要があります。", unsatisfied: "入力上、同項の配当要求・債権申出ができるという条件に該当しません。" },
      followup: "申出の可否、提出先や期限は裁判所等からの通知と該当する手続法令で確認してください。",
    },
    {
      reference: ["322AC0000000067", "199", "6"],
      id: "audit-request-by-executive", title: "自治体の長からの要求に基づく監査を確認",
      introduction: "自治体の長が事務の執行について監査を要求した場合に、要求事項を監査したか確認します。",
      provenance: "例 監査要求書、受付記録、監査実施記録",
      facts: { inScope: "当該自治体の長から、当該自治体の事務の執行について監査の要求があった", requiredFact: "監査委員が要求に係る事項について監査を実施した" },
      outcomes: { satisfied: "入力上、要求事項の監査の実施を確認できています。", unsatisfied: "入力上、監査委員には要求事項を監査する義務があり、実施を確認できていません。" },
      followup: "要求者、要求事項と実際に監査した範囲を、監査要求書と監査実施記録で照合してください。",
    },
    {
      reference: ["322AC0000000067", "199", "8"],
      id: "audit-request-for-records", title: "監査委員による記録の提出要求の条件を確認",
      introduction: "監査委員が関係人に帳簿、書類その他の記録の提出を求める場合を確認します。",
      provenance: "例 監査実施計画、提出要求の決裁資料、要求する資料の一覧",
      facts: { inScope: "監査委員が監査に関係する人に記録の提出を求める", requiredFact: "監査委員が監査のために当該記録の提出が必要と認めた" },
      outcomes: { satisfied: "入力上、監査委員が第199条第8項に基づいて記録の提出を求められる条件に該当します。", unsatisfied: "入力上、監査のために必要という条件に該当しません。" },
      followup: "求める記録と監査との関係、提出を求める相手は監査実施計画と提出要求の決裁資料で確認してください。",
    },
    {
      reference: ["322CO0000000016", "168_4", "1"],
      id: "bank-inspection", title: "指定金融機関等の検査義務を確認",
      introduction: "会計管理者による公金の収納または支払の事務および公金の預金の状況に関する検査を確認します。",
      provenance: "例 金融機関の指定資料、公金取扱事務の分担表、検査計画・実施記録",
      facts: { inScope: "対象は指定金融機関、指定代理金融機関、収納代理金融機関または収納事務取扱金融機関である", requiredFact: "会計管理者が定期の検査および実施すべき臨時の検査を実施した" },
      outcomes: { satisfied: "入力上、定期の検査および実施すべき臨時の検査の実施が確認できています。", unsatisfied: "入力上、実施すべき検査が行われていません。" },
      followup: "具体的な検査の時期、臨時検査の要否、検査対象の公金取扱事務は、会計規則や検査実施要領、検査記録で確認してください。",
    },
    {
      reference: ["322CO0000000016", "168_4", "3"],
      id: "bank-inspection-report-request", title: "監査委員が金融機関検査の結果報告を求める条件を確認",
      introduction: "監査委員が会計管理者に対して検査結果の報告を求める場合を確認します。",
      provenance: "例 検査計画・検査結果・監査委員の報告要求書",
      facts: { inScope: "監査委員が会計管理者に結果の報告を求める", requiredFact: "求めるのは第168条の4第1項に基づく金融機関検査の結果である" },
      outcomes: { satisfied: "入力上、監査委員は第168条の4第3項に基づき報告を求められます。", unsatisfied: "入力上、求める結果は第168条の4第1項の検査結果に該当しません。" },
      followup: "求める報告の対象は検査結果と報告要求書を照合して確認してください。",
    },
    {
      reference: ["322CO0000000016", "168_4", "2"],
      id: "bank-correction", title: "指定金融機関等の検査後に措置を求められるか確認",
      introduction: "会計管理者が検査結果に基づいて措置を求める場合を確認します。",
      provenance: "例 会計管理者の検査結果、措置要求の決裁案",
      facts: { inScope: "会計管理者が第168条の4第1項の検査をした", requiredFact: "検査結果に基づき、対象金融機関に必要な措置を求める" },
      outcomes: { satisfied: "入力上、会計管理者が第168条の4第2項に基づいて措置を求められる条件に該当します。", unsatisfied: "入力上、同項の検査結果に基づく必要な措置という条件に該当しません。" },
      followup: "対象の金融機関、検査の範囲、求める措置は検査結果と決裁案で確認してください。",
    },
    {
      reference: ["322CO0000000016", "171", "1"],
      id: "debt-demand", title: "債権の督促義務を確認",
      introduction: "施行令第171条の対象と履行期限までの履行状況を確認します。",
      provenance: "例 債権台帳、契約書、履行期限・入金記録",
      facts: { inScope: "自治体の債権で、法第231条の3第1項に規定する歳入債権を除く", requiredFact: "履行期限までに債務が履行されなかった" },
      outcomes: { satisfied: "入力上、施行令第171条により期限を指定して督促する必要があります。", unsatisfied: "入力上、履行期限までの不履行という条件に該当しません。" },
      followup: "法第231条の3第1項の歳入債権は同項を確認してください。債権の種類、履行期限と入金状況は台帳等で確認します。",
    },
    {
      reference: ["322CO0000000016", "167_8", "3"],
      id: "withdraw-submitted-bid", title: "提出済み入札書の書換え・引換え・撤回を確認",
      introduction: "一般競争入札の入札書について、提出の状況と依頼の内容を確認します。",
      provenance: "例 入札受付簿、電子入札の送信記録、依頼書",
      facts: { inScope: "一般競争入札で入札者が入札書または電磁的記録を提出した", requiredFact: "入札者がその書換え、引換え、または撤回を求めている" },
      outcomes: { satisfied: "入力上、第167条の8第3項により書換え・引換え・撤回はできません。", unsatisfied: "入力上、依頼は同項に列挙された行為に該当しません。" },
      followup: "提出の有無と依頼内容は入札受付簿、電子入札の送信記録、依頼書を確認してください。",
    },
    {
      reference: ["322AC0000000067", "218", "3"],
      id: "interim-budget-expiration", title: "暫定予算の効力と既執行分の扱いを確認",
      introduction: "対象年度の暫定予算と、その年度の予算が成立したかを確認します。",
      provenance: "例 暫定予算書、本予算の議決記録、支出・債務負担記録",
      facts: { inScope: "確認する予算が対象会計年度の暫定予算である", requiredFact: "その会計年度の本予算が成立した" },
      outcomes: { satisfied: "入力上、暫定予算は効力を失います。暫定予算に基づく支出・債務負担があれば、本予算に基づくものとみなされます。", unsatisfied: "入力上、本予算の成立による暫定予算の失効条件に該当しません。" },
      followup: "予算の年度と成立日、既に行った支出・債務負担は議決記録と執行記録を確認してください。",
    },
    {
      reference: ["322AC0000000067", "241", "3"],
      id: "fund-disposal-purpose", title: "積立基金の処分目的を照合",
      introduction: "第241条第3項の目的制限を確認します。",
      provenance: "例 基金条例、処分の起案書",
      facts: { inScope: "特定目的のために財産を取得・積立てする基金の処分に当たる", requiredFact: "処分はその基金の設置目的のために行う" },
      outcomes: { satisfied: "入力上、第241条第3項の目的条件を満たします。", unsatisfied: "入力上、目的外の処分に当たります。" },
      followup: "基金条例で設置目的と処分手続を確認してください。",
    },
    {
      reference: ["322CO0000000016", "168", "8"],
      id: "appointed-bank-announcement", title: "指定金融機関等の告示を確認",
      introduction: "指定金融機関、指定代理金融機関、収納代理金融機関、収納事務取扱金融機関を定めた場合や変更した場合の告示を確認します。",
      provenance: "例 指定・変更の決裁、告示の記録",
      facts: { inScope: "第168条第8項の金融機関を定めた、または変更した", requiredFact: "自治体の長がその旨を告示した" },
      outcomes: { satisfied: "入力上、第168条第8項の告示要件を満たします。", unsatisfied: "入力上、第168条第8項の告示が行われていません。" },
      followup: "機関の区分と指定・変更の日、告示の内容を決裁書と告示原文で確認してください。",
    },
    {
      reference: ["322AC0000000067", "233", "6"],
      id: "settlement-public-summary", title: "決算の要領の住民公表を確認",
      introduction: "議会の認定に付した決算の要領について、住民への公表を確認します。",
      provenance: "例 議会への決算提出記録、決算の公表資料",
      facts: { inScope: "長が議会の認定に付した決算に当たる", requiredFact: "長が決算の要領を住民に公表した" },
      outcomes: { satisfied: "入力上、第233条第6項の公表要件を満たします。", unsatisfied: "入力上、第233条第6項の公表が行われていません。" },
      followup: "議会への決算提出記録と住民向けの公表資料を確認してください。",
    },
  ];
  for (const { reference, outcomes, ...form } of scopedForms) {
    if (!includes(...reference)) continue;
    createFactForm({
      ...form, assess: evaluator.assessScopedRequirement,
      outcomes: { ...outcomes, unknown: "対象または要件を確認してください。", "outside-scope": "入力上、この条項の対象には該当しません。" },
    });
  }
  if (includes("322CO0000000016", "171_3", "1")) {
    createFactForm({
      id: "debt-acceleration-notice", title: "債権の履行期限を繰り上げる通知を確認",
      introduction: "履行期限を繰り上げる理由の発生と、通知義務の例外を確認します。",
      provenance: "例 契約書、債権管理台帳、繰上げ理由・例外を確認した記録",
      facts: {
        trigger: "履行期限を繰り上げることができる理由が生じた",
        exception: "第171条の6第1項各号のいずれかに該当するか、特に支障があると認められる",
      },
      assess: evaluator.assessDutyUnlessExcepted,
      outcomes: {
        satisfied: "入力上、遅滞なく債務者へ履行期限を繰り上げる旨を通知する必要があります。",
        "outside-scope": "入力上、通知の前提となる繰上げ理由が発生していません。",
        "exception-applies": "入力上、第171条の3ただし書の例外に該当します。",
        unknown: "繰上げの理由と、通知義務の例外に該当するかを確認してください。",
      },
      followup: "契約、債権管理台帳、履行延期の該当性や支障を記録した書類を確認してください。",
    });
  }
  if (includes("322CO0000000016", "171_2", "1", "2")) {
    createFactForm({
      id: "receivable-enforcement-title", title: "債務名義がある債権の強制執行手続を確認",
      introduction: "督促後の債権について、債務名義がある場合に施行令が定める措置を確認します。",
      provenance: "例 債権管理台帳、督促記録、債務名義、徴収停止・履行延期の決定書",
      facts: {
        ordinary: "強制徴収により徴収する債権に該当しない",
        overdue: "督促後相当の期間が経過しても履行されていない",
        hasTitle: "債務名義がある",
        exception: "徴収停止・履行期限の延長の措置をとる場合、またはその他特別の事情がある",
      },
      assess: evaluator.assessReceivableEnforcement,
      outcomes: {
        satisfied: "入力上、第171条の2第1項第2号により強制執行の手続をとることが求められます。",
        "outside-scope": "入力上、債務名義がある債権として第171条の2第1項第2号の措置をとる前提を満たしていません。",
        "exception-applies": "入力上、第171条の2第1項ただし書の例外に該当します。",
        unknown: "債権の種類、督促後の状況、債務名義、例外の有無を確認してください。",
      },
      followup: "相当の期間や特別の事情は、督促記録、債権管理の規程、案件資料で確認してください。",
    });
  }
  if (includes("322CO0000000016", "169_7", "1")) {
    createFactForm({
      id: "ordinary-property-before-delivery", title: "普通財産の引渡し前に納付が必要か確認",
      introduction: "普通財産の売払代金・交換差金について、引渡前納付の原則と延納の特約を確認します。",
      provenance: "例 売払・交換契約書、延納の特約、納付・引渡しの記録",
      facts: {
        trigger: "対象の支払が普通財産の売払代金または交換差金に当たる",
        exception: "令第169条の7第2項に基づく延納の特約がある",
      },
      assess: evaluator.assessDutyUnlessExcepted,
      outcomes: {
        satisfied: "入力上、代金または交換差金は、普通財産の引渡し前に納付させる必要があります。",
        "outside-scope": "入力上、普通財産の売払代金・交換差金という対象に該当しません。",
        "exception-applies": "入力上、延納の特約があります。特約で定めた納付時期を確認してください。",
        unknown: "普通財産の区分、代金の種類、延納の特約の有無を確認してください。",
      },
      followup: "延納の要件、支払時期と担保の取扱いは、第169条の7第2項・第3項、財産規則と契約書を確認してください。",
    });
  }
  if (includes("322CO0000000016", "167_4", "1", "2")) {
    createFactForm({
      id: "unrestored-bankrupt-bidder", title: "一般競争入札の参加制限と特別の理由を確認",
      introduction: "破産手続開始の決定を受けて復権を得ていない者に関する規定を確認します。",
      provenance: "例 参加資格の審査記録、破産・復権を確認した資料、特別の理由の記録",
      facts: {
        trigger: "一般競争入札の参加申請者が、破産手続開始の決定を受け、復権を得ていない",
        exception: "第167条の4第1項の特別の理由に当たると確認できた",
      },
      assess: evaluator.assessDutyUnlessExcepted,
      outcomes: {
        satisfied: "入力上、第167条の4第1項第2号により一般競争入札に参加させることができません。",
        "outside-scope": "入力上、同項第2号の参加制限の対象に該当しません。",
        "exception-applies": "入力上、同項が除外する特別の理由に該当します。",
        unknown: "破産手続開始・復権の状況と特別の理由の有無を確認してください。",
      },
      followup: "その他の参加資格や制限は、資格審査記録と入札公告を確認してください。",
    });
  }
  const countForms = [
    {
      reference: ["322AC0000000067", "243_3", "1"],
      id: "financial-status-publication", rule: "financialDisclosure", title: "財政状況の年間公表回数を確認",
      intro: "対象年について、条例に従った住民向けの財政状況の公表回数を確認します。",
      provenance: "例 対象年の財政状況公表条例、広報・公表記録",
      label: "条例に従い住民に公表した回数",
      details: "条例に基づく時期、方法、公表項目は、公表条例と公表資料を確認してください。",
    },
    {
      reference: ["322AC0000000067", "199", "4"],
      id: "regular-financial-audit", rule: "regularFinancialAudit", title: "定期財務監査の会計年度内の回数を確認",
      intro: "対象会計年度について、監査委員が期日を定めて行った第199条第1項の監査を数えます。",
      provenance: "例 対象年度の監査計画・監査結果報告書",
      label: "期日を定めて行った定期財務監査の回数",
      details: "年度と監査の種別は、監査計画と結果報告書を確認してください。",
    },
  ];
  for (const { reference, id, rule, title, intro, provenance, label, details } of countForms) {
    if (!includes(...reference)) continue;
    createForm(id, title, intro, provenance, (form) => {
      const count = field(form, "count", label, "text", "例 2");
      count.inputMode = "numeric";
      count.maxLength = 18;
      setControl(form, "periodConfirmed", "対象期間全体の記録",
        select([["unknown", "未確認"], ["satisfied", "確認済み"]]));
    }, (data, _rules, result) => {
      const check = evaluator.assessMinimumCount(rule, data);
      const outcomes = {
        satisfied: "入力上、法令の最低回数を満たします。",
        unsatisfied: "入力上、法令の最低回数に達していません。",
        unknown: "対象期間全体の記録と確認できた回数を入力してください。",
      };
      result.append(element("p", `法令の最低回数 ${check.minimum}回`));
      if (check.recorded !== null) result.append(element("p", `記録で確認した回数 ${check.recorded}回`));
      result.append(element("p", outcomes[check.status]), element("p", details));
    });
  }
  if (includes("322AC0000000067", "235_3", "2") || includes("322AC0000000067", "235_3", "3")) {
    createForm("temporary-loan-terms", "一時借入金の上限と償還財源を確認",
      "借入後の借入額を予算の限度と照合し、その会計年度の歳入で償還するかを確認します。",
      "例 予算の一時借入金の欄、借入台帳、資金繰り・償還計画", (form) => {
        yen(form, "estimate", "当該借入を含め、限度額と比較する借入額（円）");
        yen(form, "limit", "予算で定めた借入最高額（円）");
        setControl(form, "currentYearRevenue", "借り入れる会計年度の歳入で償還する", select(factOptions));
      }, (data, _rules, result) => {
        const check = evaluator.assessTemporaryLoan(data);
        const amounts = { satisfied: "入力した借入額は予算で定めた最高額以内です。", unsatisfied: "入力した借入額は予算で定めた最高額を超えます。", unknown: "借入額と予算の最高額を整数円で確認してください。" };
        const outcomes = { satisfied: "入力上、最高額と償還財源の条件を満たします。", unsatisfied: "入力上、最高額または償還財源の条件を満たしていません。", unknown: "最高額と償還財源の確認が必要です。" };
        result.append(element("p", amounts[check.amountStatus]), element("p", outcomes[check.status]));
        if (check.missing.includes("currentYearRevenue")) result.append(element("p", "償還に充てる会計年度の歳入が未確認です。"));
        result.append(element("p", "予算の一時借入金の欄、借入台帳、資金繰り・償還計画で比較額と財源を確認してください。"));
      });
  }
  const auditResponses = [
    ["14", "audit-report-measures-notice", "監査結果に基づく措置の通知・公表を確認",
      "第75条第3項または第199条第9項の報告を受けた機関が、その結果に基づき、または参考として措置を講じた（勧告に基づく措置を除く）"],
    ["15", "audit-recommendation-response", "監査の勧告後の措置・通知・公表を確認",
      "対象の機関が第199条第11項の勧告を受けた"],
  ];
  for (const [paragraph, id, title, scopeLabel] of auditResponses) {
    if (!includes("322AC0000000067", "199", paragraph)) continue;
    const actions = [
      ...(paragraph === "15" ? [["measures", "勧告を受けた機関が必要な措置を講じた"]] : []),
      ["notified", "対象の機関が措置の内容を監査委員へ通知した"],
      ["published", "監査委員が措置の内容を公表した"],
    ];
    createChecklistForm(id, title, "例 監査結果報告書・勧告書、措置通知書、公表資料", scopeLabel,
      actions, "報告・勧告の種類と、措置の決定、通知、公表の各記録を確認してください。");
  }
  if (includes("322CO0000000016", "167_6", "1")) {
    createChecklistForm("public-bid-notice", "一般競争入札の公告事項を確認",
      "例 入札公告・入札説明書", "長が一般競争入札で契約を締結しようとしている", [
        ["requiredDetails", "必要な参加資格、場所・日時、その他の必要事項を公告した"],
        ["invalidBids", "資格なし・条件違反の入札は無効と公告に明記した"],
      ], "公告原文で参加資格・日時・場所・無効条件を確認してください。");
  }
  if (includes("322CO0000000016", "167_12", "2")) {
    createChecklistForm("nominated-bid-notice", "指名競争入札の通知事項を確認",
      "例 指名の決裁、指名通知書・発出記録", "長が指名競争入札に参加させる者を指名した", [
        ["requiredDetails", "場所・日時その他の必要事項を指名した者に通知した"],
        ["invalidBids", "資格なし・条件違反の入札は無効と通知に明記した"],
      ], "指名通知の宛先と通知事項を確認してください。総合評価指名競争入札の場合は第167条の12第4項も確認してください。");
  }
  if (includes("322CO0000000016", "167_10_2", "3") || includes("322CO0000000016", "167_10_2", "6")) {
    createChecklistForm("bid-award-criteria", "総合評価一般競争入札の落札者決定基準を確認",
      "例 落札者決定基準の決裁、入札公告", "長が総合評価一般競争入札を行う", [
        ["criteriaSet", "あらかじめ落札者決定基準を定めた"],
        ["criteriaPublished", "総合評価方式による旨と落札者決定基準を公告した"],
      ], "通常の公告事項と無効条件は第167条の6、学識経験者の意見聴取は第167条の10の2の関係項を確認してください。");
  }
  if (includes("322CO0000000016", "156", "1")) {
    createForm("revenue-payment-securities-value", "歳入納付に使う証券の金額条件を確認",
      "証券の金額が納付金額を超えるかを確認します。",
      "例 納入通知書、証券の券面", (form) => {
        yen(form, "estimate", "証券の金額（円）");
        yen(form, "limit", "納付金額（円）");
      }, (data, _rules, result) => {
        const check = evaluator.compareAmounts(data);
        const outcomes = {
          satisfied: "入力上、証券は納付金額を超えていません。",
          unsatisfied: "入力上、証券は納付金額を超えています。",
          unknown: "証券の金額と納付金額を整数円で確認してください。",
        };
        result.append(element("p", outcomes[check.status]), element("p", "使える証券の種類、要件、受領の扱いは施行令第156条第1項各号・第2項と証券を確認してください。"));
      });
  }
  if (includes("322CO0000000016", "160", "1") || includes("322CO0000000016", "165_7", "1")) {
    createForm("after-close", "出納閉鎖後の収入・支出を計上する年度を確認",
      "もとの所属年度、実際の収納・支払日を照合します。閉鎖後の取引は現年度を表示します。",
      "例 歳入簿・歳出簿、収納・支払記録", (form) => {
        const year = field(form, "fiscalYear", "もとの所属年度の開始年（西暦4桁）", "text", "例 2025");
        year.inputMode = "numeric";
        year.maxLength = 4;
        field(form, "activityDate", "実際の収納・支払日", "date");
        setControl(form, "direction", "取引の区分", select([["", "選択してください"], ["receipt", "収入"], ["payment", "支出"]]));
      }, (data, _rules, result) => {
        const check = evaluator.assessAfterClosing(data);
        if (check.deadline) result.append(element("p", `出納閉鎖日 ${check.deadline}`));
        if (check.status === "unknown" || !data.direction) {
          result.append(element("p", "もとの所属年度、収納・支払日、収入と支出の区分を確認してください。"));
        } else if (check.status === "unsatisfied") {
          result.append(element("p", "入力上、出納閉鎖日当日以前です。閉鎖後の年度処理の規定は適用されません。"));
        } else {
          const kind = data.direction === "receipt" ? "歳入" : "歳出";
          result.append(element("p", `入力上、出納閉鎖後です。現年度（${check.postingYear}年度）の${kind}として処理します。`));
        }
        result.append(element("p", "もとの会計年度への所属や戻入金・戻出金の区分は、財務規則と帳簿・記録を確認してください。"));
      });
  }
  const refundForms = [
    {
      article: "159", id: "expense-refund", title: "過払い等の返納をどの経費に戻入するか確認",
      trigger: "歳出の誤払い・過渡し、または資金前渡・概算払の精算残金を返納させる",
      original: "収入の手続の例により、元の支出経費に戻入します。",
      current: "出納閉鎖後のため、現年度の歳入として処理します。",
      notes: "元の支出経費と所属年度は、支出記録、精算書、返納記録で確認してください。",
    },
    {
      article: "165_6", id: "revenue-refund", title: "誤納・過納の払戻しをどの歳入から戻出するか確認",
      trigger: "歳入として納められた誤納・過納金を払い戻す",
      original: "支出の手続の例により、元の歳入から戻出します。",
      current: "出納閉鎖後のため、現年度の歳出として処理します。",
      notes: "元の歳入科目と所属年度は、収納記録、払戻しの決裁、払戻記録で確認してください。",
    },
  ];
  for (const { article, id, title, trigger, original, current, notes } of refundForms) {
    if (!includes("322CO0000000016", article, "1")) continue;
    createFactForm({
      id, title, introduction: "取引の種類と、もとの所属年度の出納閉鎖後かどうかを確認します。",
      provenance: "例 元の収納・支出記録、精算書や払戻しの決裁",
      facts: { trigger, exception: "もとの所属年度の出納閉鎖後に返納を受ける、または払い戻す" },
      assess: evaluator.assessDutyUnlessExcepted,
      outcomes: {
        satisfied: `入力上、${original}`,
        "exception-applies": `入力上、${current}`,
        "outside-scope": "入力上、この手続の対象となる取引に該当しません。",
        unknown: "返納・払戻しの内容と、出納閉鎖後かどうかを確認してください。",
      },
      followup: notes,
    });
  }
  if (includes("322CO0000000016", "148", "1")) {
    createForm("post-year-budget-amendment", "年度経過後の予算補正に当たるか確認",
      "補正する予算の所属年度と、補正を行おうとする日を照合します。",
      "例 当初予算書、補正予算案、議会の日程・議決記録", (form) => {
        const year = field(form, "fiscalYear", "補正対象の会計年度の開始年（西暦4桁）", "text", "例 2026");
        year.inputMode = "numeric";
        year.maxLength = 4;
        field(form, "activityDate", "補正を行おうとする日", "date");
      }, (data, _rules, result) => {
        const check = evaluator.assessBudgetAmendment(data);
        const outcomes = {
          satisfied: "入力上、対象会計年度の経過後です。第148条により、その年度の予算は補正できません。",
          unsatisfied: "入力上、第148条の会計年度経過後の補正禁止には該当しません。",
          unknown: "補正対象の会計年度と、補正を行おうとする日を確認してください。",
        };
        if (check.amendmentYear !== undefined) result.append(element("p", `入力した日は ${check.amendmentYear}年度です。`));
        result.append(element("p", outcomes[check.status]), element("p", "補正の要否と議会への提出・議決の状況は予算書・議案・議会資料で確認してください。"));
      });
  }
  if (includes("322AC0000000067", "212", "1")) {
    createChecklistForm("continuing-expenses", "継続費の予算の定めを確認",
      "例 予算書の継続費の表、事業計画", "自治体が経費を負担し、履行に数年度を要する事業を継続費で扱う", [
        ["totalSet", "経費の総額を予算で定めた"],
        ["annualSet", "年割額を予算で定めた"],
      ], "履行期間、総額、年割額は予算書と事業計画で確認してください。");
  }
  if (includes("322AC0000000067", "230", "2")) {
    createChecklistForm("debt-budget-terms", "地方債の予算記載事項を確認",
      "例 予算書の地方債の表、起債計画", "自治体が地方債を起こす場合に該当する", [
        ["purpose", "起債の目的を予算で定めた"],
        ["limit", "限度額を予算で定めた"],
        ["method", "起債の方法を予算で定めた"],
        ["interest", "利率を予算で定めた"],
        ["repayment", "償還の方法を予算で定めた"],
      ], "起債できる場合に該当するかは、第230条第1項が参照する根拠法令と起債計画を確認してください。");
  }
  if (includes("322AC0000000067", "219", "1") || includes("322AC0000000067", "219", "2")) {
    const actions = [
      ["send", "議会が予算を定める議決をした", "議長が議決の日から三日以内に長へ予算を送付した"],
      ["publish", "長が予算の送付を受け、再議その他の措置が不要と認めた", "長が予算の要領を直ちに住民に公表した"],
    ];
    createForm("budget-publication", "議決した予算の送付・住民公表を確認",
      "議長の送付と長の公表は、それぞれの前提事実と実施記録を確認します。",
      "例 議決記録、送付・受領記録、公表資料", (form) => {
        for (const [name, condition, implementation] of actions) {
          setControl(form, `${name}Scope`, condition, select(factOptions));
          setControl(form, name, implementation, select(factOptions));
        }
      }, (data, _rules, result) => {
        const outcomes = { satisfied: "確認済み", unsatisfied: "条件を満たしていません", unknown: "要確認", "outside-scope": "対象外" };
        const list = element("ul");
        for (const [name, , label] of actions) {
          const check = evaluator.assessScopedRequirement({ inScope: data[`${name}Scope`], requiredFact: data[name] });
          list.append(element("li", `${label} — ${outcomes[check.status]}`));
        }
        result.append(list, element("p", "議決日、期限の算定、送付・受領の記録、再議等の取扱いと公表記録を確認してください。"));
      });
  }
  for (const [paragraph, byInvestment] of [["1", true], ["4", false]]) {
    if (!includes("322CO0000000016", "152", paragraph)) continue;
    const id = byInvestment ? "corporation-oversight-by-investment" : "corporation-oversight-by-debt-assumption";
    const category = byInvestment ? "設立・出資" : "債務負担";
    createForm(id, `${category}による調査等の対象法人を確認`,
      byInvestment ? "間接出資を含める場合は、第152条第2項・第3項により合算できる出資者と出資額を先に確認します。"
        : "この法人のために自治体が負担する債務額を確認します。",
      "例 法人の登記、出資台帳または保証契約書、対象法人を定める条例", (form) => {
        if (byInvestment) setControl(form, "founded", "自治体が設立した地方住宅供給公社・地方道路公社・土地開発公社・地方独立行政法人のいずれかに該当する", select(factOptions));
        setControl(form, "eligibleType", "一般社団法人・一般財団法人・株式会社のいずれかに該当する", select(factOptions));
        yen(form, "capital", "資本金・基本金その他これらに準ずる額（円）");
        yen(form, "amount", byInvestment ? "第152条に従い確認した出資額（円）" : "自治体が当該法人のために負担する債務額（円）");
        setControl(form, "ordinance", "対象法人として条例に定められている", select(factOptions));
      }, (data, _rules, result) => {
        const { status } = evaluator.assessCorporation(data, byInvestment);
        const outcomes = {
          satisfied: `入力上、${category}により長の調査等の対象法人に該当します。`,
          unsatisfied: `入力上、${category}による対象法人の条件に該当しません。`,
          unknown: "法人の種類、割合を算定する金額、必要な場合の条例による指定を確認してください。",
          "invalid-amount": "出資額が資本金等を超えています。入力を確認してください。",
        };
        result.append(element("p", outcomes[status]));
      });
  }
  if (includes("322AC0000000067", "243_3", "2")) {
    createChecklistForm("corporation-operating-documents", "対象法人の経営状況に関する書類の作成・提出を確認",
      "例 出資台帳・保証契約書、事業計画・決算資料、議会への提出記録", "地方自治法第221条第3項の対象法人に該当する",
      [["plan", "当該法人の事業年度の事業計画に関する書類を作成した"],
        ["accounts", "当該法人の事業年度の決算に関する書類を作成した"],
        ["submitted", "次の議会に書類を提出した"]],
      "法人の該当性は施行令第152条の区分に沿って確認し、対象事業年度と次の議会を特定してください。");
  }
  if (includes("322AC0000000067", "243_3", "3")) {
    createChecklistForm("real-estate-trust-operating-documents", "不動産信託の事業計画・実績書類の作成・提出を確認",
      "例 信託契約書、計算期ごとの事業計画・実績資料、議会への提出記録", "自治体が当該不動産信託の受益権を有する",
      [["plan", "信託契約で定める計算期の事業計画に関する書類を作成した"],
        ["performance", "信託契約で定める計算期の事業実績に関する書類を作成した"],
        ["submitted", "次の議会に書類を提出した"]],
      "計算期は信託契約書で、提出先と提出日は議会日程と提出記録で確認してください。");
  }
  const primary = points[0]?.doc;
  if (primary?.law.id === "322AC0000000067" && primary.article === "221") {
    if (primary.paragraph === "1") {
      createChecklistForm("budget-execution-internal-oversight", "委員会等に対する予算執行の調査等の条件を確認",
        "例 事務分掌規程、執行記録、調査結果、措置要求書",
        "長が予算の執行の適正を期するため、委員会・委員またはその管理に属する権限ある機関を対象とする",
        [["report", "求める報告は収入・支出の実績または見込みに関するもの"],
          ["inspection", "実地調査の対象は予算の執行状況である"],
          ["measure", "報告・調査の結果に基づく必要な措置を求める"]],
        "行おうとする調査等の欄を確認してください。措置を求める場合は報告・調査の結果と措置の必要性も確認してください。");
    }
    if (primary.paragraph === "2") {
      createFactForm({
        id: "budget-execution-external-oversight",
        title: "契約相手方や補助金受領者等を調査・報告徴収できる条件を確認",
        introduction: "工事の請負契約者、物品の納入者、補助金等の受領者、調査・試験・研究等の受託者を対象に確認します。",
        provenance: "例 契約書、交付・貸付記録、終局受領者の記録、調査・報告の依頼書",
        facts: {
          inScope: "相手は第221条第2項の対象者に該当する（補助金、交付金、貸付金等の終局の受領者を含む）",
          requiredFact: "長が予算の執行の適正を期するため、その相手の状況を調査し、または報告を徴する",
        },
        assess: evaluator.assessScopedRequirement,
        outcomes: {
          satisfied: "入力上、第221条第2項による調査・報告徴収の条件に該当します。",
          unsatisfied: "入力上、第221条第2項に定める目的・内容の条件に該当しません。",
          unknown: "対象者または調査・報告徴収の目的と内容を確認してください。",
          "outside-scope": "入力上、第221条第2項の対象者に該当しません。",
        },
        followup: "契約・交付・貸付の関係を確認し、調査または報告を求める範囲を依頼書で確認してください。",
      });
    }
  }
  if (includes("322AC0000000067", "220", "2")) {
    createForm("budget-appropriation-transfer", "歳出予算の款間・項間流用を確認",
      "流用元と流用先の予算区分を確認し、項間流用の例外に当たるかを判定します。",
      "例 歳出予算書、予算の流用に関する定め、流用決裁書", (form) => {
        setControl(form, "kind", "流用元と流用先の関係", select([
          ["unknown", "未確認"], ["between-major", "異なる款"], ["between-minor", "同じ款の異なる項"], ["within-minor", "同じ項"],
        ]));
        setControl(form, "necessary", "予算の執行上、流用が必要である", select(factOptions));
        setControl(form, "authorized", "予算に当該流用の定めがあり、その定めに従っている", select(factOptions));
      }, (data, _rules, result) => {
        const { status } = evaluator.assessBudgetTransfer(data);
        const outcomes = {
          satisfied: "入力上、第220条第2項ただし書による項間流用の条件に該当します。",
          unsatisfied: data.kind === "between-major" ? "第220条第2項により、異なる款の間で流用できません。" : "入力上、項間流用の例外の条件に該当しません。",
          unknown: "流用元と流用先の区分、執行上の必要性、予算の定めを確認してください。",
          "outside-scope": "同じ項の中の変更は、この項が定める款間・項間流用の対象外です。自治体の財務規則等を確認してください。",
        };
        result.append(element("p", outcomes[status]));
        result.append(element("p", "ただし書に基づき流用した場合は、施行令第151条に基づく会計管理者への通知を確認してください。"));
      });
  }
  if (includes("322CO0000000016", "150", "1")) {
    createChecklistForm("budget-execution-planning-and-allocation", "予算執行計画と歳出予算配当の手続を確認",
      "例 財務規則、予算執行計画、歳出予算の配当記録",
      "自治体の長が定める予算執行手続を確認する",
      [["plan", "手続は計画的・効率的な執行に必要な計画を定めることを規定している"],
        ["allocation", "手続は定期または臨時に歳出予算を配当することを規定している"]],
      "規則等で手続を確認し、実際の配当と会計管理者への通知は配当・通知記録で確認してください。");
  }
  if (includes("322CO0000000016", "154", "2")) {
    createFactForm({
      id: "revenue-payment-notice-obligation", title: "歳入の納入通知が必要か確認",
      introduction: "地方自治法第231条と施行令第154条第2項に基づき、納入通知の要否を確認します。",
      provenance: "例 歳入簿、収入の根拠資料、調定記録",
      facts: {
        trigger: "自治体の歳入を収入する",
        exception: "地方交付税、地方譲与税、補助金、地方債、滞納処分費その他その性質上納入通知を必要としない歳入に該当する",
      },
      assess: evaluator.assessDutyUnlessExcepted,
      outcomes: {
        satisfied: "入力上、納入義務者に対して納入通知が必要です。",
        "outside-scope": "入力上、自治体の歳入を収入する場合に該当しません。",
        "exception-applies": "入力上、施行令第154条第2項により納入通知が不要な歳入に該当します。",
        unknown: "収入する歳入の種類と、通知を必要としない歳入に該当するかを確認してください。",
      },
      followup: "歳入の根拠資料や調定記録で、科目だけでなく収入の性質と納入義務者を確認してください。",
    });
  }
  if (includes("322CO0000000016", "154", "3")) {
    const noticeFields = [
      ["fiscalYear", "所属年度"], ["revenueAccount", "歳入科目"], ["amount", "納入すべき金額"],
      ["dueDate", "納期限"], ["paymentPlace", "納入場所"], ["grounds", "納入の請求の事由"],
    ];
    createForm("revenue-payment-notice-method", "納入通知の方法と必要記載事項を確認",
      "通知が必要な場合に、納入通知書を用いる原則、通知書の6事項、書面による通知の例外を確認します。",
      "例 納入通知書の控え、課金の根拠資料、口頭・掲示等で通知した記録", (form) => {
        setControl(form, "trigger", "第154条第2項により納入通知が必要な歳入である", select(factOptions));
        setControl(form, "exception", "歳入の性質上、納入通知書によることが難しい", select(factOptions));
        for (const [name, label] of noticeFields) setControl(form, name, `納入通知書に「${label}」を記載した`, select(factOptions));
      }, (data, _rules, result) => {
        const { status } = evaluator.assessDutyUnlessExcepted(data);
        const outcomes = {
          satisfied: "入力上、6事項を記載した納入通知書で通知する必要があります。",
          "outside-scope": "入力上、第154条第2項の納入通知が必要な場合に該当しません。",
          "exception-applies": "入力上、ただし書により、口頭、掲示その他の方法で通知できます。",
          unknown: "納入通知の要否と、通知書によることが難しい事情を確認してください。",
        };
        result.append(element("p", outcomes[status]));
        if (status === "satisfied") {
          const labels = { satisfied: "記載を確認済み", unsatisfied: "未記載", unknown: "要確認" };
          const list = element("ul");
          for (const [name, label] of noticeFields) {
            const field = evaluator.assessScopedRequirement({ inScope: "satisfied", requiredFact: data[name] });
            list.append(element("li", `${label} — ${labels[field.status]}`));
          }
          result.append(list);
        }
      });
  }
  if (includes("322CO0000000016", "154", "1")) {
    createChecklistForm("revenue-assessment-review", "歳入の調定前の調査を確認",
      "例 調定決裁、歳入簿、算定資料、契約書・徴収の根拠規定", "自治体の歳入を調定する",
      [["fiscalYear", "所属年度を調査した"], ["revenueAccount", "歳入科目を調査した"],
        ["amount", "納入すべき金額を調査した"], ["payer", "納入義務者を調査した"],
        ["legalCompliance", "法令または契約に違反する事実の有無を調査した"]],
      "事実に誤りや違反が見つかった場合は、調定の前に調査結果と処理内容を確認してください。");
  }
  if (includes("322CO0000000016", "156", "3")) {
    createChecklistForm("revenue-security-nonpayment-notice", "証券が支払われなかった場合の通知を確認",
      "例 証券、支払拒絶の記録、通知書の控え、通知の発出記録",
      "歳入の納付に使われた証券を提示期間内または有効期間内に提示して支払を請求し、拒絶された",
      [["writtenNotice", "納付した者に速やかに書面で通知した"],
        ["nonpayment", "証券について支払がなかった旨を記載した"],
        ["return", "本人の請求により証券を還付する旨を記載した"]],
      "上の通知対象に該当するとき、地方自治法第231条の2第4項により、当該歳入ははじめから納付がなかったものとみなされます。");
  }
  if (includes("322CO0000000016", "157", "1") || includes("322CO0000000016", "157", "2")) {
    createForm("revenue-security-collection-entrustment", "証券の取立て・納付を受託できる条件と取立費用を確認",
      "指定金融機関のない市町村が、納入義務者から証券を受けて取立て・納付を受託する場合を確認します。",
      "例 金融機関の指定状況、委託の申出、証券、費用明細・受領記録", (form) => {
        setControl(form, "inScope", "指定金融機関のない市町村の歳入であり、証紙による収入ではない", select(factOptions));
        setControl(form, "requiredFact", "納入義務者が取り立てて納付するよう申し出た証券が第156条第1項の要件を満たす", select(factOptions));
        setControl(form, "feeApplies", "当該証券の取立てに費用がかかる", select(factOptions));
        setControl(form, "feeProvided", "委託しようとする者に取立費用と同額をあわせて提供させた", select(factOptions));
      }, (data, _rules, result) => {
        const eligibility = evaluator.assessScopedRequirement(data);
        const outcomes = {
          satisfied: "入力上、証券の取立て・納付を受託する条件に該当します。",
          unsatisfied: "入力上、委託対象の証券の条件に該当しません。",
          "outside-scope": "入力上、第231条の2第5項の対象に該当しません。",
          unknown: "市町村・歳入・証券の要件を確認してください。",
        };
        result.append(element("p", outcomes[eligibility.status]));
        if (eligibility.status === "satisfied") {
          const fee = evaluator.assessScopedRequirement({ inScope: data.feeApplies, requiredFact: data.feeProvided });
          const feeOutcomes = {
            satisfied: "取立費用に相当する金額の提供を確認済みです。",
            unsatisfied: "取立費用に相当する金額をあわせて提供させる必要があります。",
            "outside-scope": "入力上、取立費用はかからないため、費用相当額の提供は不要です。",
            unknown: "取立費用の有無と費用相当額の提供を確認してください。",
          };
          result.append(element("p", feeOutcomes[fee.status]));
        }
      });
  }
  if (includes("322CO0000000016", "158", "1", "1") || includes("322CO0000000016", "158", "1", "2")) {
    createFactForm({
      id: "designated-payment-provider-qualifications",
      title: "指定納付受託者・納付事務の再委託先の要件を確認",
      introduction: "施行令第158条により指定納付受託者と納付事務の再委託先に共通する要件を確認します。",
      provenance: "例 財務資料、納付事務の体制と実績、信用審査資料",
      facts: { capital: "納付事務を適切・確実に遂行できる財産的基礎がある", experience: "人的構成等に照らし、納付事務を適切・確実に遂行できる知識・経験がある", credit: "十分な社会的信用がある" },
      assess: evaluator.assessPaymentProvider,
      outcomes: {
        satisfied: "入力上、施行令第158条の全要件を満たしています。",
        unsatisfied: "入力上、施行令第158条の要件を満たしていません。",
        unknown: "財産的基礎、知識・経験、社会的信用のうち未確認の事項を確認してください。",
      },
      followup: "指定手続や再委託の範囲は、地方自治法と総務省令の関係規定、指定・委託の記録で確認してください。",
    });
  }
  if (includes("322AC0000000067", "231_2_3", "2")) {
    createChecklistForm("designated-payment-provider-publication", "指定納付受託者の指定時の告示を確認",
      "例 指定決裁、告示原文、地方自治法施行規則", "自治体の長が指定納付受託者を指定した",
      [["name", "指定納付受託者の名称を告示した"],
        ["address", "住所または事務所の所在地を告示した"],
        ["revenues", "納付事務の対象となる歳入等を告示した"],
        ["ordinance", "適用版の地方自治法施行規則で定める事項を告示した"]],
      "地方自治法施行規則第12条の2の14第1項にある指定日の告示も、案件の適用版で確認してください。");
  }
  if (includes("322AC0000000067", "231_2_3", "3") || includes("322AC0000000067", "231_2_3", "4")) {
    createForm("designated-payment-provider-change", "指定納付受託者の変更届と告示を確認",
      "変更を予定した受託者の事前届出と、届出を受けた自治体の長の告示を確認します。",
      "例 変更届、受領記録、告示原文", (form) => {
        setControl(form, "changePlanned", "指定納付受託者が名称・住所・事務所所在地の変更を予定した", select(factOptions));
        setControl(form, "filed", "適用される施行規則に沿い、長が定める日までに長に届出書を提出した", select(factOptions));
        setControl(form, "filingReceived", "長が第231条の2の3第3項に基づく届出を受けた", select(factOptions));
        setControl(form, "published", "長が届出事項を告示した", select(factOptions));
      }, (data, _rules, result) => {
        const labels = { satisfied: "確認済み", unsatisfied: "条件を満たしていません", unknown: "要確認", "outside-scope": "対象外" };
        const filing = evaluator.assessScopedRequirement({ inScope: data.changePlanned, requiredFact: data.filed });
        const publication = evaluator.assessScopedRequirement({ inScope: data.filingReceived, requiredFact: data.published });
        result.append(element("p", `受託者の事前届出 — ${labels[filing.status]}`),
          element("p", `自治体の長による告示 — ${labels[publication.status]}`),
          element("p", "届出書の提出期限は、適用版の地方自治法施行規則第12条の2の15と長が定めた日を確認してください。"));
      });
  }
  if (includes("322AC0000000067", "231_2_5", "1") && includes("322AC0000000067", "231_2_5", "3")) {
    createForm("designated-payment-remittance-and-deemed-date", "指定納付受託者の納付期限とみなし納付日を確認",
      "自治体が指定した日までに納付した場合、委託を受けた日を納付日とみなします。",
      "例 受託記録、自治体が指定した日の記録、納付・収納記録", (form) => {
        setControl(form, "inScope", "指定納付受託者が地方自治法第231条の2の2に基づく委託を受けた", select(factOptions));
        field(form, "entrustedDate", "委託を受けた日", "date");
        field(form, "dueDate", "自治体が指定した納付期限", "date");
        field(form, "settledDate", "指定納付受託者が実際に納付した日", "date");
      }, (data, _rules, result) => {
        const check = evaluator.assessDesignatedRemittance(data);
        const outcomes = {
          satisfied: `入力上、期限内です。みなし納付日は ${check.deemedDate} です。`,
          unsatisfied: "入力上、指定された納付期限を過ぎており、第231条の2の5第3項のみなし納付の条件に該当しません。",
          unknown: "委託の有無、受託日、指定された納付期限および実際の納付日を確認してください。",
          "outside-scope": "入力上、指定納付受託者が委託を受けた場合に該当しません。",
          "invalid-date": "納付期限または実際の納付日が受託日より前です。日付の記録を確認してください。",
        };
        result.append(element("p", outcomes[check.status]));
      });
  }
  if (includes("322AC0000000067", "231_2_6", "1")) {
    createChecklistForm("designated-payment-recordkeeping", "指定納付受託者の帳簿義務を確認",
      "例 帳簿、記載・保存記録、地方自治法施行規則", "指定納付受託者の納付事務である",
      [["maintained", "帳簿を備え付けている"],
        ["recorded", "納付事務に関する所定の事項を記載している"],
        ["retained", "所定の期間にわたり帳簿を保存している"]],
      "記載事項や保存期間は、案件の適用版の地方自治法施行規則で確認してください。");
  }
  if (includes("322AC0000000067", "231_2_6", "2")) {
    createFactForm({
      id: "designated-payment-oversight-powers",
      title: "指定納付受託者への報告要求・立入検査等の条件を確認",
      introduction: "報告要求、職員による立入検査、関係者への質問について、予定する行為の目的と範囲を確認します。",
      provenance: "例 監督の起案、報告要求書、立入検査計画",
      facts: { inScope: "自治体の長が同条で定める規定を施行するため、当該受託者について必要と認めた", requiredFact: "行為とその範囲が必要な限度内であり、立入検査等のときは事務所・検査対象・質問相手も同条第3項の範囲内である" },
      assess: evaluator.assessScopedRequirement,
      outcomes: {
        satisfied: "入力上、第231条の2の6の目的・範囲の条件を満たしています。",
        unsatisfied: "入力上、第231条の2の6の必要な範囲の条件を満たしていません。",
        "outside-scope": "入力上、第231条の2の6による監督の前提に該当しません。",
        unknown: "監督の法定目的、必要性、予定する行為と範囲を確認してください。",
      },
      followup: "報告の求め方は適用版の地方自治法施行規則で確認してください。立入検査等については法律の第5項も確認してください。",
    });
  }
  if (includes("322AC0000000067", "231_2_6", "4")) {
    createForm("designated-payment-inspector-identification", "立入検査時の職員証明書の携帯・提示を確認",
      "携帯義務と、関係者の請求があったときの提示義務を個別に確認します。",
      "例 身分証明書、職員の派遣記録、検査記録", (form) => {
        setControl(form, "inScope", "職員が第231条の2の6第3項の立入検査を行う", select(factOptions));
        setControl(form, "carried", "職員が身分を示す証明書を携帯した", select(factOptions));
        setControl(form, "requested", "関係者が証明書の提示を求めた", select(factOptions));
        setControl(form, "presented", "職員が証明書を提示した", select(factOptions));
      }, (data, _rules, result) => {
        const labels = { satisfied: "確認済み", unsatisfied: "条件を満たしていません", unknown: "要確認", "outside-scope": "対象外" };
        const carried = evaluator.assessScopedRequirement({ inScope: data.inScope, requiredFact: data.carried });
        const requested = evaluator.assessScopedRequirement({ inScope: data.inScope, requiredFact: data.requested });
        const presentationScope = requested.status === "outside-scope" ? "unsatisfied" : requested.status;
        const presented = evaluator.assessScopedRequirement({ inScope: presentationScope, requiredFact: data.presented });
        result.append(element("p", `証明書の携帯 — ${labels[carried.status]}`),
          element("p", `請求があった場合の提示 — ${labels[presented.status]}`));
      });
  }
  if (includes("322AC0000000067", "231_2_7", "1")) {
    createForm("designated-payment-designation-cancellation", "指定取消しの事由と取消し後の告示を確認",
      "指定取消しの事由と、長が指定を取り消した場合の告示を確認します。",
      "例 資格審査、報告・帳簿・検査の記録、取消決裁、告示原文", (form) => {
        setControl(form, "inScope", "対象は指定納付受託者である", select(factOptions));
        setControl(form, "eligibility", "指定の前提となる政令の要件を満たさなくなった", select(factOptions));
        setControl(form, "report", "法定の報告をしなかった、または虚偽の報告をした", select(factOptions));
        setControl(form, "records", "法定の帳簿の備付け・記載・保存に違反した、または虚偽を記載した", select(factOptions));
        setControl(form, "inspection", "法定の立入り・検査を拒み、妨げ、もしくは忌避した、または質問に陳述せず、もしくは虚偽の陳述をした", select(factOptions));
        setControl(form, "cancelled", "長が同条に基づいて指定を取り消した", select(factOptions));
        setControl(form, "published", "長が指定を取り消した旨を告示した", select(factOptions));
      }, (data, _rules, result) => {
        const ground = evaluator.assessCancellationGround(data);
        const cancellation = evaluator.assessScopedRequirement({ inScope: data.inScope, requiredFact: ground.status });
        const publication = evaluator.assessScopedRequirement({ inScope: data.cancelled, requiredFact: data.published });
        const grounds = { satisfied: "指定取消しの事由に該当します", unsatisfied: "指定取消しの事由に該当しません", unknown: "取消し事由に未確認の事項があります", "outside-scope": "指定取消しの対象外です" };
        const labels = { satisfied: "確認済み", unsatisfied: "条件を満たしていません", unknown: "要確認", "outside-scope": "対象外" };
        result.append(element("p", `入力上、${grounds[cancellation.status]}。`),
          element("p", `長による取消し後の告示 — ${labels[publication.status]}`),
          element("p", "取消しの手続と受託者本人への通知は、適用版の地方自治法施行規則で確認してください。"));
      });
  }
  if (includes("322CO0000000016", "167_2", "1", "8")) {
    createFactForm({
      id: "discretionary-contract-no-bid-terms", title: "入札者・落札者がいない場合の随意契約の条件を確認",
      introduction: "第167条の2第1項第8号の二つの事由と、第2項の条件変更の制限を確認します。",
      provenance: "例 入札・再度入札の結果、予定価格調書、当初条件と契約案",
      facts: {
        noBidder: "競争入札に付したが入札者がいなかった",
        noWinnerOnRebid: "再度の入札に付したが落札者がいなかった",
        originalPrice: "最初の競争入札で定めた予定価格を変更していない",
        otherTerms: "最初の競争入札の条件の変更はないか、変更は契約保証金・履行期限に限られる",
      },
      assess: evaluator.assessNoBidContract,
      outcomes: {
        satisfied: "入力上、第8号の事由と第2項の条件を満たしています。",
        unsatisfied: "入力上、第8号の事由または第2項の条件を満たしていません。",
        unknown: "入札結果、予定価格、条件の変更内容を確認してください。",
      },
      followup: "価格・金額を分割して契約する場合は、施行令第167条の2第4項の条件も確認してください。",
    });
  }
  if (includes("322CO0000000016", "167_2", "1", "9")) {
    createForm("discretionary-contract-award-declined-terms", "落札者が契約を締結しない場合の随意契約を確認",
      "第167条の2第1項第9号と第3項に基づき、落札金額の制限と当初条件を確認します。",
      "例 落札記録、当初条件、契約締結に至らなかった経緯、契約案", (form) => {
        setControl(form, "declined", "落札者が契約を締結しなかった", select(factOptions));
        setControl(form, "direction", "契約の性質から確認した落札金額の制限", select([
          ["unknown", "未確認"], ["maximum", "落札金額が上限"], ["minimum", "落札金額が下限"],
        ]));
        yen(form, "limit", "落札金額（円）");
        yen(form, "estimate", "随意契約案の金額（円）");
        setControl(form, "otherTerms", "価格制限に加え、当初の条件は維持し、変更した条件は履行期限に限られる", select(factOptions));
      }, (data, _rules, result) => {
        const check = evaluator.assessDeclinedAwardContract(data);
        const outcomes = {
          satisfied: "入力上、第9号の事由、落札金額の制限と条件変更の制限を満たしています。",
          unsatisfied: "入力上、第9号の事由、落札金額の制限、条件変更の制限の少なくとも一つを満たしていません。",
          unknown: "契約締結に至らなかった事実、金額の制限の方向・金額・当初条件を確認してください。",
        };
        result.append(element("p", outcomes[check.status]));
      });
  }
  const procurementForms = [
    ["discretionary-contract-welfare-goods", "3", "福祉関係施設等が製作した物品の買入れ", "例 施設の根拠・認定資料、製作記録、契約規則・調達決裁",
      "買入れについて第3号が列挙する施設等に該当し、該当する類型で必要な認定を受けている",
      "相手方の施設等が製作した物品を当該施設等から買い入れる"],
    ["discretionary-contract-welfare-services", "3", "障害福祉関係施設・シルバー人材センター等からの役務", "例 施設・団体の根拠と認定資料、業務仕様、契約規則・調達決裁",
      "役務について第3号が列挙する障害福祉関係施設・シルバー人材センター等に該当し、必要に応じ認定を受けている",
      "第3号の当該類型により、その相手方から役務の提供を受ける"],
    ["discretionary-contract-family-or-training-services", "3", "母子・父子福祉団体等または認定就労訓練施設からの役務", "例 団体・施設の資格・認定資料、従事者構成の確認記録、契約規則・調達決裁",
      "第3号所定の母子・父子福祉団体等または認定就労訓練事業の施設に該当し、類型に応じて必要な認定を受けている",
      "役務を行う事業の従事者構成が、相手方の類型ごとに第3号の条件を満たしている"],
    ["discretionary-contract-innovative-offerings", "4", "認定事業者からの新商品・新役務の調達", "例 認定通知、製品・役務仕様、契約案、契約規則・調達決裁",
      "相手方が契約の種類に対応する新商品の生産または新役務の提供について長の認定を受けている",
      "認定の対象となる新商品の買入れ・借入れ、または認定の対象となる新役務の提供を受ける契約である"],
  ];
  const familyOrTraining = /母子|父子|就労訓練/u.test(query);
  const service = /役務|業務|シルバー人材/u.test(query);
  const goods = /物品|製作|商品|買[いう]|購入/u.test(query);
  const preferredProcurement = familyOrTraining && service ? "discretionary-contract-family-or-training-services"
    : goods && !service ? "discretionary-contract-welfare-goods"
    : service && !goods ? "discretionary-contract-welfare-services" : null;
  for (const [id, item, title, provenance, supplier, subject] of procurementForms) {
    if (!includes("322CO0000000016", "167_2", "1", item) ||
      (item === "3" && preferredProcurement && id !== preferredProcurement)) continue;
    createFactForm({
      id, title: `${title}の条件を確認`,
      introduction: `施行令第167条の2第1項第${item}号の相手方、契約の内容、手続を確認します。`,
      provenance, facts: { supplier, subject, procedure: "対象自治体の規則で定める手続に従っている" },
      assess: evaluator.assessRecognizedProcurement,
      outcomes: {
        satisfied: `入力上、第${item}号の当該類型の条件を満たしています。`,
        unsatisfied: "入力上、相手方、契約の内容または手続の条件を満たしていません。",
        unknown: "相手方、契約の内容、自治体規則のうち未確認の要件があります。",
      },
      followup: (rules) => {
        const recognition = "認定が必要な類型では、案件の適用版の地方自治法施行規則と自治体の認定資料を確認してください。";
        if (!Object.hasOwn(rules, "includesEmploymentSelection")) return recognition;
        const edition = rules.includesEmploymentSelection ? "就労選択支援が列挙されています。" : "就労選択支援は列挙されていません。";
        return `選択した参照版の第3号では、${edition}${recognition}`;
      },
    });
  }
  if (includes("322AC0000000067", "233", "4")) {
    createChecklistForm("settlement-auditor-review-and-opinion", "決算の審査付議と監査委員の意見を確認",
      "例 決算書・添付書類、審査の付議文書、監査委員の合議記録・意見書",
      "地方自治法第233条に基づく決算手続である",
      [["review", "長が決算と所定の書類を監査委員の審査に付した"],
        ["opinion", "議会認定に付す決算に添える意見を監査委員が合議で決定した"]],
      "付議の対象書類と、意見が合議で決定された記録を確認してください。");
  }
  if (includes("322AC0000000067", "233", "3")) {
    createForm("settlement-recognition-timing", "議会の認定に決算を付す期限を確認",
      "次の通常予算を議する会議の日程と、実際に決算を認定に付した記録を照合します。",
      "例 通常予算を議する会議の日程、決算の提出記録、監査委員の意見書", (form) => {
        setControl(form, "inScope", "自治体の長が監査委員の審査に付した当該決算を議会の認定に付す", select(factOptions));
        setControl(form, "opinion", "監査委員の意見を添えた", select(factOptions));
        field(form, "meetingDate", "次の通常予算を議する会議の日", "date");
        field(form, "submittedDate", "決算を議会の認定に付した日", "date");
        setControl(form, "byMeeting", "両日が同じ場合、記録上、当該会議までに決算を認定に付した", select(factOptions));
      }, (data, _rules, result) => {
        const timing = evaluator.assessSettlementMeeting(data);
        const opinion = evaluator.assessScopedRequirement({ inScope: data.inScope, requiredFact: data.opinion });
        const labels = { satisfied: "確認済み", unsatisfied: "条件を満たしていません", unknown: "要確認", "outside-scope": "対象外" };
        result.append(element("p", `会議までに認定に付した — ${labels[timing.status]}`),
          element("p", `監査委員の意見を添えた — ${labels[opinion.status]}`));
      });
  }
  const settlementAttachments = [["details", "歳入歳出決算事項別明細書を添えた"],
    ["actualBalance", "実質収支に関する調書を添えた"], ["assets", "財産に関する調書を添えた"]];
  if (includes("322AC0000000067", "233", "1")) {
    createChecklistForm("settlement-submission-to-chief", "決算の長への提出期限と書類を確認",
      "例 出納閉鎖記録、決算書・証書類、長への提出記録", "会計管理者が当該会計年度の決算を長に提出する",
      [["prepared", "歳入歳出予算について決算を調製した"],
        ["timely", "出納の閉鎖後3か月以内に長に提出した"], ["vouchers", "証書類を添えた"], ...settlementAttachments],
      "期限と提出日は閉鎖・提出記録から確認し、様式は施行令第166条第3項と適用版の総務省令で確認してください。");
  }
  if (includes("322AC0000000067", "233", "5")) {
    createChecklistForm("settlement-submission-to-assembly", "決算を議会の認定に付す際の提出内容を確認",
      "例 決算書、監査委員の意見、主要施策の成果説明書、議会提出記録", "自治体の長が決算を議会の認定に付す",
      [["opinion", "監査委員の審査に付した決算に監査委員の意見を添えた"],
        ["results", "主要な施策の成果を説明する書類を添えた"], ...settlementAttachments],
      "議会に認定を求める時期と提出書類は、議会日程・提出記録と照合してください。");
  }
  if (includes("322AC0000000067", "233", "7")) {
    createChecklistForm("settlement-rejection-measures-disclosure", "決算認定の否決後に講じた措置の報告・公表を確認",
      "例 議決記録、措置の決裁・実施記録、議会への報告書、公表資料",
      "認定議案が否決され、長が議決を踏まえて必要と認める措置を講じた",
      [["reported", "措置の内容を速やかに議会へ報告した"], ["published", "措置の内容を速やかに公表した"]],
      "対象となる措置と、報告・公表の内容および時期を記録で確認してください。");
  }
  if (includes("322AC0000000067", "232_4", "2")) {
    createChecklistForm("expenditure-before-payment-review", "会計管理者の支出前の確認を照合",
      "例 支出命令書、支出負担行為の決裁、予算書、検査記録・請求書",
      "会計管理者が当該支出を行う",
      [["order", "長による政令に従った支出命令がある"],
        ["compliance", "会計管理者が支出負担行為は法令・予算に違反していないと確認した"],
        ["fixed", "会計管理者が債務の確定を確認した"]],
      "支出命令の時期と、会計管理者が実際に支出する前の確認をそれぞれ記録で確認してください。");
  }
  if (includes("322CO0000000016", "160_2", "1", "2")) {
    createForm("expenditure-order-debt-timing", "債務の確定時点と支出命令を確認",
      "債務確定以後の原則と、債務確定前の支出命令が認められる経費を確認します。",
      "例 支出命令書、契約書・単価資料、検査記録、財務規則", (form) => {
        for (const [name, label] of [
          ["fixed", "支出命令の時点で債務が確定していた"],
          ["utilities", "電気・ガス・水の供給を受ける契約による経費である"],
          ["telecom", "電気通信役務の提供を受ける契約による経費である"],
          ["kind", "物品の買入れ・借入れ、役務の提供、不動産の借入れの契約による経費である"],
          ["term", "契約は2か月以上にわたる"],
          ["price", "契約で単価または1か月当たりの対価を定めている"],
          ["regulation", "当該契約は自治体の規則で定めるものに該当する"],
        ]) setControl(form, name, label, select(factOptions));
      }, (data, _rules, result) => {
        const { status } = evaluator.assessPaymentOrderTiming(data);
        const messages = {
          satisfied: "入力上、施行令第160条の2の支出命令の時期の条件を満たしています。",
          unsatisfied: "入力上、債務確定前に支出命令を行える経費に該当しません。",
          unknown: "債務確定の時点と、債務確定前に命令できる経費に当たるかを確認してください。",
        };
        result.append(element("p", messages[status]),
          element("p", "実際の支出前には、地方自治法第232条の4第2項に基づく会計管理者の確認が必要です。"));
      });
  }
  for (const [article, lastListed, id, method] of [
    ["162", 5, "estimated-payment-expense-eligibility", "概算払"],
    ["163", 7, "advance-payment-expense-eligibility", "前金払"],
  ]) {
    if (!includes("322CO0000000016", article, "1")) continue;
    createForm(id, `${method}の対象経費を確認`,
      "政令に列挙された経費と、自治体の規則で定める経費の条件を照合します。",
      "例 費目・相手方の根拠資料、契約書、財務規則、支出決裁", (form) => {
        setControl(form, "listed", `案件の適用版の第${article}条第1号から第${lastListed}号までのいずれかの経費に該当する`, select(factOptions));
        setControl(form, "disruption", `経費の性質上、${method}をしないと事務の取扱いに支障がある`, select(factOptions));
        setControl(form, "regulated", "対象自治体の規則で当該経費を対象と定めている", select(factOptions));
      }, (data, rules, result) => {
        const { status } = evaluator.assessAuthorizedPaymentExpense(data);
        const outcomes = {
          satisfied: `入力上、第${article}条の${method}の対象経費に該当します。`,
          unsatisfied: `入力上、第${article}条の${method}の対象経費に該当しません。`,
          unknown: "列挙された経費への該当性、事務への支障、自治体規則の定めを確認してください。",
        };
        result.append(element("p", outcomes[status]), element("p", "選択した参照版の列挙経費"));
        const listed = element("ul");
        for (const { item, text } of rules.listedExpenses) listed.append(element("li", `第${item}号 ${text}`));
        result.append(listed);
      });
  }
  if (includes("322CO0000000016", "165_5", "1") || includes("322CO0000000016", "165_5", "2")) {
    createForm("issued-check-carry-and-revenue", "未払い小切手の資金整理を確認",
      "翌年度5月31日までの支払状況と、繰越後に振出日から1年が経過した時点の支払状況を分けて確認します。",
      "例 小切手振出簿、金融機関の支払記録、決算・繰越整理記録", (form) => {
        setControl(form, "unpaidAtClose", "振出済みの小切手が翌年度5月31日までに支払われていない", select(factOptions));
        setControl(form, "carried", "未払い相当の資金を決算上の剰余金に含めず繰越整理した", select(factOptions));
        setControl(form, "unpaidAfterYear", "繰越整理した資金が振出日から1年経過しても未払いである", select(factOptions));
        setControl(form, "recognized", "未払い相当額を振出日から1年経過した日の属する年度の歳入に組み入れた", select(factOptions));
      }, (data, _rules, result) => {
        const labels = { satisfied: "確認済み", unsatisfied: "条件を満たしていません", unknown: "要確認", "outside-scope": "対象外" };
        const carry = evaluator.assessScopedRequirement({ inScope: data.unpaidAtClose, requiredFact: data.carried });
        const revenue = evaluator.assessScopedRequirement({ inScope: data.unpaidAfterYear, requiredFact: data.recognized });
        result.append(element("p", `繰越整理 — ${labels[carry.status]}`),
          element("p", `歳入への組入れ — ${labels[revenue.status]}`));
      });
  }
  if (includes("322CO0000000016", "165_5", "3")) {
    createChecklistForm("remote-payment-cancellation", "隔地払の未払い資金の送金取消しと歳入納付を確認",
      "例 資金交付書、送金・取消記録、収納記録",
      "第165条第1項により交付された資金について、交付日から1年経過しても支払われていない額がある",
      [["cancelled", "指定金融機関または指定代理金融機関が未払い相当額の送金を取り消した"],
        ["revenue", "取り消した日の属する年度の歳入に納付した"]],
      "資金交付日と未払い額、取消日、収納した年度を確認してください。");
  }
  if (includes("322CO0000000016", "165_4", "1")) {
    createForm("check-redemption-request", "所持人からの小切手の償還請求を確認",
      "請求を受けたときの調査と、償還すべきと認めたときの償還をそれぞれ確認します。",
      "例 償還請求書、小切手・振出記録、調査と償還の記録", (form) => {
        setControl(form, "request", "会計管理者が小切手の所持人から償還の請求を受けた", select(factOptions));
        setControl(form, "investigated", "会計管理者が償還請求を調査した", select(factOptions));
        setControl(form, "eligible", "その請求について会計管理者が償還すべきと認めた", select(factOptions));
        setControl(form, "redeemed", "会計管理者が当該小切手を償還した", select(factOptions));
      }, (data, _rules, result) => {
        const labels = { satisfied: "確認済み", unsatisfied: "条件を満たしていません", unknown: "要確認", "outside-scope": "対象外" };
        const review = evaluator.assessScopedRequirement({ inScope: data.request, requiredFact: data.investigated });
        const redemption = evaluator.assessScopedRequirement({ inScope: data.eligible, requiredFact: data.redeemed });
        result.append(element("p", `所持人からの請求の調査 — ${labels[review.status]}`),
          element("p", `償還すべきと認めた場合の償還 — ${labels[redemption.status]}`));
      });
  }
  if (includes("322CO0000000016", "165_3", "1")) {
    createForm("check-issue-details-and-notice", "小切手・公金振替書の記載と振出通知を確認",
      "小切手と公金振替書の記載事項、および小切手を振り出した場合の通知を確認します。",
      "例 小切手控え、公金振替書、長の定め、金融機関への通知記録", (form) => {
        setControl(form, "inScope", "第232条の6第1項本文の小切手または公金振替書である", select(factOptions));
        setControl(form, "details", "会計ごとに支払金額・会計年度・番号・その他の必要事項を記載した", select(factOptions));
        setControl(form, "payee", "受取人氏名を記載したか、長が特に定める場合に当たらず氏名を省略できる", select(factOptions));
        setControl(form, "issued", "会計管理者が小切手を振り出した", select(factOptions));
        setControl(form, "notified", "振出しを指定金融機関または指定代理金融機関へ通知した", select(factOptions));
      }, (data, _rules, result) => {
        const labels = { satisfied: "確認済み", unsatisfied: "条件を満たしていません", unknown: "要確認", "outside-scope": "対象外" };
        for (const [label, inScope, requiredFact] of [
          ["会計ごとの記載事項", data.inScope, data.details],
          ["受取人氏名", data.inScope, data.payee],
          ["小切手の振出通知", data.issued, data.notified],
        ]) {
          const check = evaluator.assessScopedRequirement({ inScope, requiredFact });
          result.append(element("p", `${label} — ${labels[check.status]}`));
        }
      });
  }
  for (const [article, id, title, scope, listed, disruption, regulated] of [
    ["161", "cash-advance-expense-eligibility", "職員が現金で支払うための資金前渡を確認",
      "当該自治体の職員をして現金で支払わせるため、その職員に資金を前渡する",
      "第161条第1項第1号から第16号までに列挙された経費に該当する",
      "経費の性質上、現金で支払わせないと事務の取扱いに支障がある",
      "対象自治体の規則が当該経費を定めている"],
    ["164", "offset-payment-expenses-and-receipts", "繰替払の費目と収入源の組合せを確認",
      "会計管理者または第164条所定の金融機関に、その者が収納した現金を繰り替えて使わせる",
      "費目と現金の収入源の両方が、第164条第1号から第4号までの同じ号の組合せに該当する",
      "経費の性質上、繰替使用をしないと事務の取扱いに支障がある",
      "当該費目と収入金の両方が、対象自治体の規則で定める組合せに該当する"],
  ]) {
    if (!includes("322CO0000000016", article, "1") || !includes("322CO0000000016", article, "1", article === "161" ? "17" : "5")) continue;
    createFactForm({
      id, title, introduction: "政令に列挙された場合と、自治体規則で定める場合の条件を確認します。",
      provenance: "例 費目と支払方法の根拠資料、収納記録、決裁、財務規則",
      facts: { inScope: scope, listed, disruption, regulated },
      assess: (data) => {
        const eligibility = evaluator.assessAuthorizedPaymentExpense(data);
        const check = evaluator.assessScopedRequirement({ inScope: data.inScope, requiredFact: eligibility.status });
        return { status: check.status, missing: data.inScope === "unknown" ? ["inScope"] : eligibility.missing };
      },
      outcomes: {
        satisfied: "入力上、列挙または自治体規則に基づく条件に該当します。",
        unsatisfied: "入力上、列挙または自治体規則に基づく条件に該当しません。",
        unknown: "支払の前提、該当する費目、自治体規則の定めを確認してください。",
        "outside-scope": "入力上、この条項で扱う支払の前提に該当しません。",
      },
      followup: "根拠条項に記載された費目と支払・収納記録を照合してください。",
    });
  }
  if (includes("322AC0000000067", "239", "2") && includes("322CO0000000016", "170_2", "1", "1")) {
    createFactForm({
      id: "goods-officer-transfer-exception", title: "物品担当職員の譲受け制限と例外を確認",
      introduction: "職員が取り扱う物品を自治体から譲り受ける場合の制限と、施行令の例外を確認します。",
      provenance: "例 事務分掌、物品台帳、価格の根拠、長の指定と不用決定・売払いの記録",
      facts: {
        trigger: "物品事務に従事する職員が、自ら取り扱う物品を自治体から譲り受ける",
        fixedPrice: "証紙その他、法令によって価格が一定している物品である",
        saleOrSurplus: "売払いを目的とする物品、または不用の決定をした物品である",
        designated: "当該物品は自治体の長が指定したものである",
      },
      assess: evaluator.assessGoodsTransferException,
      outcomes: {
        satisfied: "入力上、地方自治法第239条第2項により、当該職員は物品を譲り受けられません。",
        "exception-applies": "入力上、施行令第170条の2の譲受け制限の例外に該当します。",
        "outside-scope": "入力上、当該職員と物品の関係は第239条第2項の対象に該当しません。",
        unknown: "職員と物品の関係、価格の根拠、売払い・不用の決定と長の指定のうち未確認の事項を確認してください。",
      },
      followup: "例外に該当する場合に必要な手続は自治体の規則で確認してください。",
    });
  }
  for (const [number, id, title, provenance, structure, party] of [
    ["1", "administrative-land-permanent-structure-lease", "堅固な工作物の所有者等への土地の貸付け", "例 設計・配置図、所有関係資料、相手方の審査記録",
      "鉄骨造・コンクリート造・石造・れんが造等の土地に定着する工作物で、土地の供用の目的を効果的に達成することに資すると認められる",
      "相手方は自治体以外の所有者または所有予定者で、自治体と一棟を区分所有する場合に当たらず、管理上適当と自治体が認めている"],
    ["2", "administrative-land-shared-building-lease", "行政財産の土地上の一棟を区分所有する場合の貸付け", "例 土地・建物の図面、設立・指定・出資の資料、契約案",
      "自治体と相手方が行政財産の土地の上の一棟の建物を区分して所有するために貸し付ける",
      "相手方は国、他の地方公共団体、または施行令第169条の2が定める法人である"],
    ["3", "administrative-land-adjacent-shared-building-lease", "隣接地をまたぐ一棟を区分所有する場合の貸付け", "例 土地・建物の配置図、区分所有の計画、相手方の審査記録",
      "行政財産の土地とその隣接地にまたがる一棟の建物を自治体と外部の者が区分所有するために貸し付ける",
      "建物の行政財産部分を管理する自治体が、相手方を管理上適当と認めている"],
    ["5", "administrative-land-superficies", "鉄道・道路等のための地上権設定", "例 財産台帳、施設計画、事業認可資料、地上権設定案",
      "相手方の経営する鉄道・道路、または施行令第169条の4第2項所定の施設に土地を供する",
      "相手方が国、他の地方公共団体、または施行令第169条の4第1項所定の法人である"],
    ["6", "administrative-land-easement", "電線路等のための地役権設定", "例 財産台帳、設備配置図、電気事業者の資格資料、地役権設定案",
      "相手方の使用する電線路、または施行令第169条の5第2項所定の電線路の附属設備に土地を供する",
      "相手方が国、他の地方公共団体、または施行令第169条の5第1項所定の電気事業者である"],
  ]) {
    if (!includes("322AC0000000067", "238_4", "2", number)) continue;
    if (number === "2" && includes("322AC0000000067", "238_4", "3")) continue;
    const action = { "5": "地上権設定", "6": "地役権設定" }[number] ?? "貸付け";
    createFactForm({
      id, title, introduction: `地方自治法第238条の4第2項本文と第${number}号の条件を確認します。`,
      provenance,
      facts: { land: "対象は行政財産である土地である", purpose: `${action}は行政財産の用途または目的を妨げない`, structure, party },
      assess: evaluator.assessAdministrativeLandUse,
      outcomes: {
        satisfied: `入力上、第${number}号による${action}の条件に該当します。`,
        unsatisfied: `入力上、第${number}号による${action}の条件に該当しません。`,
        unknown: "土地、用途・目的、対象の建物・施設、相手方のうち未確認の要件があります。",
      },
      followup: (rules) => {
        const note = "対象範囲、配置図、相手方の資格や審査結果を契約案と照合してください。";
        if (number !== "5") return note;
        const listed = rules.includesRecognizedTowerProvider ? "列挙されています。" : "列挙されていません。";
        return `選択した参照版の施行令第169条の4第1項第6号に、認定鉄塔等提供事業者は${listed}${note}`;
      },
    });
  }
  if (includes("322AC0000000067", "238_4", "9")) {
    createFactForm({
      id: "administrative-property-permit-revocation", title: "行政財産の使用許可を取り消す条件を確認",
      introduction: "公用・公共用に供する必要が生じた場合と、許可条件への違反が認められた場合を確認します。",
      provenance: "例 使用許可書、利用計画、条件違反の記録、取消しの決裁資料",
      facts: {
        inScope: "第238条の4第7項の使用許可について、権限のある自治体の長または委員会が取消しを検討する",
        publicNeed: "当該行政財産を公用または公共用に供するため必要が生じた",
        violation: "使用許可の条件に違反する行為があると認めた",
      },
      assess: evaluator.assessAdministrativePermitRevocation,
      outcomes: {
        satisfied: "入力上、第238条の4第9項の取消し事由に該当します。",
        unsatisfied: "入力上、第238条の4第9項の取消し事由に該当しません。",
        unknown: "許可と権限、必要性または条件違反の事実について未確認の事項があります。",
        "outside-scope": "入力上、第238条の4第9項の取消しの対象に該当しません。",
      },
      followup: "許可の条件と取消し手続は、許可書、事実関係の記録および関係規程で確認してください。",
    });
  }
  if (includes("322AC0000000067", "238_5", "4") && includes("322AC0000000067", "238_5", "5")) {
    createForm("property-lease-public-need-and-compensation", "公用・公共用のための貸付契約の解除と補償を確認",
      "公共団体の公用・公共用の必要による解除と、解除により損失が生じた借受人の補償請求を個別に確認します。",
      "例 貸付契約、利用計画、解除通知、損失と補償請求の資料", (form) => {
        setControl(form, "lease", "貸付期間中の普通財産または第238条の4第5項により準用される行政財産の契約である", select(factOptions));
        setControl(form, "publicNeed", "国・地方公共団体その他の公共団体が公用・公共用に供するため必要を生じた", select(factOptions));
        setControl(form, "cancelled", "第238条の5第4項またはその準用により契約を解除した", select(factOptions));
        setControl(form, "loss", "借受人に解除によって生じた損失がある", select(factOptions));
      }, (data, _rules, result) => {
        const cancellation = evaluator.assessScopedRequirement({ inScope: data.lease, requiredFact: data.publicNeed });
        const compensation = evaluator.assessScopedRequirement({ inScope: data.cancelled, requiredFact: data.loss });
        const cancellationText = { satisfied: "長が契約を解除できる条件に該当します", unsatisfied: "公用・公共用による解除の条件に該当しません", unknown: "貸付契約と公用・公共用の必要性を確認してください", "outside-scope": "同項の契約解除の対象外です" };
        const compensationText = { satisfied: "借受人は解除で生じた損失の補償を求められます", unsatisfied: "入力上、解除による損失はありません", unknown: "解除の根拠と借受人の損失を確認してください", "outside-scope": "同項に基づく補償請求の対象外です" };
        result.append(element("p", `契約の解除　${cancellationText[cancellation.status]}。`),
          element("p", `借受人の補償請求　${compensationText[compensation.status]}。`));
      });
  }
  for (const [article, id, subject, filingScope] of [
    ["238_7", "administrative-property-use-appeal", "行政財産の使用", "第238条の4に基づく処分を長以外の機関が行った"],
    ["244_4", "public-facility-use-appeal", "公の施設を利用する権利に関する処分", "公の施設を利用する権利について、指定管理者を含む長以外の機関が処分を行った"],
    ["229", "revenue-appeal-authority", "分担金・使用料・加入金・手数料の徴収処分", "分担金・使用料・加入金・手数料の徴収処分を長以外の機関が行った"],
  ]) {
    if (!["1", "2", "3", "4", "5"].some((paragraph) => includes("322AC0000000067", article, paragraph))) continue;
    const steps = [
      ["filing", filingScope, "長に審査請求をした"],
      ["decision", `${subject}に関する審査請求を受け、不適法で却下する場合に当たらない`, "長が議会に諮問した上で裁決した"],
      ["opinion", "議会が第2項による諮問を受けた", "議会が諮問を受けた日から20日以内に意見を述べた"],
      ["report", "長が議会に諮問せず第2項の審査請求を却下した", "長が却下した旨を議会に報告した"],
    ];
    if (article === "229") {
      steps.push(["litigation", "第229条第2項の処分について出訴を検討している", "第229条第5項が定める審査請求に対する裁決を経た"]);
    }
    createForm(id, `${subject}に関する審査請求を確認`,
      "提出先、諮問と裁決、議会の意見、諮問せず却下した場合の報告を確認します。",
      "例 処分通知、審査請求書、諮問・議会意見、裁決書、議会報告の記録", (form) => {
        for (const [name, scope, action] of steps) {
          setControl(form, `${name}Scope`, scope, select(factOptions));
          setControl(form, name, action, select(factOptions));
        }
      }, (data, _rules, result) => {
        const labels = { satisfied: "確認済み", unsatisfied: "条件を満たしていません", unknown: "要確認", "outside-scope": "対象外" };
        const list = element("ul");
        for (const [name, , action] of steps) {
          const check = evaluator.assessScopedRequirement({ inScope: data[`${name}Scope`], requiredFact: data[name] });
          list.append(element("li", `${action} — ${labels[check.status]}`));
        }
        result.append(list, element("p", "20日以内かどうかは、諮問の受領日と議会の意見を記録で照合してください。"));
      });
  }
  if (includes("322CO0000000016", "165", "1") && !includes("322CO0000000016", "165_5", "3")) {
    createChecklistForm("remote-creditor-notice", "隔地払の送金手続と債権者への通知を確認",
      "例 支払場所の指定、資金交付書、債権者への通知記録",
      "金融機関を指定している自治体で、隔地の債権者への支払に必要なため隔地払を行う",
      [["place", "会計管理者が支払場所を指定した"],
        ["funds", "指定金融機関または指定代理金融機関に必要な資金を交付して送金手続をさせた"],
        ["notice", "債権者に送金手続をさせる旨を通知した"]],
      "送金の決裁と通知記録を確認してください。");
  }
  if (includes("322CO0000000016", "165", "2")) {
    createFactForm({
      id: "late-remote-payment", title: "隔地払の資金交付から1年経過後の支払を確認",
      introduction: "金融機関が支払えなくなる時点と、会計管理者による支払の条件を確認します。",
      provenance: "例 資金交付記録、債権者の請求書、支払記録",
      facts: { inScope: "第165条第1項により金融機関に資金が交付され、その日から1年を経過した", requiredFact: "債権者から会計管理者への支払請求があった" },
      assess: evaluator.assessScopedRequirement,
      outcomes: {
        satisfied: "金融機関は支払えず、入力上、会計管理者は債権者に支払う必要があります。",
        unsatisfied: "金融機関は支払えません。入力上、会計管理者への支払請求はありません。",
        unknown: "資金交付日、1年経過の有無、債権者からの支払請求の有無を確認してください。",
        "outside-scope": "入力上、第165条第2項の対象となる場合に該当しません。",
      },
      followup: "資金交付日と支払請求を記録で照合してください。送金取消しと歳入納付は第165条の5第3項を確認してください。",
    });
  }
  for (const [article, id, guarantee, scope] of [
    ["167_13", "nominated-bid-guarantee", "指名競争入札の入札保証金", "指名競争入札の参加予定者について、規則と指名通知を照合し、入札保証金の納付が必要と確認した"],
    ["167_7", "open-bid-guarantee", "入札保証金", "一般競争入札の参加予定者について、適用される規則と公告を確認し、入札保証金の納付が必要と確認した"],
    ["167_16", "contract-guarantee", "契約保証金", "契約を締結する相手方について、適用される規則と契約条件を確認し、契約保証金の納付が必要と確認した"],
  ]) {
    if (!includes("322CO0000000016", article, "1") && !includes("322CO0000000016", article, "2")) continue;
    if (article === "167_7" && (includes("322CO0000000016", "167_13", "1") ||
        includes("322AC0000000067", "234", "4"))) continue;
    createFactForm({
      id, title: `${guarantee}の納付を確認`,
      introduction: "自治体規則の率・額と案件への適用を確認し、納付または代替担保の記録と照合します。",
      provenance: "例 契約規則、入札公告・契約書案、納付記録・担保の受入記録",
      facts: { inScope: scope, requiredFact: "規則の率または額に応じて納付した、または国債・地方債その他長が確実と認める担保を提供した" },
      assess: evaluator.assessScopedRequirement,
      outcomes: {
        satisfied: "確認した資料に基づき、納付または代替担保の提供を確認できています。",
        unsatisfied: "入力上、規則に応じた納付も代替担保の提供も確認できていません。",
        unknown: "適用される率・額、納付の要否、納付または担保提供の記録を確認してください。",
        "outside-scope": "入力上、この確認の対象外です。規則の適用条項と対象外とした根拠を記録してください。",
      },
      followup: "率・額の算定基礎、納付免除の要件、担保の受入条件は案件に適用される規則・公告等で確認してください。",
    });
  }
  if (includes("322AC0000000067", "234", "4")) {
    createFactForm({
      id: "winning-bid-guarantee-forfeiture", title: "落札者の入札保証金の帰属を確認",
      introduction: "競争入札の落札者について、保証金の納付または代替担保の提供と、契約の締結状況を確認します。",
      provenance: "例 開札調書、納付記録・担保の受入記録、辞退書、契約締結記録",
      facts: {
        inScope: "競争入札の落札者が入札保証金を納付した、または政令に基づく代替担保を提供した",
        requiredFact: "落札者が契約を締結しないことを記録で確認した",
      },
      assess: evaluator.assessScopedRequirement,
      outcomes: {
        satisfied: "入力上、入札保証金または代替担保は自治体に帰属します。",
        unsatisfied: "入力上、契約を締結しないという帰属の条件に該当しません。",
        unknown: "落札者、納付または担保提供の事実、契約を締結しないことが確定したかを確認してください。",
        "outside-scope": "入力上、第234条第4項による保証金または代替担保の帰属の対象外です。",
      },
      followup: "締結手続が進行中の場合は、契約を締結しないことが確定したかを記録で確認してください。",
    });
  }
  if (includes("322AC0000000067", "211", "1")) {
    createForm("annual-budget-submission-deadline", "当初予算案の議会提出期限を確認",
      "自治体区分と対象年度から、年度開始の30日前または20日前を算出し、提出日と照合します。",
      "例 議会への提出記録、予算案の表紙", (form) => {
        field(form, "fiscalYear", "対象年度の開始年（西暦）", "text", "例 2027");
        setControl(form, "authority", "自治体区分", select([["", "選択してください"],
          ["prefecture-or-designated", "都道府県・指定都市"], ["other-city-town-village", "その他の市・町村"]]));
        field(form, "submittedDate", "議会への提出日", "date");
      }, (data, _rules, result) => {
        const check = evaluator.assessAnnualBudgetSubmission(data);
        if (check.deadline) result.append(element("p", `提出期限 ${check.deadline}（年度開始の${check.leadDays}日前）`));
        const outcomes = { satisfied: "入力上、期限内に提出しています。",
          unsatisfied: "入力した提出日は期限を過ぎています。",
          unknown: "対象年度、自治体区分、提出日のうち未確認の項目を照合してください。" };
        result.append(element("p", outcomes[check.status]));
        result.append(element("p", "年度開始前の議決は、提出日とは別に議決記録で確認してください。"));
      });
  }
  if (includes("322CO0000000016", "145", "2")) {
    createChecklistForm("continuing-expense-settlement", "継続費精算報告書の調製と議会報告を確認",
      "例 継続費の予算書・繰越計算書、継続費精算報告書、議会への提出記録",
      "継続費の継続年度が終了した（翌年度に繰り越した額があるときは、その繰越先年度が終了した）",
      [["prepared", "長が継続費精算報告書を調製した"],
        ["reported", "地方自治法第233条第5項の書類の提出に合わせて議会に報告した"]],
      "繰越の有無と最終年度を確認してください。様式は施行令第145条第3項と適用版の総務省令を確認してください。");
  }
  if (includes("322AC0000000067", "241", "5")) {
    createChecklistForm("fund-operation-report", "定額運用基金の監査委員審査と議会提出を確認",
      "例 基金条例、運用状況書類、監査委員の意見書、議会提出記録",
      "特定の目的のために定額の資金を運用する基金を条例で設けている",
      [["prepared", "長が対象年度の運用状況書類を作成した"],
        ["reviewed", "長が書類を監査委員の審査に付した"],
        ["submitted", "監査委員の意見を付け、第233条第5項の書類と併せて議会へ提出した"]],
      "年度ごとに、書類・意見書・議会への提出記録を確認してください。");
  }
  if (includes("322AC0000000067", "233_2", "1")) {
    createFactForm({
      id: "surplus", title: "決算剰余金を基金に編入する根拠を確認",
      introduction: "決算剰余金のうち、基金に編入する予定額に適用される根拠を確認します。",
      provenance: "例 決算書、剰余金処分案、条例、議決記録",
      facts: {
        inScope: "決算上の剰余金が生じており、その全部または一部の基金への編入を検討している",
        requiredFact: "基金に編入する予定額について、条例の定めが適用されるか、議会の議決を経ている",
      },
      assess: evaluator.assessScopedRequirement,
      outcomes: {
        satisfied: "入力上、予定額は基金に編入できる条件を満たしています。基金に編入しない残額は翌年度の歳入に編入します。",
        unsatisfied: "入力上、基金に編入できる条件を満たしていません。原則どおり剰余金を翌年度の歳入に編入します。",
        unknown: "決算剰余金と基金へ編入する予定額、適用される条例または議決を確認してください。",
        "outside-scope": "入力上、決算剰余金を基金に編入する場合の確認の対象外です。",
      },
      followup: "条例や議決の適用額と実際の編入額を決算関係書類で照合してください。",
    });
  }
  if (includes("322CO0000000016", "169_7", "2") || includes("322CO0000000016", "169_7", "3")) {
    createForm("ordinary-property-deferred-payment", "普通財産の売払代金・交換差金の延納要件を確認",
      "一括納付の困難、担保または担保省略、利息、延納期間を照合します。",
      "例 売払・交換契約案、一括納付が困難な事情の記録、担保資料、納付予定表", (form) => {
        setControl(form, "inScope", "普通財産を譲渡し、売払代金または交換差金を延納させる案件である", select(factOptions));
        setControl(form, "category", "該当する延納期間の区分", select([["", "選択してください"],
          ["general", "原則"], ["public-body", "他の地方公共団体その他公共団体への譲渡"],
          ["current-user", "住宅・宅地を現在使用する者への譲渡"], ["subdivision", "分譲目的で取得・造成・建設した土地・建物"],
          ["public-housing", "公営住宅法第44条第1項による譲渡"]]));
        field(form, "duration", "予定する延納期間（月数、1か月未満の端数は切り上げ）", "text", "例 60");
        for (const [name, label] of [
          ["difficulty", "長が一時に納付することが困難と認めた"],
          ["secured", "確実な担保を徴する"],
          ["waiver", "相手方が国または他の地方公共団体で、担保を省略する"],
          ["interest", "利息を付ける"],
        ]) setControl(form, name, label, select(factOptions));
      }, (data, _rules, result) => {
        const { status, months } = evaluator.assessDeferredPropertyPayment(data);
        if (months && status !== "outside-scope") result.append(element("p", `選択区分の上限 ${months / 12}年（${months}か月）`));
        const outcomes = {
          satisfied: "入力上、選択した区分で延納の特約を設ける条件を満たしています。",
          unsatisfied: "入力上、延納の特約を設ける条件を満たしていません。",
          unknown: "案件の区分、期間、一括納付の困難、担保またはその省略、利息のうち、未確認の事実を照合してください。",
          "outside-scope": "入力上、普通財産の売払代金・交換差金の延納の確認対象外です。",
        };
        result.append(element("p", outcomes[status]));
        result.append(element("p", "期間の起算日と満了日、相手方の法的区分、担保と利息の具体的な条件は財産規則と契約案で確認してください。"));
      });
  }
  if (includes("322AC0000000067", "238_5", "3") || includes("322CO0000000016", "169_6", "2")) {
    createChecklistForm("ordinary-property-securities-trust", "普通財産の有価証券を信託する条件を確認",
      "例 有価証券台帳、信託契約案、金融機関と担保の評価資料",
      "普通財産である有価証券の信託を検討している",
      [["security", "有価証券が国債、地方債または法第238条第1項第6号の社債に該当する"],
        ["beneficiary", "自治体自身を受益者とする"],
        ["purpose", "指定金融機関その他の確実な金融機関への貸付けによる運用を信託の目的とする"],
        ["collateral", "有価証券の価額に相当する担保の提供を受ける"]],
      "証券の種類、金融機関、担保の評価額は信託契約案と評価資料で照合してください。");
  }
  if (includes("322AC0000000067", "237", "2")) {
    createFactForm({
      id: "discount-property", title: "自治体財産の低額譲渡・貸付け等の根拠を確認",
      introduction: "適正な対価を欠く譲渡・貸付けと、交換・出資・支払手段としての使用について、条例または議決の根拠を確認します。",
      provenance: "例 財産台帳、価格評定書、条例、議決書、契約案",
      facts: {
        inScope: "第238条の4第1項の適用がない自治体財産で、第237条第2項に列挙された取扱いに該当する",
        requiredFact: "案件に適用される条例の定めがある、または議会の議決を経ている",
      },
      assess: evaluator.assessScopedRequirement,
      outcomes: {
        satisfied: "入力上、第237条第2項の条例または議決の条件を満たしています。",
        unsatisfied: "入力上、条例または議決の条件を満たさないため、第237条第2項によりこの取扱いはできません。",
        unknown: "財産区分、取扱いの種類と対価、適用条例または議決を確認してください。",
        "outside-scope": "入力上、このフォームで確認する第237条第2項の対象外です。",
      },
      followup: "行政財産に第238条の4第1項が適用される場合は、同条の制限と例外を確認してください。",
    });
  }
  if (includes("322CO0000000016", "168_6", "1")) {
    createFactForm({
      id: "cash-keeping", title: "歳計現金の保管方法を確認",
      introduction: "選択した金融機関や保管方法について、安全性と有利性を裏付ける資料を確認します。",
      provenance: "例 歳計現金の保管方針、金融機関資料、預金条件の比較、決裁",
      facts: {
        inScope: "会計管理者が歳計現金を保管する案件である",
        requiredFact: "指定金融機関・その他の確実な金融機関への預金等の候補を比較し、採った方法が最も確実かつ有利と確認した",
      },
      assess: evaluator.assessScopedRequirement,
      outcomes: {
        satisfied: "入力上、選択した保管方法の条件を確認できています。",
        unsatisfied: "入力上、選択した方法が最も確実かつ有利という条件を満たしていません。",
        unknown: "歳計現金への該当、保管先・方法の確実性と有利性を裏付ける資料を確認してください。",
        "outside-scope": "入力上、会計管理者による歳計現金の保管の対象外です。",
      },
      followup: "金融機関の確認資料、保管方法の比較と決裁の記録を照合してください。",
    });
  }
  if (includes("322CO0000000016", "171_5", "1")) {
    createFactForm({
      id: "debt-stop", title: "債権の徴収停止の要件を確認",
      introduction: "対象債権と、徴収停止を認める3つの事由を照合します。",
      provenance: "例 債権台帳、督促記録、所在・資産調査、執行費用の見積り",
      facts: {
        inScope: "強制徴収による債権を除き、期限後相当期間も完全には履行されず、履行させることが著しく困難または不適当と長が認めた",
        first: "法人の事業は休止し再開見込みが全くなく、差押可能な財産の価額が強制執行費用を超えない",
        second: "所在不明かつ差押可能な財産の価額が強制執行費用を超えない、またはこれに類する",
        third: "債権額が少額で、取立てに要する費用に満たない",
      },
      assess: evaluator.assessDebtGrounds,
      outcomes: {
        satisfied: "入力上、以後の保全と取立てをしないことができる条件を満たしています。",
        unsatisfied: "入力上、第171条の5各号の徴収停止事由に該当しません。",
        unknown: "対象債権と各号の事由を記録で確認してください。",
        "outside-scope": "入力上、第171条の5の本文が定める前提に該当しません。",
      },
      followup: "この措置の対象は保全と取立てです。履行延期後の債権免除には第171条の7の条件が適用されます。",
    });
  }
  if (includes("322CO0000000016", "171_6", "1") || includes("322CO0000000016", "171_6", "2")) {
    createFactForm({
      id: "debt-extension", title: "債権の履行延期・分割の要件を確認",
      introduction: "5つの法定事由を照合します。延期を認める場合は、金額を分割して履行期限を定めることもできます。",
      provenance: "例 債権台帳、資産調査、罹災資料、分割計画、貸付契約・回収記録",
      facts: {
        inScope: "強制徴収により徴収する債権に当たらない",
        first: "債務者が無資力またはこれに近い状態にある",
        second: "全額の一時履行が困難で、現有資産からみて延期が徴収上有利である",
        third: "災害、盗難その他の事故により一時履行が困難で、延期がやむを得ない",
        fourth: "損害賠償金・不当利得返還金で、一時履行が困難であり、弁済に特に誠意がある",
        fifth: "使途に従い第三者に貸し付けた貸付金で、第1号から第3号の事由その他特別の事情により転貸金の回収が著しく困難で、債務者の一時履行も困難である",
      },
      assess: evaluator.assessDebtGrounds,
      outcomes: {
        satisfied: "入力上、履行延期の特約または処分を行える事由を確認できています。",
        unsatisfied: "入力上、第171条の6第1項各号の履行延期事由に該当しません。",
        unknown: "債権区分と各号の事由を裏付ける資料を確認してください。",
        "outside-scope": "入力上、第171条の6による履行延期の対象外です。",
      },
      followup: "期限後も延期できます。その場合、既に発生した遅滞に係る損害賠償金等は第2項により徴収します。",
    });
  }
  if (["1", "2", "3"].some((paragraph) => includes("322CO0000000016", "171_7", paragraph))) {
    const referenceDate = "当初の履行期限（期限後に延期した場合は最初の延期日）から10年が経過した";
    createChecklistForm("debt-waiver", "無資力等を理由に履行延期した債権の免除要件を確認",
      "例 債権台帳、延期の特約・処分書、資力調査、弁済見込みの記録",
      "債務者が無資力またはこれに近いことを理由に、第171条の6により履行延期した債権である",
      [["elapsed", referenceDate], ["solvency", "債務者は引き続き無資力またはこれに近い状態にある"],
        ["prospects", "長が弁済の見込みがないと認めた"]],
      "各条件を満たす場合、長は債権と損害賠償金等を免除できます。第171条の7第3項により、この免除には議会の議決を要しません。");
    createChecklistForm("relent-debt-waiver", "第三者に転貸した貸付金の免除要件を確認",
      "例 貸付契約、延期の特約、第三者の資力調査、転貸金の免除条件を記録した書類",
      "第三者が無資力またはこれに近いため、第171条の6第1項第5号により転貸に係る貸付金を延期した",
      [["elapsed", referenceDate],
        ["prospects", "第1項の準用による無資力等の継続と弁済の見込みがないことを確認した"],
        ["conditional", "債務者が第三者への貸付金を免除することを、自治体による免除の条件とした"]],
      "第171条の7第2項・第3項を確認してください。準用における資力の確認対象は特約の内容と適用資料で照合してください。");
  }
  if (includes("322AC0000000067", "234_2", "1") || includes("322CO0000000016", "167_15", "2")) {
    createChecklistForm("contract-inspection", "契約の履行に必要な監督・検査を確認",
      "例 契約書・仕様書・設計書、監督記録、検査記録、納品記録",
      "自治体が請負、物件の買入れなどの契約を締結している",
      [["supervised", "履行確保に必要な監督を立会い・指示等により行った"],
        ["inspected", "必要な検査を契約書・仕様書・設計書等（電磁的記録を含む）に基づき行った"]],
      "給付完了前に代価の一部を支払うときは、既済部分・既納部分の確認記録も確認してください。");
  }
  if (includes("322CO0000000016", "167_15", "3")) {
    createFactForm({
      id: "partial-inspection-omission", title: "契約検査の一部を省略する要件を確認",
      introduction: "給付完了後に事故が生じたときの特約と、給付内容が担保されるかを確認します。",
      provenance: "例 契約書、事故時の特約、給付内容を担保できると判断した記録",
      facts: {
        inScope: "法第234条の2第1項の契約で、物件について検査の一部省略を検討している",
        requiredFact: "給付完了後相当期間内の破損等に取替え・補修等を行う特約があり、長が給付内容を担保できると認めた",
      },
      assess: evaluator.assessScopedRequirement,
      outcomes: {
        satisfied: "入力上、一部省略の要件を満たしています。",
        unsatisfied: "入力上、一部省略の要件を満たしていません。",
        unknown: "特約の内容と、給付内容を担保できるとする判断を確認してください。",
        "outside-scope": "入力上、物件の検査の一部省略の確認対象外です。",
      },
      followup: "省略する範囲と、実施する検査の内容を決裁や検査記録で確認してください。",
    });
  }
  if (includes("322CO0000000016", "167_15", "4")) {
    createFactForm({
      id: "contract-inspection-outsourcing", title: "監督・検査を職員以外に委託する要件を確認",
      introduction: "専門的な知識・技能その他の理由と、職員が担当する場合の支障を確認します。",
      provenance: "例 契約書、必要な専門性の資料、職員体制、委託の決裁",
      facts: {
        inScope: "法第234条の2第1項の契約で、職員以外への監督・検査の委託を検討している",
        requiredFact: "専門性その他の理由から、職員が監督または検査を行うのは困難または不適当と長が認めた",
      },
      assess: evaluator.assessScopedRequirement,
      outcomes: {
        satisfied: "入力上、職員以外への委託の条件を満たしています。",
        unsatisfied: "入力上、職員以外への委託の条件を満たしていません。",
        unknown: "必要な専門性、職員での対応の可否、委託の判断を確認してください。",
        "outside-scope": "入力上、職員以外への委託の確認対象外です。",
      },
      followup: "委託する作業と検査結果の確認方法を、委託契約や事務の規程で確認してください。",
    });
  }
  if (includes("322AC0000000067", "234_3", "1") || includes("322CO0000000016", "167_17", "1")) {
    createForm("long-contract", "長期継続契約の対象と年度別の予算を確認",
      "法律に列挙された契約、施行令と条例による契約、各年度の給付に充てる予算を確認します。",
      "例 契約案、長期継続契約条例、業務継続に関する資料、年度別予算", (form) => {
        for (const [name, label] of [
          ["across", "翌年度以降にわたる契約である"],
          ["statutory", "電気・ガス・水の供給、電気通信役務、不動産を借りる契約のいずれかである"],
          ["leasedService", "物品の借入れまたは役務の提供を受ける契約である"],
          ["disruption", "契約の性質上、翌年度以降にわたり契約しなければ事務の取扱いに支障がある"],
          ["ordinance", "当該契約が条例で定める種類に該当する"],
          ["budget", "確認対象年度の給付は、その年度の当該経費の予算の範囲内である"],
        ]) setControl(form, name, label, select(factOptions));
      }, (data, _rules, result) => {
        const check = evaluator.assessLongTermContract(data);
        const eligibility = {
          satisfied: "入力上、長期継続契約の対象となる条件を満たしています。",
          unsatisfied: "入力上、長期継続契約の対象となる条件を満たしていません。",
          unknown: "契約の期間と種類、該当する場合は事務への支障と条例を確認してください。",
        };
        const budget = {
          satisfied: "確認対象年度の給付は、入力上、当該年度の予算の範囲内です。",
          unsatisfied: "確認対象年度の給付は、入力上、当該年度の予算の範囲を超えています。",
          unknown: "各年度の給付は当該年度の予算の範囲内で受ける必要があります。対象年度の予算を確認してください。",
        };
        result.append(element("p", eligibility[check.eligibility]));
        if (check.budget !== "outside-scope") result.append(element("p", budget[check.budget]));
      });
  }
  if (includes("322AC0000000067", "234", "5")) {
    createForm("contract-instrument-effect", "紙・電子の契約書による契約確定の要件を確認",
      "作成する形式に応じて、自治体側と契約相手方の記名押印または電子署名の記録を照合します。",
      "例 契約書、委任状、電子契約の締結記録・署名検証記録", (form) => {
        setControl(form, "medium", "契約書の形式", select([["", "未確認"], ["paper", "紙の契約書"],
          ["electronic", "契約内容を記録した電磁的記録"], ["none", "紙・電子のいずれも作成しない"]]));
        setControl(form, "paper", "紙の場合、長または受任者と契約相手方の双方が記名押印した", select(factOptions));
        setControl(form, "electronic", "電子の場合、長または受任者と契約相手方について、適用版の総務省令所定の電子署名の措置を確認した", select(factOptions));
      }, (data, _rules, result) => {
        const inScope = { paper: "satisfied", electronic: "satisfied", none: "unsatisfied" };
        const check = evaluator.assessScopedRequirement({ inScope: inScope[data.medium], requiredFact: data[data.medium] });
        const outcomes = {
          satisfied: "入力上、第234条第5項が求める確定のための措置を確認できています。",
          unsatisfied: "入力上、選択した形式で第234条第5項の措置が確認できず、同項の要件を満たしていません。",
          unknown: "契約書の形式と、双方が行った措置を締結記録で確認してください。",
          "outside-scope": "入力上、第234条第5項の契約書等を作成する場合に該当しません。作成の要否は適用される契約規則を確認してください。",
        };
        result.append(element("p", outcomes[check.status]));
        const rule = element("a", "地方自治法施行規則第12条の4の2を開く");
        rule.href = "https://laws.e-gov.go.jp/law/322M40000008029#Mp-At_12_4_2";
        const detail = element("p", "電子の場合は案件の適用版を選び、署名が双方の作成に係ることと改変の検証記録を照合してください。");
        detail.append(" ", rule);
        result.append(detail);
      });
  }
  if (includes("322AC0000000067", "234_2", "2")) {
    createFactForm({
      id: "contract-guarantee-nonperformance", title: "契約不履行時の契約保証金の帰属を確認",
      introduction: "契約後の義務不履行について、契約保証金・代替担保と損害賠償・違約金の定めを確認します。",
      provenance: "例 契約書、納付・担保受入記録、不履行の記録",
      facts: {
        trigger: "契約保証金を納付させたか代替担保を受け入れ、契約相手方が契約上の義務を履行しなかった",
        exception: "損害の賠償または違約金について契約で別段の定めをした",
      },
      assess: evaluator.assessDutyUnlessExcepted,
      outcomes: {
        satisfied: "入力上、契約保証金または代替担保は自治体に帰属します。",
        "exception-applies": "入力上、損害賠償または違約金について契約で別段の定めがあるため、その定めによります。",
        unknown: "保証金・担保、不履行の事実、契約の損害賠償・違約金条項を照合してください。",
        "outside-scope": "入力上、第234条の2第2項による契約保証金の帰属の前提に該当しません。",
      },
      followup: "契約上の義務と不履行、保証の範囲、損害賠償・違約金の定めを契約書と記録で照合してください。",
    });
  }
  if (includes("322AC0000000067", "214", "1")) {
    createForm("debt-authorization", "予算で債務負担行為を定める必要があるか確認",
      "自治体が債務を負う行為について、既存の予算の範囲と、長期継続契約に該当するかを確認します。",
      "例 契約案、歳出予算書、継続費・繰越明許費・債務負担行為の調書", (form) => {
        setControl(form, "trigger", "自治体が債務を負担する行為である", select(factOptions));
        setControl(form, "exception", "歳出予算・継続費・繰越明許費の所定額の範囲内、または第234条の3の長期継続契約の適用がある", select(factOptions));
        setControl(form, "authorized", "契約等で債務を負う前に、当該債務負担行為が予算で定められている", select(factOptions));
      }, (data, _rules, result) => {
        const duty = evaluator.assessDutyUnlessExcepted(data);
        const messages = {
          satisfied: "入力上、第214条により予算で債務負担行為をあらかじめ定める必要があります。",
          "exception-applies": "入力上、既存の予算の範囲または長期継続契約の例外に該当します。",
          "outside-scope": "入力上、自治体が債務を負担する行為に該当しません。",
          unknown: "債務を負う時点、既存予算の範囲、長期継続契約の適用を確認してください。",
        };
        result.append(element("p", messages[duty.status]));
        if (duty.status === "satisfied") {
          const check = evaluator.assessScopedRequirement({ inScope: duty.status, requiredFact: data.authorized });
          const conditions = { satisfied: "予算への事前設定を確認できています。",
            unsatisfied: "入力上、予算への事前設定の条件を満たしていません。",
            unknown: "当該債務負担行為が予算に定められた時点と範囲を確認してください。" };
          result.append(element("p", conditions[check.status]));
        }
      });
  }
  if (includes("322CO0000000016", "166_2", "1")) {
    createForm("shortfall", "翌年度歳入の繰上充用と予算への編入額を確認",
      "対象年度の終了後に歳入が歳出に不足しているかを確認し、必要額を翌年度予算の記載と照合します。",
      "例 対象年度の決算資料、繰上充用の起案、翌年度の歳入歳出予算", (form) => {
        field(form, "fiscalYear", "不足を確認する対象年度の開始年（西暦）", "text", "例 2025");
        field(form, "activityDate", "歳入不足を確認した日", "date");
        yen(form, "revenue", "対象年度の歳入（円）");
        yen(form, "expense", "対象年度の歳出（円）");
        yen(form, "budgeted", "翌年度の歳入歳出予算に編入した額（円）");
      }, (data, _rules, result) => {
        const check = evaluator.assessRevenueAdvance(data);
        const eligibility = { satisfied: "入力上、翌年度歳入を繰り上げて充てる条件を満たしています。",
          unsatisfied: "入力上、対象年度の終了後に歳入が歳出に不足するという条件に該当しません。",
          unknown: "対象年度、不足を確認した日、歳入と歳出を確認してください。" };
        result.append(element("p", eligibility[check.eligibility]));
        if (check.eligibility !== "satisfied") return;
        result.append(element("p", `不足額 ${BigInt(check.shortfall).toLocaleString("ja-JP")}円`));
        const budget = { satisfied: "入力上、翌年度の予算編入額は不足額と一致しています。",
          unsatisfied: "入力上、翌年度の予算編入額は不足額と一致していません。",
          unknown: "翌年度の歳入歳出予算への編入額を確認してください。" };
        result.append(element("p", budget[check.budget]));
      });
  }
  if (includes("322CO0000000016", "173_2", "2") || includes("322AC0000000067", "243_2_4", "4")) {
    createChecklistForm("funds-remittance", "受託者が徴収・収納した公金の払込みを確認",
      "例 事務の委託契約、自治体の規則、計算書または電磁的記録、払込控え",
      "指定公金事務取扱者が、委託に基づき歳入を徴収した、または歳入等を収納した",
      [["statement", "徴収・収納した内容を示す計算書または所定事項を記録した電磁的記録を添えた"],
        ["destination", "会計管理者または第173条の2第2項に列挙された金融機関に払い込んだ"],
        ["localRules", "自治体の規則に定められた払込みの手続に従った"]],
      "払込先、時期、添付書類の取扱いを規則と払込記録で照合してください。");
  }
  if (includes("322AC0000000067", "243_2_5", "2")) {
    createForm("funds-collection-notice", "委託収納の根拠となる納入通知・長が定める方法を確認",
      "歳入等の性質によって、どの記録を確認するかが異なります。",
      "例 委託契約、納入通知、長が定めた収納方法と取扱記録", (form) => {
        setControl(form, "inScope", "指定公金事務取扱者が歳入等の収納事務の委託を受けている", select(factOptions));
        setControl(form, "method", "納入通知の要否", select([["", "未確認"], ["notice", "納入通知が必要"],
          ["alternative", "歳入等の性質上、納入通知が不要"]]));
        setControl(form, "notice", "第231条に基づく納入通知に従って収納する", select(factOptions));
        setControl(form, "alternative", "長が定める方法に従って収納する", select(factOptions));
      }, (data, _rules, result) => {
        const check = evaluator.assessScopedRequirement({ inScope: data.inScope, requiredFact: data[data.method] });
        const outcomes = {
          satisfied: "入力上、選択した区分で収納の根拠を確認できています。",
          unsatisfied: "入力上、選択した区分で収納の根拠を満たしていません。",
          unknown: "委託の範囲、納入通知の要否、該当する通知または長が定める方法を確認してください。",
          "outside-scope": "入力上、指定公金事務取扱者による委託収納の確認対象外です。",
        };
        result.append(element("p", outcomes[check.status]));
      });
  }
  if (includes("322AC0000000067", "243_2_6", "2") || includes("322AC0000000067", "243_2_6", "3")) {
    createChecklistForm("funds-advance-to-agent", "委託支出への資金交付と支出結果の報告を確認",
      "例 委託契約、必要額の算定と資金交付の記録、支出結果の報告書",
      "指定公金事務取扱者が歳出の支出に関する事務の委託を受けている",
      [["funded", "長が受託者に当該支出に必要な資金を交付した"],
        ["reported", "受託者が自治体の規則に従い、支出結果を会計管理者に報告した"]],
      "資金交付額と報告の方法・時期を、委託契約、規則と各記録で照合してください。");
  }
  if (includes("322AC0000000067", "243_2_6", "1") || includes("322CO0000000016", "173_3", "1")) {
    createFactForm({
      id: "funds-outsourced-payments", title: "支出事務を委託できる経費か確認",
      introduction: "地方自治法と施行令の一般規定で、支出事務の委託対象となる経費を照合します。",
      provenance: "例 支出の起案、経費区分の確認資料、委託契約案",
      facts: {
        inScope: "長が歳出の支出事務を委託する案件で、他の法律または政令に特別の定めがない",
        requiredFact: "施行令第161条第1項第1号〜第15号の経費、貸付金、または同条第2項の資金前渡可能な払戻金（還付加算金を含む）に当たる",
      },
      assess: evaluator.assessScopedRequirement,
      outcomes: {
        satisfied: "入力上、第173条の3第1項が定める委託対象の経費区分に該当します。",
        unsatisfied: "入力上、第173条の3第1項が定める委託対象の経費区分に該当しません。",
        unknown: "別の法令の特別の定め、支出の性質、該当する号または払戻金の条件を確認してください。",
        "outside-scope": "入力上、第243条の2の6第1項の一般規定による確認の対象外です。特別の定めがある場合は、その根拠を確認してください。",
      },
      followup: "この判定では歳出の種類を確認します。委託先の指定や委託手続は第243条の2と契約関係の記録を確認してください。",
    });
  }
  if (includes("322CO0000000016", "168", "1") || includes("322CO0000000016", "168", "2")) {
    createForm("designated-bank-resolution", "指定金融機関の指定と事前の議会議決を確認",
      "都道府県には指定義務があります。市町村は指定することができ、指定する場合は議会の議決が必要です。",
      "例 指定決裁、議決書、指定金融機関の告示", (form) => {
        setControl(form, "authority", "自治体区分", select([["", "未確認"], ["prefecture", "都道府県"], ["municipality", "市町村"]]));
        setControl(form, "designated", "収納と支払を取り扱う指定金融機関として一つの金融機関を既に指定した", select(factOptions));
        setControl(form, "designationScope", "指定金融機関の指定を予定している、または既に指定した", select(factOptions));
        setControl(form, "resolution", "指定前に議会の議決を経た", select(factOptions));
      }, (data, _rules, result) => {
        const labels = { satisfied: "確認済み", unsatisfied: "条件を満たしていません", unknown: "要確認", "outside-scope": "対象外" };
        const prefecture = { prefecture: "satisfied", municipality: "unsatisfied" };
        const duty = evaluator.assessScopedRequirement({ inScope: prefecture[data.authority], requiredFact: data.designated });
        const resolution = evaluator.assessScopedRequirement({ inScope: data.designationScope, requiredFact: data.resolution });
        result.append(element("p", `都道府県の指定義務 — ${labels[duty.status]}`),
          element("p", `指定前の議会の議決 — ${labels[resolution.status]}`));
        if (data.authority === "municipality" && data.designationScope === "unsatisfied") {
          result.append(element("p", "指定金融機関を置かない市町村で収納の事務の一部を取り扱わせる場合は、施行令第168条第5項を確認してください。"));
        }
      });
  }
  if (includes("322CO0000000016", "168", "7")) {
    createFactForm({
      id: "agent-bank-prior-opinion", title: "指定代理金融機関・収納代理金融機関を指定・取消しする前の意見聴取を確認",
      introduction: "指定金融機関にあらかじめ意見を聴いたことを確認します。",
      provenance: "例 指定・取消決裁、意見照会、指定金融機関の回答",
      facts: { inScope: "指定代理金融機関または収納代理金融機関を指定する、または指定を取り消す案件である",
        requiredFact: "長が当該指定または取消しの前に、指定金融機関の意見を聴いた" },
      assess: evaluator.assessScopedRequirement,
      outcomes: { satisfied: "入力上、事前の意見聴取を確認できています。",
        unsatisfied: "入力上、事前の意見聴取の条件を満たしていません。",
        unknown: "指定の区分、指定・取消しの時点と、意見聴取の記録を確認してください。",
        "outside-scope": "入力上、第168条第7項による意見聴取の対象外です。" },
      followup: "指定金融機関の回答を、指定・取消しの決裁日と照合してください。",
    });
  }
  if (includes("322AC0000000067", "243_2_2", "1")) {
    createChecklistForm("public-agent-ledger", "指定公金事務取扱者の帳簿の備付け・記載・保存を確認",
      "例 指定・委託契約書、帳簿、保存台帳、適用される総務省令",
      "指定公金事務取扱者に該当する",
      [["kept", "総務省令に従い帳簿を備え付けた"],
        ["recorded", "公金事務に関する所定の事項を帳簿に記載した"],
        ["stored", "総務省令に従い帳簿を保存した"]],
      "帳簿の記載事項、保存方法・期間は、適用される総務省令と委託契約書を確認してください。");
  }
  if (includes("322AC0000000067", "217", "1")) {
    createFactForm({
      id: "reserve-special", title: "歳入歳出予算の予備費計上の要否を確認",
      introduction: "予算外・予算超過の支出に充てる予備費の計上義務と、特別会計の例外を確認します。",
      provenance: "例 歳入歳出予算書、会計設置条例",
      facts: { trigger: "歳入歳出予算の予備費の計上を確認する案件である", exception: "対象が特別会計である" },
      assess: evaluator.assessDutyUnlessExcepted,
      outcomes: { satisfied: "入力上、歳入歳出予算に予備費を計上する必要があります。",
        "exception-applies": "入力上、特別会計のため、予備費を計上しないことができます。",
        "outside-scope": "入力上、予備費の計上義務を確認する対象外です。",
        unknown: "対象となる予算と、特別会計に該当するかを確認してください。" },
      followup: "予備費を計上している場合も、議会の否決した費途には充てられません（第217条第2項）。",
    });
  }
  if (includes("322AC0000000067", "218", "1")) {
    createFactForm({
      id: "supplementary-budget", title: "補正予算を調製・提出する条件を確認",
      introduction: "予算調製後の事由と、その事由に基づく既定予算の変更の必要性を確認します。",
      provenance: "例 既定予算書、事由の発生日と内容を示す記録、補正予算案",
      facts: { inScope: "既定の予算の調製後に当該事由が生じ、補正の対象となる会計年度は経過していない",
        requiredFact: "その事由に基づき既定予算への追加その他の変更が必要となった" },
      assess: evaluator.assessScopedRequirement,
      outcomes: { satisfied: "入力上、第218条第1項により長が補正予算を調製し、議会へ提出できる条件を満たしています。",
        unsatisfied: "入力上、当該事由に基づき既定予算の変更が必要という条件を満たしていません。",
        "outside-scope": "入力上、調製後に生じた事由であること、または対象会計年度が経過していないことのいずれかを満たしていません。",
        unknown: "予算の調製日、事由の発生日、対象年度、変更が必要な内容を確認してください。" },
      followup: "補正しようとする予算の会計年度が経過している場合は、地方自治法施行令第148条も確認してください。",
    });
  }
  if (includes("322AC0000000067", "218", "4") || includes("322CO0000000016", "149", "1")) {
    createForm("special-account-flexible-expense", "特別会計で業務量増加に伴う収入を経費に充てる条件を確認",
      "条例で定める対象会計、業務量増加による経費不足と増収、議会への報告を確認します。",
      "例 特別会計の条例、業務量・経費・収入の算定資料、議会報告", (form) => {
        for (const [name, label] of [
          ["account", "事業からの収入で主に経費を賄う特別会計で、条例の定めがある"],
          ["growth", "業務量の増加によって、業務に直接必要な経費が不足した"],
          ["expense", "充当する経費は職員の給料に該当しない"],
          ["amount", "業務量増加による増収に相当する金額を当該経費に充てる"],
          ["used", "実際に増収を当該経費へ充てた"],
          ["reported", "次の会議で長が議会に報告した"],
        ]) setControl(form, name, label, select(factOptions));
      }, (data, _rules, result) => {
        const eligibility = evaluator.assessSpecialAccountExpense(data);
        const report = evaluator.assessScopedRequirement({ inScope: data.used, requiredFact: data.reported });
        const outcomes = {
          satisfied: "入力上、第218条第4項の要件を満たしています。",
          unsatisfied: "入力上、第218条第4項の要件を満たしていません。",
          unknown: "条例の定め、経費不足の原因と内容、増収額と充当額を照合してください。",
        };
        const labels = { satisfied: "確認済み", unsatisfied: "条件を満たしていません", unknown: "要確認", "outside-scope": "対象外" };
        result.append(element("p", outcomes[eligibility.status]), element("p", `次の会議での議会報告 — ${labels[report.status]}`));
      });
  }
  if (includes("322AC0000000067", "208", "1")) {
    createForm("fiscal-year-calendar", "日付が属する会計年度を確認",
      "4月1日から翌年3月31日までを会計年度として、入力した日付が属する年度を確認します。",
      "例 決裁書、支出・収納の記録", (form) => {
        field(form, "recordedDate", "年度を確認する日付", "date");
      }, (data, _rules, result) => {
        const year = evaluator.assessFiscalYear(data.recordedDate);
        result.append(element("p", year === null ? "確認する日付を入力してください。" : `入力した日付は ${year} 年度に属します。`));
        result.append(element("p", "収入や支出の所属年度は、施行令第142条・第143条で、どの日付を基準にするか確認してください。"));
      });
  }
  if (includes("322CO0000000016", "143", "2")) {
    createForm("two-year-travel-expenses", "二年度にわたる旅費の概算払と精算の年度を確認",
      "旅行期間と精算日から所属年度を確認します。外国旅行の場合は、準備期間を含む開始日を入力してください。",
      "例 旅行命令、日程表、旅費の概算払と精算の記録", (form) => {
        field(form, "startDate", "旅行期間の開始日", "date");
        field(form, "endDate", "旅行期間の終了日", "date");
        field(form, "settlementDate", "精算日", "date");
      }, (data, _rules, result) => {
        const check = evaluator.assessTravelFiscalYears(data);
        const messages = { satisfied: `概算払は前の年度（${check.advanceYear}年度）の歳出予算から支出できます。`,
          unsatisfied: "入力した旅行期間は、第143条第2項の二年度にわたる場合に該当しません。",
          unknown: "旅行期間の開始日と終了日を確認してください。",
          "invalid-dates": "旅行期間の終了日が開始日より前です。日付を確認してください。" };
        result.append(element("p", messages[check.status]));
        if (check.status !== "satisfied") return;
        const settlement = check.settlementYear === null
          ? (check.settlementBeforeEnd ? "精算日が旅行期間の終了日より前です。記録を確認してください。" : "返納金・追給金の年度を確認するには、精算日を入力してください。")
          : `返納金は ${check.settlementYear}年度の歳入、追給金は同年度の歳出です。`;
        result.append(element("p", settlement));
      });
  }
  if (includes("322CO0000000016", "163", "1", "3")) {
    createFactForm({
      id: "advance-contract-payment", title: "前金でなければ契約しがたい経費の前金払を確認",
      introduction: "請負・買入れ・借入れの経費について、前金払が契約の条件となる事情を照合します。",
      provenance: "例 契約案、支払条件の資料、前金でなければ契約しがたい事情を記録した決裁",
      facts: { inScope: "請負、買入れまたは借入れに要する経費である",
        requiredFact: "前金で支払わなければ契約しがたい事情を確認した" },
      assess: evaluator.assessScopedRequirement,
      outcomes: { satisfied: "入力上、第163条第3号による前金払の条件を満たしています。",
        unsatisfied: "入力上、第163条第3号による前金払の条件を満たしていません。",
        unknown: "契約の種類と前金でなければ契約しがたい事情を確認してください。",
        "outside-scope": "入力上、第163条第3号による前金払の確認対象外です。" },
      followup: "前金の金額と支払条件、決裁の手続は財務規則と契約案で照合してください。",
    });
  }
  if (includes("322AC0000000067", "224", "1")) {
    createForm("contribution-benefit-limit", "分担金の徴収条件と受益の限度を確認",
      "事業の費用、特別の受益、個別の負担額、条例と課税の記録を照合します。",
      "例 分担金条例、事業費と受益額の算定資料、賦課記録", (form) => {
        setControl(form, "benefit", "特定の者や地域に利益のある事業の必要費用に充て、特に利益を受ける者から徴収する", select(factOptions));
        yen(form, "charge", "対象者から徴収する予定の分担金（円）");
        yen(form, "benefitLimit", "対象者の受益の限度として確認した額（円）");
        setControl(form, "ordinance", "対象事業と徴収額に適用される条例の定めがある", select(factOptions));
        setControl(form, "noTaxConflict", "同じ事業について、施行令第153条が掲げる不均一課税・一部課税・水利地益税・共同施設税を課していない", select(factOptions));
      }, (data, _rules, result) => {
        const check = evaluator.assessContributionCharge(data);
        const labels = { benefit: "事業費と特別の受益", amount: "徴収予定額と受益の限度",
          ordinance: "条例", noTaxConflict: "同一事業に対する課税" };
        const outcomes = { satisfied: "入力上、分担金の徴収条件を満たしています。",
          unsatisfied: "入力上、分担金の徴収条件を満たしていません。",
          unknown: "確認した記録に基づき、不足する条件を照合してください。" };
        result.append(element("p", outcomes[check.status]));
        if (check.missing.length) result.append(element("p", `未確認　${check.missing.map((name) => labels[name]).join("／")}`));
      });
  }
  if (includes("322AC0000000067", "225", "1")) {
    renderChecklist({
      id: "facility-fee", title: "施設利用・行政財産の使用に係る使用料",
      provenance: "施設条例、使用料条例、行政財産の使用許可書",
      items: [
        "対象：公の施設の利用か、第238条の4第7項の許可を受けた行政財産の使用かを確認する。",
        "条例：使用料の対象事業と額の算定に適用される条例の定めを確認する。",
      ],
      followup: "算定・減免・徴収の手続は、施設や財産に適用される条例で確認してください。",
    });
  }
  if (includes("322AC0000000067", "227", "1")) {
    renderChecklist({
      id: "service-fee", title: "特定の者に行う事務の手数料",
      provenance: "業務の根拠、手数料条例、地方公共団体の手数料の標準に関する政令",
      items: [
        "対象：自治体の事務が、申請者など特定の者のために行われるものか、業務の根拠と記録で確認する。",
        "条例：当該事務の手数料について、自治体の条例のどの条項が定めているかを確認する。",
        "標準事務：該当する場合は、案件に適用される「地方公共団体の手数料の標準に関する政令」で事務の区分と標準額を調べ、条例と照合する。",
      ],
    });
  }
  if (includes("322CO0000000016", "167_10_2", "4") || includes("322CO0000000016", "167_10_2", "5")) {
    const steps = [
      ["criteria", "総合評価の落札者決定基準を定める", "基準の決定前に学識経験者の意見を聴いた"],
      ["request", "基準について事前に意見を聴く", "落札者を決める前に改めて意見聴取が必要かも併せて聴いた"],
      ["award", "落札者の決定前に改めて意見聴取が必要との意見があった", "落札者の決定前に改めて学識経験者の意見を聴いた"],
    ];
    createForm("bid-criterion-expert-opinion", "総合評価の落札者決定基準と学識経験者の意見聴取を確認",
      "基準を定める前に行う聴取と、落札者を決める前に再度行う聴取を確認します。",
      "例 落札者決定基準案、意見照会、回答と会議録、落札決定記録", (form) => {
        for (const [id, scope, action] of steps) {
          setControl(form, `${id}Scope`, scope, select(factOptions));
          setControl(form, id, action, select(factOptions));
        }
      }, (data, _rules, result) => {
        const labels = { satisfied: "確認済み", unsatisfied: "条件を満たしていません", unknown: "要確認", "outside-scope": "対象外" };
        const list = element("ul");
        for (const [id, , action] of steps) {
          const check = evaluator.assessScopedRequirement({ inScope: data[`${id}Scope`], requiredFact: data[id] });
          list.append(element("li", `${action} — ${labels[check.status]}`));
        }
        result.append(list, element("p", "学識経験者の人数など聴取の具体的要件は、案件に適用される地方自治法施行規則を確認してください。"));
      });
  }
  if (includes("322CO0000000016", "144", "1", "1") || includes("322AC0000000067", "211", "2")) {
    createChecklistForm("budget-detail-attachments", "予算の提出時に添える明細書を確認",
      "例 予算案、議会提出記録、歳入歳出予算事項別明細書、給与費明細書",
      "長が議会に予算を提出する",
      [["details", "歳入歳出予算の各項を示す歳入歳出予算事項別明細書を添えた"],
        ["payroll", "給与費の内訳を示す給与費明細書を添えた"]],
      "継続費・債務負担行為・地方債などの書類は施行令第144条第1項第2号から第5号、様式は同条第2項と適用版の総務省令を確認してください。");
  }
  if (includes("322AC0000000067", "243", "1")) {
    createForm("funds-private-restriction", "私人に公金事務を行わせる場合の法令上の根拠を確認",
      "公金の徴収・収納・支出について、適用版の第243条が定める例外と、案件の資料を照合します。",
      "例 委託契約、指定告示、根拠法令、地方税共同機構への事務の取扱いを示す資料", (form) => {
        setControl(form, "trigger", "公金の徴収・収納・支出の権限を私人に委任し、または私人に行わせる案件である", select(factOptions));
        setControl(form, "exception", "法律・政令の特別の定め、または第243条の2第1項による委託の要件を確認した", select(factOptions));
        setControl(form, "localTaxAgency", "第243条の2の7第2項に基づく地方税共同機構による取扱いである", select(factOptions));
      }, (data, rules, result) => {
        const agency = rules.allowsLocalTaxAgency ? data.localTaxAgency : "unsatisfied";
        const grounds = evaluator.assessDebtGrounds({ inScope: "satisfied", first: data.exception, second: agency, third: "unsatisfied" });
        const check = evaluator.assessDutyUnlessExcepted({ trigger: data.trigger, exception: grounds.status });
        const outcomes = {
          satisfied: "入力上、第243条により私人に行わせることはできません。",
          "exception-applies": "入力上、この適用版の第243条が定める例外の根拠を確認できています。",
          "outside-scope": "入力上、私人に公金の徴収・収納・支出を行わせる案件に該当しません。",
          unknown: "公金事務の内容、委託の範囲と根拠となる法令等を確認してください。",
        };
        result.append(element("p", outcomes[check.status]), element("p", rules.allowsLocalTaxAgency
          ? "この適用版には、第243条の2の7第2項に基づく地方税共同機構の例外があります。"
          : "この適用版の第243条には、地方税共同機構に関する例外の規定がありません。"));
      });
  }
  if (includes("322AC0000000067", "200", "1") || includes("322AC0000000067", "200", "2")) {
    createChecklistForm("prefectural-audit-secretariat", "都道府県の監査委員事務局の設置を確認",
      "例 監査委員事務局の組織規程、事務局長・書記その他の職員の任命記録",
      "都道府県の監査委員である",
      [["established", "監査委員に事務局を置いている"],
        ["staffed", "事務局に事務局長、書記その他の職員を置いている"]],
      "市町村は条例により事務局を置くことができます。置かない市町村は、監査委員を補助する書記その他の職員を置く必要があります。");
  }
  if (includes("322AC0000000067", "237", "1") || includes("322AC0000000067", "238", "4") ||
      includes("322AC0000000067", "238_5", "1")) {
    createForm("municipal-property", "自治体財産の区分を確認",
      "財産の種類を確認し、公有財産であれば、公用・公共用の現状または用途の決定を照合します。",
      "例 財産台帳、物品台帳、債権台帳、基金条例、用途決定・廃止の記録", (form) => {
        setControl(form, "kind", "財産台帳等で確認した種類", select([["unknown", "未確認"], ["public", "第238条第1項の公有財産"],
          ["goods", "物品"], ["claim", "債権"], ["fund", "基金"], ["outside", "いずれにも該当しない"]]));
        setControl(form, "publicPurpose", "公用・公共用に供している、または供することを決定している", select(factOptions));
      }, (data, _rules, result) => {
        const kinds = { goods: "物品", claim: "債権", fund: "基金" };
        if (Object.hasOwn(kinds, data.kind)) {
          result.append(element("p", `入力上、第237条第1項の財産のうち${kinds[data.kind]}に該当します。`));
          return;
        }
        const scope = { public: "satisfied", outside: "unsatisfied", unknown: "unknown" };
        const check = evaluator.assessScopedRequirement({ inScope: scope[data.kind], requiredFact: data.publicPurpose });
        const labels = {
          satisfied: "入力上、公有財産のうち行政財産に該当します。",
          unsatisfied: "入力上、公有財産のうち普通財産に該当します。",
          "outside-scope": "入力上、第237条第1項に列挙する財産の区分に該当しません。",
          unknown: "帳簿で確認した財産の種類と、公用・公共用への供用や用途決定の記録を照合してください。",
        };
        result.append(element("p", labels[check.status]));
      });
  }
  if (includes("322AC0000000067", "238_4", "1") || includes("322AC0000000067", "238_4", "2")) {
    createFactForm({
      id: "public-property", title: "行政財産の貸付け・私権設定の例外を確認",
      introduction: "行政財産の貸付け・私権設定には制限があります。例外を適用する場合は、個別の類型と条件を確認します。",
      provenance: "例 公有財産台帳、用途決定、貸付・私権設定の契約案と根拠条項",
      facts: {
        trigger: "行政財産について貸付けまたは私権設定を行う案件である",
        exception: "第238条の4第2項から第4項までの該当類型と条件を確認した（第2項では用途・目的を妨げないことを含む）",
      },
      assess: evaluator.assessDutyUnlessExcepted,
      outcomes: {
        satisfied: "入力上、第238条の4第1項により当該行為はできません。同項に違反する行為は同条第6項により無効です。",
        "exception-applies": "入力上、第238条の4第1項の制限の例外に該当します。確認した類型の条件と手続に従ってください。",
        "outside-scope": "入力上、行政財産の貸付け・私権設定として確認する対象外です。",
        unknown: "財産の区分、貸付け等の類型、用途・目的への影響など、適用する条項の条件を確認してください。",
      },
      followup: "行政財産の使用許可には第7項、普通財産の貸付けには第238条の5第1項を確認してください。",
    });
  }
  if (includes("322AC0000000067", "242", "2")) {
    createFactForm({
      id: "audit-deadline", title: "住民監査請求の1年の期間制限と例外を確認",
      introduction: "第242条第2項の期間制限が適用されるか、起算日と請求日、正当な理由を確認します。",
      provenance: "例 対象行為・終了日の証明、請求書の提出記録、事情を示す資料",
      facts: {
        trigger: "対象は第242条第2項の期間制限が適用される事案で、行為のあった日または終わった日から請求時に1年を経過している",
        exception: "1年を経過したことについて、同項ただし書の正当な理由があることを確認した",
      },
      assess: evaluator.assessDutyUnlessExcepted,
      outcomes: {
        satisfied: "入力上、第242条第2項の期間制限にかかります。",
        "exception-applies": "入力上、期間制限のただし書に該当します。",
        "outside-scope": "入力上、第242条第2項の1年経過による制限の前提に該当しません。",
        unknown: "期間制限の適用、起算日、請求日、正当な理由を裏付ける資料を確認してください。",
      },
      followup: "怠る事実への期間制限の適用や正当な理由は個別資料と判例で確認してください。翌年度5月31日の出納閉鎖日は、この請求期間の起算日ではありません。",
    });
  }
  if (includes("322AC0000000067", "236", "1")) {
    createFactForm({
      id: "public-debt-limitation-period", title: "自治体の金銭債権等の5年の消滅時効を確認",
      introduction: "自治体の金銭債権と、自治体に対する金銭債権について、第236条第1項の適用を確認します。",
      provenance: "例 債権台帳、契約書、履行期、法令に基づく納入通知・督促、完成猶予・更新の記録",
      facts: {
        inScope: "自治体の権利または自治体に対する権利で、金銭の給付が目的であり、時効について他の法律に定めがない",
        requiredFact: "権利を行使できる時から5年間行使しておらず、適用される完成猶予・更新等も確認した結果、期間が満了している",
      },
      assess: evaluator.assessScopedRequirement,
      outcomes: {
        satisfied: "入力上、第236条第1項の時効消滅の条件を満たしています。",
        unsatisfied: "入力上、第236条第1項の時効消滅の条件を満たしていません。",
        "outside-scope": "入力上、第236条第1項の5年の取扱いを確認する対象外です。個別の根拠法令を確認してください。",
        unknown: "他の法律の定め、権利行使が可能となった時点、行使・完成猶予・更新の記録を確認してください。",
      },
      followup: "第2項の援用・放棄、第3項の民法準用、第4項の法令に基づく納入通知・督促の更新も確認してください。",
    });
  }
  if (includes("322AC0000000067", "243_2_7", "1") || includes("322CO0000000016", "173_4", "1", "1")) {
    createForm("specific-revenue-local-tax", "地方税等の除外と特定収納事務の条件を確認",
      "地方税共同機構が地方自治法第243条の2の7に基づき取り扱う特定収納事務について確認します。",
      "例 歳入の区分と課税記録、自治体の長による定め、納付方法の記録、適用される総務省令", (form) => {
        setControl(form, "inScope", "地方自治法上の歳入等で、地方税とそれに係る延滞金等、その他施行令第173条の4第1項が掲げる除外対象のいずれにも該当しない", select(factOptions));
        setControl(form, "requiredFact", "省令所定の方法で納付され、第243条の2の7第2項各号に該当するものとして長が定めている", select(factOptions));
      }, (data, rules, result) => {
        if (!rules.hasSpecialCollection) {
          result.append(element("p", "この適用版には、地方自治法の特定歳入等の収納に関する規定がありません。"));
          return;
        }
        const check = evaluator.assessScopedRequirement(data);
        const outcomes = { satisfied: "入力上、特定歳入等の収納の対象となる条件を満たしています。",
          unsatisfied: "入力上、指定・納付方法に関する条件を満たしていません。",
          "outside-scope": "入力上、地方自治法第243条の2の7による特定収納事務の対象外です。",
          unknown: "歳入の区分、除外の有無、長が定めた内容と納付方法を確認してください。" };
        result.append(element("p", outcomes[check.status]),
          element("p", "地方税とそれに係る延滞金などは、地方自治法のこの制度の対象から除かれます。地方税の収納は、地方税法に基づく制度を確認してください。"));
      });
  }
  if (localQuote) {
    createForm("quote-local", "自治体の見積徴取要件を確認",
      "見積先の数と省略条件は、案件に適用される自治体の契約規則・見積徴取要領で確認します。国の法令へのリンクは随意契約の根拠を確認するためのものです。",
      "例 契約規則の条項、見積徴取要領、見積書、省略の決裁", (form) => {
        setControl(form, "confirmed", "適用日、契約区分・金額に対応する自治体の規則・要領を確認した",
          select([["unknown", "未確認"], ["satisfied", "確認済み"]]));
        setControl(form, "exemption", "当該案件は、適用規則で見積徴取を省略できる条件に該当する", select(factOptions));
        field(form, "minimum", "規則・要領で確認した最低見積先数（者）", "text", "例 2");
        field(form, "recorded", "要件に沿う見積書を取得した相手方の数（者）", "text", "例 2");
      }, (data, _rules, result) => {
        const duty = evaluator.assessDutyUnlessExcepted({ trigger: data.confirmed, exception: data.exemption });
        if (duty.status === "exception-applies") {
          result.append(element("p", "入力上、確認した自治体の省略条件に該当します。省略の根拠と決裁を記録してください。"));
          return;
        }
        if (duty.status !== "satisfied") {
          result.append(element("p", "適用される自治体の規則・要領と、見積徴取の省略条件を確認してください。"));
          return;
        }
        const comparison = evaluator.compareAmounts({ estimate: data.minimum, limit: data.recorded });
        const outcomes = {
          satisfied: "入力上、取得した見積先数は確認した最低数を満たしています。",
          unsatisfied: "入力上、取得した見積先数は確認した最低数に達していません。",
          unknown: "適用規則の最低数と、要件に沿う見積書を取得した相手方の数を入力してください。",
        };
        result.append(element("p", outcomes[comparison.status]));
      });
  }
  if (["1", "2", "3", "4"].some((paragraph) => includes("322AC0000000067", "252_36", paragraph))) {
    createChecklistForm("comprehensive-external-audit-contract", "包括外部監査契約の締結手続を確認",
      "例 監査委員の意見書・合議記録、議決書、契約書、締結履歴",
      "都道府県・指定都市・中核市の会計年度、またはその他の市町村が条例で定める対象年度である",
      [["opinion", "締結前に合議による監査委員の意見を聴いた"],
        ["resolution", "締結前に議会の議決を経た"],
        ["party", "当該年度に係る契約を速やかに一の者と締結した"],
        ["renewal", "今回が同一人との連続4回目以降に当たらない"]],
      "自治体区分・条例、契約の相手方と締結履歴を確認してください。契約書・相手方の資格を証する書面は施行令第174条の49の24・第174条の49の25を確認してください。");
  }
  if (includes("322AC0000000067", "252_36", "5") || includes("322CO0000000016", "174_49_24", "1")) {
    createChecklistForm("comprehensive-external-audit-document", "包括外部監査の契約書と契約期間を確認",
      "例 契約書、見積・費用の算定資料、対象年度の記録",
      "包括外部監査契約を締結する案件である",
      [["start", "契約書に契約期間の始期を定めた"],
        ["fee", "契約書に監査費用の算定方法を定めた"],
        ["payment", "契約書に監査費用の支払方法を定めた"],
        ["end", "監査を行うべき会計年度の末日を契約期間の終期としている"]],
      "契約書の記載事項と対象年度を照合してください。資格を証する書面は施行令第174条の49の25を確認してください。");
  }
  if (includes("322AC0000000067", "252_36", "6") || includes("322CO0000000016", "174_49_28", "1", "1")) {
    createChecklistForm("comprehensive-external-audit-notice", "包括外部監査契約の締結後の告示を確認",
      "例 契約書、締結の決裁、告示原文、告示日が分かる記録",
      "包括外部監査対象団体の長が包括外部監査契約を締結した",
      [["timing", "締結後、直ちに告示した"],
        ["period", "契約期間の始期を告示した"],
        ["fee", "監査費用の算定方法と支払方法を告示した"],
        ["name", "契約相手方の氏名を告示した"],
        ["address", "適用版が求める場合に契約相手方の住所を告示した", (rules) => rules.requiresNoticeAddress]],
      "契約書の内容と告示原文を照合し、締結日と告示日を確認してください。");
  }
  if (includes("322AC0000000067", "252_37", "3") || includes("322AC0000000067", "252_37", "5")) {
    createChecklistForm("comprehensive-external-audit-report", "包括外部監査の実施と結果報告の提出を確認",
      "例 外部監査契約書、監査の実施記録、報告書、提出先ごとの記録",
      "包括外部監査契約に基づく監査である",
      [["conducted", "契約期間内に第252条の37第1項の監査を少なくとも1回行った"],
        ["decided", "契約期間内に包括外部監査人が監査結果の報告を決定した"],
        ["submitted", "契約期間内に議会、長、監査委員と関係する委員会等に報告を提出した"]],
      "監査の対象となる特定の事件、第252条の36第7項の契約終期、提出先と提出日を記録で確認してください。");
  }
  if (includes("322AC0000000067", "252_38", "3") || includes("322AC0000000067", "252_38", "6")) {
    const steps = [
      ["report", "監査委員が包括外部監査人の結果報告を受けた", "監査委員が結果報告を公表した"],
      ["notification", "報告を受けた議会、長、委員会等が監査結果に基づき、または参考として措置を講じた",
        "措置を講じた機関が監査委員に通知した"],
      ["publication", "監査委員が措置の通知を受けた", "監査委員が通知に係る事項を公表した"],
    ];
    createForm("comprehensive-external-audit-publication", "包括外部監査の結果公表と措置の通知・公表を確認",
      "結果報告を受けた段階、措置を講じた段階、通知を受けた段階ごとに確認します。",
      "例 報告の受領記録、措置決裁、監査委員への通知書、公表資料", (form) => {
        for (const [name, scope, action] of steps) {
          setControl(form, `${name}Scope`, scope, select(factOptions));
          setControl(form, name, action, select(factOptions));
        }
      }, (data, _rules, result) => {
        const labels = { satisfied: "確認済み", unsatisfied: "条件を満たしていません", unknown: "要確認", "outside-scope": "対象外" };
        const list = element("ul");
        for (const [name, , action] of steps) {
          const check = evaluator.assessScopedRequirement({ inScope: data[`${name}Scope`], requiredFact: data[name] });
          list.append(element("li", `${action} — ${labels[check.status]}`));
        }
        result.append(list);
      });
  }
  if (includes("322AC0000000067", "252_37", "4")) {
    createFactForm({
      id: "external-audit-supported-entities", title: "財政的援助団体等を包括外部監査の対象にできるか確認",
      introduction: "対象団体・事務の範囲と、監査を可能にする条例を照合します。",
      provenance: "例 補助金交付決定、出資・保証・信託関係書類、指定管理協定、条例、監査計画",
      facts: {
        inScope: "対象団体と事務が第252条の37第4項に掲げる類型・関連業務に当たる",
        requiredFact: "監査できる旨を条例で定め、包括外部監査人が必要と認めた",
      },
      assess: evaluator.assessScopedRequirement,
      outcomes: {
        satisfied: "入力上、第252条の37第4項の監査対象とする条件を満たしています。",
        unsatisfied: "入力上、条例または監査の必要性の条件を満たしていません。",
        unknown: "財政的援助等の関係、該当業務、条例と監査人の判断を確認してください。",
        "outside-scope": "入力上、第252条の37第4項の対象団体・業務に当たりません。",
      },
      followup: "出資先・信託の受託者に関する政令上の範囲と、援助等に係る事務の範囲も確認してください。",
    });
  }
  if (includes("322AC0000000067", "252_38", "1")) {
    createChecklistForm("external-audit-inquiry", "包括外部監査の調査等に必要な協議を確認",
      "例 調査の起案、監査委員との協議・合議の記録、協議が調ったことを証する書面",
      "包括外部監査人が監査のため出頭、調査、記録提出または学識経験者等の意見聴取を必要と認めた",
      [["consulted", "監査委員との協議が調い、監査委員の決定を合議で行った"],
        ["certificate", "協議が調ったことを証する書面を監査委員が包括外部監査人に交付した"]],
      "調査等の必要性と、協議・合議・書面交付の記録を照合してください。");
  }
  if (["4", "5", "6"].some((p) => includes("322AC0000000067", "244_2", p))) {
    createChecklistForm("facility-manager-designation", "指定管理者の指定手続を確認",
      "例 施設条例、選定・指定の決裁、議決書、指定通知",
      "施設の設置目的のため必要と認め、法人その他の団体を指定管理者に指定する案件である",
      [["ordinance", "条例で指定の手続、管理の基準、業務の範囲等を定めた"],
        ["period", "指定の期間を定めた"],
        ["resolution", "指定前に議会の議決を経た"]],
      "指定日と議決日、指定期間、条例の対象業務を照合してください。");
  }
  if (includes("322AC0000000067", "244_2", "7")) {
    createChecklistForm("facility-manager-report", "指定管理者の年度終了後の事業報告を確認",
      "例 指定通知、事業報告書、設置自治体への提出記録",
      "指定管理者の管理業務について対象年度が終了した",
      [["prepared", "指定管理者が公の施設の管理業務について事業報告書を作成した"],
        ["submitted", "公の施設を設置した自治体に提出した"]],
      "具体的な提出期限や様式は施設条例や管理協定を確認してください。");
  }
  if (includes("322AC0000000067", "244_2", "8") || includes("322AC0000000067", "244_2", "9")) {
    createChecklistForm("facility-manager-fees", "指定管理者の利用料金と事前承認を確認",
      "例 施設条例、利用料金制の決裁、料金の承認書",
      "利用料金を指定管理者の収入とし、公益上の例外に当たらず、指定管理者が料金を定める案件である",
      [["scheme", "条例の定めに従って指定管理者が料金を定めた"],
        ["approved", "指定管理者が定める料金について、あらかじめ自治体の承認を受けた"]],
      "公益上必要があるとして通常の決定手続を適用しない場合は、その判断と適用条例を確認してください。");
  }
  if (includes("322AC0000000067", "244_2", "10")) {
    createFactForm({
      id: "facility-manager-supervision", title: "指定管理者への報告要求・実地調査・指示の条件を確認",
      introduction: "長または委員会が、施設管理の適正を確保するために行う監督を確認します。",
      provenance: "例 施設条例、管理協定、報告依頼、調査計画、指示書",
      facts: {
        inScope: "長または委員会が指定管理者による公の施設の管理の適正を確保するための案件である",
        requiredFact: "管理業務・経理状況についての報告要求、実地調査または必要な指示に該当する",
      },
      assess: evaluator.assessScopedRequirement,
      outcomes: { satisfied: "入力上、第244条の2第10項に基づく監督の条件を満たしています。",
        unsatisfied: "入力上、第244条の2第10項に基づく監督の条件を満たしていません。",
        unknown: "対象施設・指定管理者、行為の主体、調査等の目的と内容を確認してください。",
        "outside-scope": "入力上、第244条の2第10項の監督を確認する対象外です。" },
      followup: "報告、調査、指示の内容や相手方を、施設条例・管理協定・案件資料で確認してください。",
    });
  }
  if (includes("322AC0000000067", "244_2", "11")) {
    createFactForm({
      id: "facility-manager-revocation", title: "指定管理者の指定取消し・管理業務停止の条件を確認",
      introduction: "第10項の指示に従わないなど、管理を継続することが適当でないと認める事由を確認します。",
      provenance: "例 指示書、管理・経理の調査記録、処分案、施設条例、管理協定",
      facts: {
        inScope: "自治体が、指定管理者の指定取消しまたは期間を定めた管理業務の全部・一部停止を検討している",
        requiredFact: "第10項の指示に従わない、またはその他の事情から管理の継続が適当でないと自治体が認めた",
      },
      assess: evaluator.assessScopedRequirement,
      outcomes: { satisfied: "入力上、第244条の2第11項が定める取消し・停止の事由に該当します。",
        unsatisfied: "入力上、第244条の2第11項が定める取消し・停止の事由に該当しません。",
        unknown: "指示の内容、指定管理者の対応、管理の継続を適当としない理由を確認してください。",
        "outside-scope": "入力上、第244条の2第11項による取消し・停止の確認対象外です。" },
      followup: "処分手続、停止を命ずる場合の期間・範囲、施設利用者への対応は適用する法令・条例・管理協定で確認してください。",
    });
  }
  if (includes("322AC0000000067", "244_2", "2")) {
    createForm("important-facility-consent", "特に重要な公の施設の廃止等に必要な議員の同意を確認",
      "適用条例で対象となる場合に、出席議員の3分の2以上の同意があるかを照合します。",
      "例 施設条例、廃止・利用の議案、議事録、採決記録", (form) => {
        setControl(form, "inScope", "条例で定める特に重要な公の施設を廃止するか、条例で定める長期かつ独占的な利用をさせる案件である", select(factOptions));
        field(form, "present", "採決時の出席議員数", "text", "例 20");
        field(form, "consenting", "同意した議員数", "text", "例 14");
      }, (data, _rules, result) => {
        const check = evaluator.assessFacilityConsent(data);
        const outcomes = {
          satisfied: "入力上、出席議員の3分の2以上の同意があります。",
          unsatisfied: "入力上、出席議員の3分の2以上の同意に達していません。",
          unknown: "施設と利用の区分の根拠となる条例、議事録の出席・同意の人数を確認してください。",
          "outside-scope": "入力上、第244条の2第2項の特別多数を確認する対象外です。",
          "invalid-count": "出席議員数は1人以上、同意数は出席議員数以下で入力してください。",
        };
        result.append(element("p", outcomes[check.status]));
      });
  }
  if (["1", "2", "3"].some((p) => includes("322AC0000000067", "244_3", p))) {
    createChecklistForm("cross-boundary-public-facility", "区域外の施設設置・他団体の施設利用の手続を確認",
      "例 施設の設置案、関係自治体との協議書、各議会の議決書",
      "区域外に公の施設を設けるか、他の自治体の公の施設を自らの住民に利用させる案件である",
      [["resolution", "協議について関係自治体すべての議会の議決を経た"],
        ["agreement", "関係自治体との協議で施設の設置または住民の利用について合意した"]],
      "関係自治体の範囲と各議会の議決、協議書で定めた利用条件を照合してください。");
  }
  if (["2", "3"].some((p) => includes("322AC0000000067", "244", p))) {
    createForm("public-facility-access", "公の施設の利用拒否と不当な差別的取扱いを確認",
      "利用拒否の理由と、利用者間の取扱いをそれぞれ照合します。",
      "例 施設条例、利用申請、拒否理由の通知、利用条件と適用の記録", (form) => {
        setControl(form, "trigger", "自治体または指定管理者が、公の施設の住民による利用を拒否する案件である", select(factOptions));
        setControl(form, "exception", "利用を拒否する正当な理由があると確認した", select(factOptions));
        setControl(form, "inScope", "公の施設の住民による利用に関する取扱いである", select(factOptions));
        setControl(form, "requiredFact", "利用者に対する不当な差別的取扱いに該当すると確認した", select(factOptions));
      }, (data, _rules, result) => {
        const refusal = evaluator.assessDutyUnlessExcepted(data);
        const treatment = evaluator.assessScopedRequirement(data);
        const refusalResult = {
          satisfied: "入力上、第244条第2項により利用を拒否できません。",
          "exception-applies": "入力上、第244条第2項の正当な理由がある場合に該当します。",
          "outside-scope": "入力上、第244条第2項の利用拒否を照合する対象外です。",
          unknown: "利用拒否の有無と、正当な理由を裏付ける資料を確認してください。",
        };
        const treatmentResult = {
          satisfied: "入力上、第244条第3項により禁止される不当な差別的取扱いに該当します。",
          unsatisfied: "入力上、第244条第3項が禁止する不当な差別的取扱いに該当しません。",
          "outside-scope": "入力上、第244条第3項の取扱いを照合する対象外です。",
          unknown: "利用条件と、その条件を個別に適用した記録を確認してください。",
        };
        result.append(element("p", refusalResult[refusal.status]), element("p", treatmentResult[treatment.status]));
      });
  }
  if (includes("322AC0000000067", "244_2", "1")) {
    createFactForm({
      id: "public-facility-ordinance", title: "公の施設の設置・管理に関する条例の要否を確認",
      introduction: "施設の性質と、設置・管理に適用される法律・政令の特則を確認します。",
      provenance: "例 施設の設置案、管理規程、施設条例、特別法令の該当条項",
      facts: {
        trigger: "自治体が住民の福祉の増進を目的として利用に供する公の施設の設置・管理に関する事項である",
        exception: "確認する事項について、法律または法律に基づく政令に特別の定めがある",
      },
      assess: evaluator.assessDutyUnlessExcepted,
      outcomes: {
        satisfied: "入力上、第244条の2第1項により条例で定める必要があります。",
        "exception-applies": "入力上、確認する事項に特別の定めが適用されます。その条項が求める手続を確認してください。",
        "outside-scope": "入力上、公の施設の設置・管理に関する事項として確認する対象外です。",
        unknown: "施設の目的と利用対象、確認する事項、特別の定めの有無を照合してください。",
      },
      followup: "条例で定める事項と特別の定めが及ぶ範囲を、施設の設置案と該当条項で確認してください。",
    });
  }
  container.hidden = !container.childElementCount;
}
