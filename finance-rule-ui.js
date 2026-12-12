const carryQuestions = {
  expectedUnspent: "経費の性質または予算成立後の事情で、年度内に支出を終えない見込みがある",
  budgetAuthorization: "繰越明許費として予算に定められている",
  commitment: "年度内に支出負担行為をした",
  unavoidable: "避けがたい事故があった",
  unfinishedBecauseOfAccident: "その事故により年度内に支出を終えなかった",
};

function renderFinanceRuleForms(points) {
  const container = document.querySelector("#finance-checks");
  const evaluator = createFinanceRuleEvaluator(financeRuleTables);
  const includes = (law, article, paragraph, item) => points.some(({ doc }) =>
    doc.law.id === law && doc.article === article && doc.paragraph === paragraph && doc.item === item);
  const showsContract = includes("322CO0000000016", "167_2", "1", "1");
  const showsCarry = includes("322AC0000000067", "213", "1") || includes("322AC0000000067", "220", "3");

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

  function addSourceLinks(result, rules) {
    const list = element("ul");
    for (const source of rules.sources) {
      const item = element("li");
      const link = element("a", source.label);
      link.href = source.url;
      item.append(link, `（参照版の施行日 ${source.effective}）`);
      list.append(item);
    }
    result.append(list);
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
    disclosure.append(element("summary", title), element("p", introduction),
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
          setControl(form, name, label, select([
            ["unknown", "未確認"], ["satisfied", "該当する"], ["unsatisfied", "該当しない"],
          ]));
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
  container.hidden = !container.childElementCount;
}
