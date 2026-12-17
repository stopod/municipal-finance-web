const assert = require("node:assert/strict");
const fs = require("node:fs");
const {createLawSearch} = require("../law-search.js");
const corpus = fs.readFileSync(require.resolve("../content/law-corpus.js"),"utf8").trim();
const search = createLawSearch(JSON.parse(corpus.slice("const lawCorpus = ".length,-1)));
const dir = "../specs/027-relevance-routing/";
const before = require(dir+"before/results.json");
const cases = fs.readFileSync(require.resolve("../specs/026-unseen-assessment/cases.txt"),"utf8")
  .trim().split(/\r?\n/).filter(s=>s && !s.startsWith("#")).map(s=>s.split(" "));
function matches(r, ref) {
  const title = ref.replace(/^法/,"地方自治法第").replace(/^令/,"地方自治法施行令第");
  return !r.clarification && !r.unresolved && r.evidence.some(({doc})=>
    new RegExp("^"+title+"(?![0-9]|の[0-9])").test(doc.law.title+doc.place));
}
for (const [i,[ref,q,detail,choice]] of cases.entries()) {
  const id = before.rows[i].id;
  const r = search(q);
  const option = r.clarification?.options.find(([label])=>choice && new RegExp(choice).test(label));
  const answered = detail && r.clarification ? search(detail,q) : r;
  assert.equal(!!r.clarification, !!detail, id);
  assert(matches(answered,ref), id);
  if (detail) assert(option, id);
}
for (const [q, focus] of [
  ["新たに基金の担当者になりました。何から確認する？", /基金/],
  ["監査委員の来庁に向け会計課は何を準備する？", /監査/],
  ["今度の契約の相談をしたい", /契約/]
]) {
  const r = search(q);
  assert.match(r.clarification.question, focus);
  assert.equal(r.evidence.length, 0);
}
for (const [q, place] of [
  ["業者への支払方法として口座振替を使うときの条件は？", "第165条の2第1項"],
  ["特命随契を検討中です。メーカーしか整備できない機器です", "第167条の2第1項第2号"],
  ["使用料と手数料は条例でどう定める？", "第228条第1項"],
  ["歳計現金を確実に保管する原則は？", "第235条の4第1項"]
]) assert.equal(search(q).evidence[0]?.doc.place, place, q);

const baseline = require(dir+"before/summary.json");
const current = require(dir+"after/summary.json");
const screen = require(dir+"after/results.json");
for (const id of ["A7","I7","J9"]) {
  const {initial} = screen.rows.find(row => row.id === id);
  assert(initial.prompt && initial.choices.length >= 2, id);
  assert.deepEqual(initial.answers, [], id);
  assert.deepEqual(initial.sources, [], id);
}
assert(current.final > baseline.final && current.missWithAnswer < baseline.missWithAnswer);
assert.equal(current.strict, 100);
assert.equal(current.selected, "40/40 (100.0%)");
assert.equal(current.edited, "40/40 (100.0%)");
const {score} = require("./clarification-eval.cjs");
const rows = score(require(dir+"results.json"));
assert.equal(rows.length, 48);
for (const r of rows) {
  assert.equal(r.asked, r.need, r.id);
  if (r.need) {
    assert(r.focused && r.selected && r.edited, r.id);
    assert(!r.repeat && !r.selectedRepeat && !r.hasAnswer, r.id);
  } else assert(r.initial, r.id);
}
for (const file of ["results", "fresh-after", "unseen-after"]) {
  const path = "/regression/" + file + ".json";
  assert.deepEqual(require(dir.slice(0,-1)+path), require("../specs/025-intent-followup"+path), file);
}
console.log("027 passed: 100 cases, 7 variants, 48 clarification and 180 practical cases");
