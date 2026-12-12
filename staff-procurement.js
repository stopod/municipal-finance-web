const procurement = akitaProcurement;
const caseDate = document.querySelector("#case-date");
const caseStatus = document.querySelector("#case-status");
const memo = document.querySelector("#staff-memo");
const copyStatus = document.querySelector("#copy-status");

const references = [
  { lawId: "322AC0000000067", article: "234", paragraph: "2", location: "第234条第2項" },
  { lawId: "322CO0000000016", article: "167_2", paragraph: "1", item: "1", location: "第167条の2第1項第1号" },
  { lawId: "322CO0000000016", table: "別表第五", location: "別表第五「二 財産の買入れ」" },
];

function makeElement(tag, text) {
  const element = document.createElement(tag);
  element.textContent = text;
  return element;
}

function referenceLink(label, url) {
  const link = makeElement("a", label);
  link.href = url;
  link.rel = "noreferrer";
  return link;
}

function nationalReference(reference) {
  const law = lawCorpus.laws.find(({ id }) => id === reference.lawId);
  const unit = law?.units.find((candidate) => reference.table
    ? candidate.table === reference.table && candidate.category?.includes("財産の買入れ")
    : candidate.article === reference.article && candidate.paragraph === reference.paragraph &&
       (candidate.item ?? "") === (reference.item ?? ""));
  return unit ? { law, label: `${law.title} ${reference.location}` } : null;
}

const national = references.map(nationalReference);
const nationalList = document.querySelector("#national-sources");
const municipalList = document.querySelector("#municipal-sources");
document.querySelector("#staff-scope").textContent = `検証対象は${procurement.scope}です。所属部局への適用は担当部署に確認してください。`;
document.querySelector("#staff-checked").textContent = `公開例規を確認した日 ${procurement.checkedOn}。例規集へのリンクは掲載中の本文を開きます。`;

for (const entry of national) {
  const item = makeElement("li", "");
  if (entry) {
    item.append(referenceLink(entry.label, entry.law.url), " ", `参照版の施行日 ${entry.law.effective}`);
  } else {
    item.textContent = "国の根拠の一部を収録データで特定できません。e-Gov原文で確認してください。";
  }
  nationalList.append(item);
}

for (const check of procurement.checks) {
  const source = procurement.sources[check.source];
  const card = makeElement("article", "");
  card.className = "card";
  const label = `${source.name} ${check.location}`;
  card.append(makeElement("h3", check.title), makeElement("p", check.text), referenceLink(label, source.url));
  municipalList.append(card);
}

function dateStatus(date) {
  const followUp = "正式な適用版、附則と経過措置を確認してください。";
  if (!date) return `案件の日付が未入力のため、適用版は未確認です。${followUp}`;
  if (date < procurement.checkedOn) return `${date} 時点の旧版・改正履歴は未確認です。${followUp}`;
  if (date > procurement.checkedOn) return `${date} は公開例規の確認日より後の日付です。将来の改正を含む適用版は未確認です。${followUp}`;
  return `${date} は公開例規の確認日です。案件への適用は未確認です。${followUp}`;
}

function updateMemo() {
  const status = dateStatus(caseDate.value);
  caseStatus.textContent = status;
  copyStatus.textContent = "";
  const nationalLines = national.map((entry, index) => entry
    ? `- ${entry.label}（${entry.law.revision}、施行日 ${entry.law.effective}）\n  ${entry.law.url}`
    : `- ${references[index].location} は収録版で未確認`);
  const localLines = procurement.checks.map((check) => {
    const source = procurement.sources[check.source];
    const identifier = source.identifier ? `（${source.identifier}）` : "";
    return `- ${source.name}${identifier} ${check.location}\n  ${check.text}\n  ${source.url}`;
  });
  memo.value = [
    "物品購入の下調べ・起案相談用メモ",
    `対象　${procurement.scope}`,
    `案件の時点　${caseDate.value || "未入力"}`,
    `適用確認　${status}`,
    "",
    "国の根拠と参照版",
    ...nationalLines,
    "",
    `秋田市公開例規（確認日 ${procurement.checkedOn}）`,
    ...localLines,
    "",
    "追加確認事項",
    ...procurement.followUp.map((item) => `- ${item}`),
  ].join("\n");
}

caseDate.addEventListener("input", updateMemo);
document.querySelector("#copy-memo").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(memo.value);
    copyStatus.textContent = "確認メモをコピーしました。";
  } catch {
    memo.focus();
    memo.select();
    if (document.execCommand("copy")) copyStatus.textContent = "確認メモをコピーしました。";
    else copyStatus.textContent = "メモを選択しました。端末のコピー操作でコピーしてください。";
  }
});
updateMemo();
