const assert = require("node:assert/strict");
const fs = require("node:fs");
const {createLawSearch} = require("../law-search.js");
const corpus = fs.readFileSync(require.resolve("../content/law-corpus.js"), "utf8").trim();
const search = createLawSearch(JSON.parse(corpus.slice("const lawCorpus = ".length, -1)));
const bid = "一社だけ辞退した。随契に変えられる？";
const noBid = r => r.evidence.some(({doc}) => doc.article === "167_2" && doc.item === "8");
assert(search(bid).clarification);
for (const q of ["辞退が続き、入札者は一人もいなかった", "一社が辞退し、結局応札者がいませんでした"]) {
  const r = search(q);
  assert(noBid(r) && !r.clarification, q);
}
for (const q of ["一社辞退、他の入札者はいました", "辞退はあったが応札者がいる"]) {
  const r = search(q);
  assert(!r.clarification && !noBid(r) && r.evidence.some(({doc}) => doc.article === "234" && doc.paragraph === "3"), q);
}
for (const q of ["入札者が１社辞退した", "一社が辞退。入札者がいなかったわけではない", "辞退で他の入札者がいるか不明", "一社辞退、入札者はゼロかもしれない", "入札者なしとの情報もあるが他の入札者はいました"]) {
  const r = search(q);
  assert(!noBid(r) && !r.points.length && r.clarification, q);
}
assert(noBid(search("一人もいませんでした", bid)));
assert(!noBid(search("一人もいませんでした")));
assert(search("まだ分かりません", bid).unresolved);
assert(search("使用料です", "滞納分の督促状を出したい").evidence.some(({doc}) => doc.article === "231_3"));
assert(search("一社が辞退したことしか分からない。入札の扱いは？", bid).unresolved);
assert.match(search("給食費の予算を追加したい").clarification.question, /予算/);
const debt = search("給食費の滞納。すぐ差し押さえる？");
assert.match(debt.clarification?.question ?? debt.localChecks.join(""), /債権/);
console.log("Bidder facts, uncertainty, context, intent and repeat guards passed");

const {score} = require("./clarification-eval.cjs");
const before = score(require("../specs/024-clarification-evaluation/results.json"));
const current = require("../specs/025-intent-followup/results.json");
const after = score(current);
for (const [i, row] of after.entries()) {
  assert.equal(row.asked, row.need, row.id);
  if (row.need) {
    assert(row.focused && row.selected && row.edited, row.id);
    assert(!row.repeat && !row.selectedRepeat && !row.hasAnswer, row.id);
  } else assert(row.initial, row.id);
}
for (const field of ["focused", "selected", "edited", "repeat"]) {
  const count = rows => rows.filter(r => r.need && r[field]).length;
  console.log(field, count(before), "->", count(after));
}
for (const file of ["results", "fresh-after", "unseen-after"]) {
  const old = require("../specs/023-search-clarification/" + file + ".json");
  const updated = require("../specs/025-intent-followup/regression/" + file + ".json");
  assert.deepEqual(updated, old, file);
  console.log(file, updated.length, "unchanged");
}
