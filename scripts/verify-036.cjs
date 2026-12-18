const assert = require("node:assert/strict");
const fs = require("node:fs");
const {createLawSearch} = require("../law-search.js");
const corpus = fs.readFileSync(require.resolve("../content/law-corpus.js"), "utf8").trim();
const search = createLawSearch(JSON.parse(corpus.slice("const lawCorpus = ".length, -1)));
const dir = "../specs/036-direct-completeness/";
const old = "../specs/035-misdirection-guards/";
const before = require(old + "results.json");
const after = require(dir + "results.json");
const summary = require(dir + "summary.json");
const grades = folder => fs.readFileSync(require.resolve(folder + "review.tsv"), "utf8").trim().split(/\r?\n/);
const review = grades(dir);
const previous = grades(old);
for (const key of ["cases", "corpus", "rubric"]) assert.equal(after.stamp[key], before.stamp[key]);
assert.equal(summary.fn + summary.fp + summary.selectRepeat + summary.editRepeat, 0);
assert.equal(summary.tp, 40);
assert.equal(summary.strict, 100);
assert.equal(summary.selected, "40/40 (100.0%)");
assert.equal(summary.edited, summary.selected);
assert.equal(after.rows.length, 100);
let improved = 0;
for (const [i, row] of after.rows.entries()) {
  const {id,initial,selected,edited} = row;
  assert.equal(initial.q, before.rows[i].initial.q);
  assert(review[i].startsWith(id + "\tS\t"), id);
  if (previous[i].includes("\tS\t")) assert.deepEqual(row, before.rows[i], id);
  else {
    improved++;
    assert(!initial.prompt && initial.answers.length && initial.sources.length, id);
    const direct = search(initial.q);
    assert.equal(direct.points[0].doc, direct.evidence[0].doc);
  }
  if (selected) assert.deepEqual(selected.answers, edited.answers, id);
  const result = search(edited?.q ?? initial.q, edited ? initial.q : undefined);
  for (const {text} of result.points)
    assert((edited || initial).answers.some(answer => answer.includes(text)), id);
}
assert.equal(improved, 15);
for (const [query, place, condition] of [
  ["書面の契約書は相手だけの記名押印で確定しますか", "第234条第5項", /委任.*双方/],
  ["緊急の随意契約に必要な要件は何ですか", "第167条の2第1項第5号", /競争入札/],
  ["総合評価の指名競争で業者へ何を知らせるか", "第167条の12第4項", /落札者決定基準/],
  ["交付金は概算払いの対象ですか", "第162条第1項第3号", /交付金/],
  ["出納を閉じるのは何月ですか", "第235条の5第1項", /翌年度の5月31日/],
]) {
  const result = search(query);
  assert.equal(result.points[0]?.doc.place, place, query);
  assert.match(result.points[0].text, condition);
}
console.log("036 OK: 85 unchanged, 15 improved, 5 variants");
