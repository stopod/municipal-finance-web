const search = createLawSearch(lawCorpus);
const input = document.querySelector("#query");
const resultsSection = document.querySelector(".results");
const status = document.querySelector("#status");
const evidence = document.querySelector("#evidence");
const answer = document.querySelector("#answer");
const answerList = document.querySelector("#answer-list");
const localCheck = document.querySelector("#local-check");
const limitations = document.querySelector("#limitations");
const purchaseGuide = document.querySelector("#article-result");

function element(tag, value = "") {
  const node = document.createElement(tag);
  node.textContent = value;
  return node;
}

function refLink(doc, text = doc.place) {
  const link = element("a", text);
  link.href = "#" + encodeURIComponent(doc.id);
  return link;
}

function renderEvidence(entries) {
  for (const { doc, via } of entries) {
    const card = element("article");
    card.className = "card source";
    card.id = doc.id;
    const label = `${doc.law.title} ${doc.place}`;
    const link = element("a", `e-Gov原文を開く（${doc.place}）`);
    link.href = doc.law.url;
    card.append(element("h4", label), element("p", `参照版の施行日 ${doc.law.effective}`));
    if (via && via !== doc) {
      const from = element("p", "関連箇所 ");
      from.append(refLink(via, `${via.law.title} ${via.place}`));
      card.append(from);
    }
    card.append(element("blockquote", doc.text), link);
    evidence.append(card);
  }
}

function renderAnswer(points) {
  for (const { doc, text } of points) {
    const item = element("li", doc.category && !text.startsWith(doc.category) ? `${doc.category}　${text}` : text);
    item.append(element("br"), refLink(doc, `根拠 ${doc.law.title} ${doc.place}`));
    answerList.append(item);
  }
  answer.hidden = !points.length;
}

const query = new URL(location.href).searchParams.get("q");
const questionIndex = document.querySelector("#question-index");
questionIndex.open = window.matchMedia("(min-width: 56rem)").matches;

const questionFilter = document.querySelector("#question-filter");
const questionCount = document.querySelector("#question-count");
const questionNav = document.querySelector("#question-catalog");
const normalizeQuestion = (text) => text.normalize("NFKC").toLocaleLowerCase("ja");
const questionIdentity = (text) => normalizeQuestion(text).replace(/[\s。.!?！？]+$/u, "");

function questionLink(question) {
  const link = element("a", question);
  link.href = `?${new URLSearchParams({ q: question })}#results-title`;
  if (question === query) link.setAttribute("aria-current", "page");
  return link;
}

function questionList(families, revealMatches) {
  const list = element("ul");
  for (const { primary, variants } of families) {
    const item = element("li");
    item.append(questionLink(primary));
    if (variants.length) {
      const disclosure = element("details");
      disclosure.className = "question-spelling";
      disclosure.open = revealMatches || variants.includes(query);
      disclosure.append(element("summary", `表記違い（${variants.length}問）`));
      const alternatives = element("ul");
      for (const variant of variants) {
        const choice = element("li");
        choice.append(questionLink(variant));
        alternatives.append(choice);
      }
      disclosure.append(alternatives);
      item.append(disclosure);
    }
    list.append(item);
  }
  return list;
}

function renderTopicQuestions(disclosure, topic, revealMatches) {
  const authored = new Set(topic.curated);
  const spellings = new Map();
  for (const question of topic.questions) {
    const key = questionIdentity(question);
    if (!spellings.has(key)) spellings.set(key, []);
    spellings.get(key).push(question);
  }
  const families = [];
  for (const forms of spellings.values()) {
    const curated = forms.find((question) => question === topic.representative) ??
      forms.find((question) => authored.has(question));
    const primary = curated ?? forms[0];
    families.push({ primary, variants: forms.filter((question) => question !== primary) });
  }
  const featured = families.find(({ primary }) => primary === topic.representative) ??
    families.find(({ primary }) => authored.has(primary)) ?? families[0];
  disclosure.append(questionList([featured], revealMatches));
  const alternatives = families.filter((family) => family !== featured);
  if (alternatives.length) {
    const remainder = element("details");
    remainder.className = "question-alternatives";
    remainder.open = revealMatches || alternatives.some(({ primary, variants }) => primary === query || variants.includes(query));
    const count = alternatives.reduce((sum, family) => sum + 1 + family.variants.length, 0);
    remainder.append(element("summary", `検証した別の聞き方（${count.toLocaleString("ja")}問）`));
    remainder.append(questionList(alternatives, revealMatches));
    disclosure.append(remainder);
  }
}

function renderQuestionCatalog() {
  const tokens = normalizeQuestion(questionFilter.value).trim().split(/s+/u).filter(Boolean);
  const groups = questionCatalog.groups.map(({ title, topics }) => ({
    title,
    topics: topics.map((topic) => ({
      title: topic.title,
      curated: topic.curated,
      representative: topic.representative,
      questions: topic.questions.filter((question) => {
        if (!tokens.length) return true;
        const text = normalizeQuestion(`${title} ${topic.title} ${question}`);
        return tokens.every((token) => text.includes(token));
      }),
    })).filter(({ questions }) => questions.length),
  })).filter(({ topics }) => topics.length);
  const total = groups.reduce((count, group) =>
    count + group.topics.reduce((groupCount, topic) => groupCount + topic.questions.length, 0), 0);
  questionCount.textContent = total ? `全${total.toLocaleString("ja")}問` : "該当する質問がありません。";
  const revealMatches = tokens.length > 0 && total <= 40;
  questionNav.replaceChildren();

  for (const group of groups) {
    const genre = element("details");
    genre.className = "question-group";
    genre.append(element("summary", `${group.title}（${group.topics.length}論点）`));
    for (const topic of group.topics) {
      const disclosure = element("details");
      disclosure.className = "question-topic";
      const selected = topic.questions.includes(query);
      disclosure.open = revealMatches || selected;
      if (disclosure.open) genre.open = true;
      disclosure.append(element("summary", topic.title));
      function revealQuestions() {
        if (!disclosure.open || disclosure.children.length > 1) return;
        renderTopicQuestions(disclosure, topic, revealMatches);
      }
      disclosure.addEventListener("toggle", revealQuestions);
      revealQuestions();
      genre.append(disclosure);
    }
    questionNav.append(genre);
  }
}
questionFilter.addEventListener("input", renderQuestionCatalog);
renderQuestionCatalog();
document.querySelector("#search-source-date").textContent = `収録版の選定基準日 ${lawCorpus.asOf}`;
const searchSources = document.querySelector("#search-source-laws");
for (const law of lawCorpus.laws) {
  const link = element("a", `${law.title}（e-Gov原文）`);
  link.href = law.url;
  const item = element("li");
  item.append(link, element("span", `参照版の施行日 ${law.effective}`));
  searchSources.append(item);
}
input.value = query ?? "";
resultsSection.hidden = query === null;
purchaseGuide.hidden = query !== null;
function renderDecisionCoverage(question) {
  const key = questionIdentity(question);
  const topic = questionCatalog.groups.filter(({ title }) => title !== "前提確認・対象外の例")
    .flatMap(({ topics }) => topics)
    .find(({ questions }) => questions.some((entry) => questionIdentity(entry) === key));
  if (!topic) return;
  const panel = document.querySelector("#decision-coverage");
  const decision = topic.decision;
  const guide = decision?.formId && document.getElementById(decision.formId);
  if (guide) {
    const isForm = guide.matches("form");
    const link = element("a", `${isForm ? "条件判定" : "確認事項"}：${decision.title}`);
    link.href = `#${guide.id}`;
    if (isForm) link.addEventListener("click", () => { guide.closest("details").open = true; });
    panel.append(link);
  } else if (decision?.formId) {
    panel.append(element("p", "この検索では判定に必要な根拠を確認できませんでした。"));
  } else if (decision?.materials) {
    panel.append(element("p", "自治体の資料で条件の確認が必要です。"));
  } else {
    panel.append(element("p", "この論点全体を対象とする条件判定は未実装です。"));
  }
  if (decision?.materials && !guide?.matches(".finance-checklist")) panel.append(element("p", `確認資料　${decision.materials}`));
  panel.hidden = false;
}
function renderConfidence({confidence, clarification, unresolved, alternatives}) {
  const labels = {direct: "根拠を特定", candidate: "関連する候補", weak: "追加確認が必要", none: "該当なし"};
  const info = document.querySelector("#confidence");
  info.append(element("strong", labels[confidence.level]), confidence.reason);
  info.hidden = false;
  const original = new URL(location.href).searchParams.get("from");
  if (original && original !== query) {
    const back = document.querySelector("#original-question");
    const link = questionLink(original);
    back.append("元の質問に戻る　", link);
    back.hidden = false;
  }
  if (!clarification && !unresolved) return;
  document.querySelector("#clarification").hidden = false;
  document.querySelector("#followup-title").textContent = unresolved
    ? (alternatives.length ? "確認できる手続" : "手続名や条番号で検索") : clarification.question;
  const options = document.querySelector("#followup-options");
  const from = unresolved && original ? original : query;
  const url = q => `?${new URLSearchParams({q, from})}#results-title`;
  for (const [label, target] of clarification?.options ?? alternatives) {
    const link = element("a", label);
    link.href = `?${new URLSearchParams({q: target, from, choice: label})}#results-title`;
    options.append(link);
  }
  const edit = document.querySelector("#refined-query");
  edit.value = query;
  edit.addEventListener("input", () => edit.setCustomValidity(""));
  document.querySelector("#refine").addEventListener("submit", event => {
    event.preventDefault();
    if (!edit.value.trim() || edit.value.trim() === query.trim()) {
      edit.setCustomValidity("対象や状況を補足してから再検索してください。");
      edit.reportValidity();
      return;
    }
    location.assign(url(edit.value.trim()));
  });
}
if (query !== null && !query.trim()) status.textContent = "検索する用語や質問を入力してください。";
if (query?.trim()) {
  const params = new URL(location.href).searchParams;
  const result = search(query.trim(), params.get("from"), params.get("choice"));
  const pending = result.clarification || result.unresolved;
  const hasPurchaseEvidence = result.points.some(({ doc }) => doc.table === "別表第五" && doc.category?.includes("財産の買入れ"));
  const isSmallContractOverview = query.trim() === "少額随意契約" && result.evidence.some(({ doc }) => (
    doc.law.id === "322CO0000000016" && doc.article === "167_2" && doc.paragraph === "1" && doc.item === "1"
  ));
  purchaseGuide.hidden = !(hasPurchaseEvidence || isSmallContractOverview);
  document.querySelector("#guide-title").textContent = "関連する解説";
  document.querySelector("#source-heading").hidden = !result.evidence.length;
  status.textContent = result.searchHint ?? (result.evidence.length
    ? `根拠候補 ${result.evidence.length}件${!result.points.length ? "。この検索では要約を表示できません。"
      : result.gaps.length ? "。確認できた範囲の要点です。未確認の事項も参照してください。" : ""}`
    : "質問に対応する根拠を特定できませんでした。用語や条番号を変えるか、e-Govで関連法令を確認してください。");
  renderConfidence(result);
  renderEvidence(result.evidence);
  if (pending && result.evidence.length) {
    const details = element("details");
    details.append(element("summary", "語句が一致した参考条文を表示（関連性は未確認）"));
    evidence.before(details);
    details.append(evidence);
    document.querySelector("#source-heading").hidden = true;
  }
  renderAnswer(result.points);
  if (!pending) {
    renderFinanceRuleForms(result, query);
    renderDecisionCoverage(query);
  }
  localCheck.hidden = !result.local;
  if (result.localChecks?.length) {
    localCheck.querySelector("ul").replaceChildren(...result.localChecks.map((check) => element("li", check)));
  }
  for (const gap of result.gaps) limitations.append(element("li", gap));
  limitations.hidden = !result.gaps.length;
}
