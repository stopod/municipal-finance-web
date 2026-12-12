const search = createLawSearch(lawCorpus);
const input = document.querySelector("#query");
const title = document.querySelector("#results-title");
const status = document.querySelector("#status");
const evidence = document.querySelector("#evidence");
const answer = document.querySelector("#answer");
const answerList = document.querySelector("#answer-list");
const localCheck = document.querySelector("#local-check");
const limitations = document.querySelector("#limitations");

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
input.value = query ?? "";
if (query !== null && !query.trim()) status.textContent = "検索する用語や質問を入力してください。";
if (query?.trim()) {
  title.textContent = "検索結果";
  const result = search(query.trim());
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
