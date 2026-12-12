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

function renderQuestionCatalog() {
  const tokens = normalizeQuestion(questionFilter.value).trim().split(/s+/u).filter(Boolean);
  const groups = questionCatalog.groups.map(({ title, topics }) => ({
    title,
    topics: topics.map((topic) => ({
      title: topic.title,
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
    const tally = group.topics.reduce((count, topic) => count + topic.questions.length, 0);
    genre.append(element("summary", `${group.title}（${tally.toLocaleString("ja")}問）`));
    for (const topic of group.topics) {
      const disclosure = element("details");
      disclosure.className = "question-topic";
      const selected = topic.questions.includes(query);
      disclosure.open = revealMatches || selected;
      if (disclosure.open) genre.open = true;
      disclosure.append(element("summary", `${topic.title}（${topic.questions.length.toLocaleString("ja")}問）`));
      function revealQuestions() {
        if (!disclosure.open || disclosure.querySelector("ul")) return;
        const list = element("ul");
        for (const question of topic.questions) {
          const link = element("a", question);
          link.href = `?${new URLSearchParams({ q: question })}#results-title`;
          if (question === query) link.setAttribute("aria-current", "page");
          const item = element("li");
          item.append(link);
          list.append(item);
        }
        disclosure.append(list);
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
input.value = query ?? "";
resultsSection.hidden = query === null;
purchaseGuide.hidden = query !== null;
if (query !== null && !query.trim()) status.textContent = "検索する用語や質問を入力してください。";
if (query?.trim()) {
  const result = search(query.trim());
  const hasPurchaseEvidence = result.points.some(({ doc }) => doc.table === "別表第五" && doc.category?.includes("財産の買入れ"));
  const isSmallContractOverview = query.trim() === "少額随意契約" && result.evidence.some(({ doc }) => (
    doc.law.id === "322CO0000000016" && doc.article === "167_2" && doc.paragraph === "1" && doc.item === "1"
  ));
  purchaseGuide.hidden = !(hasPurchaseEvidence || isSmallContractOverview);
  document.querySelector("#guide-title").textContent = "関連する解説";
  document.querySelector("#source-heading").hidden = !result.evidence.length;
  status.textContent = result.evidence.length
    ? `根拠候補 ${result.evidence.length}件${result.points.length ? "" : "。この検索では要約を表示できません。"}`
    : "質問に対応する根拠を特定できませんでした。用語や条番号を変えるか、e-Govで関連法令を確認してください。";
  renderEvidence(result.evidence);
  renderAnswer(result.points);
  localCheck.hidden = !result.local;
  for (const gap of result.gaps) limitations.append(element("li", gap));
  limitations.hidden = !result.gaps.length;
}
