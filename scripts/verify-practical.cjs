const assert = require("node:assert/strict");
const fs = require("node:fs");
const {createLawSearch} = require("../law-search.js");
const before = require("../specs/019-practical-scenarios/results.json");
const corpus = JSON.parse(fs.readFileSync("content/law-corpus.js", "utf8").trim().slice("const lawCorpus = ".length, -1));
const search = createLawSearch(corpus);
const targets = before.filter(row => !row.matches.source && row.answer.length);
assert.equal(targets.length, 37);
for (const {question} of targets) {
  const result = search(question);
  assert(result.localChecks?.length && result.evidence.length, question);
  assert(result.points.every(point => result.evidence.some(e => e.doc === point.doc)), question);
}
for (const [question, article] of [
  ["昨年と同じ会社へ発注したいのですが", "167_2"],
  ["入札にはだれも来ませんでした", "167_2"],
  ["旅費の残額を消耗品費に振り替えたい", "220"],
  ["電子契約の成立時点を教えて", "234"],
]) assert.equal(search(question).evidence[0]?.doc.article, article, question);
assert.equal(search("家庭で去年と同じ業者にお願いしたい").evidence.length, 0);
assert.equal(search("地方自治法第233条第1項").evidence.length, 1);
assert(!search("入札に一社だけ来なかった").evidence.some(({doc}) => doc.article === "167_2" && doc.item === "8"));
const after = require("../specs/020-practical-search/results.json");
assert.deepEqual(after.map(r => r.question), before.map(r => r.question));
for (const [i, row] of after.entries()) {
  if (before[i].matches.source || targets.includes(before[i])) assert(row.matches.source, row.question);
  if (targets.includes(before[i])) {
    const result = search(row.question);
    assert.deepEqual(row.sources, result.evidence.map(({doc}) => doc.law.title + " " + doc.place));
    assert.equal(row.answer.length, result.points.length);
    assert(row.matches.action, row.question);
    assert(row.guidance.some(line => line.includes(result.localChecks[0])), row.question);
    assert(!row.matches.warning, row.question);
  }
}
console.log("37 targets, 63 controls and boundary checks passed");
