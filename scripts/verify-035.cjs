const assert = require("node:assert/strict");
const fs = require("node:fs");
const {createLawSearch} = require("../law-search.js");
const corpus = fs.readFileSync(require.resolve("../content/law-corpus.js"), "utf8").trim();
const search = createLawSearch(JSON.parse(corpus.slice("const lawCorpus = ".length, -1)));
const dir = "../specs/035-misdirection-guards/";
const before = require("../specs/034-context-answers/results.json");
const after = require(dir + "results.json");
const summary = require(dir + "summary.json");
const review = fs.readFileSync(require.resolve(dir + "review.tsv"), "utf8").trim().split(/\r?\n/);
for (const key of ["cases", "corpus", "rubric"]) assert.equal(after.stamp[key], before.stamp[key]);
assert.equal(summary.fn, 0);
assert(summary.fp <= 10);
assert.equal(summary.tp, 40);
assert.equal(summary.selected, "40/40 (100.0%)");
assert.equal(summary.edited, summary.selected);
assert.equal(summary.selectRepeat + summary.editRepeat, 0);
assert.equal(review.length, 100);
assert(!review.some(line => line.includes("\tW\t")));
const oldReview = fs.readFileSync(require.resolve("../specs/034-context-answers/review.tsv"), "utf8").trim().split(/\r?\n/);
for (const [i, {id,initial,selected,edited}] of after.rows.entries()) {
  assert.equal(initial.q, before.rows[i].initial.q);
  if (oldReview[i].includes("\tW\t") || oldReview[i].includes("\tS\t") || id === "F7")
    assert(review[i].startsWith(id + "\tS\t"), id);
  if (selected) {
    assert(initial.prompt && !initial.answers.length && !initial.sources.length, id);
    assert.deepEqual(selected.answers, edited.answers, id);
    assert(selected.answers.length && selected.guidance.length, id);
  }
  // The live text comparison now runs against the current screens in verify-036.
}
for (const [q, places] of [
  ["町の公金収納を銀行に扱わせるのは任意ですか", ["第235条第2項"]],
  ["県の公金収納を銀行に扱わせるのは義務ですか", ["第235条第1項"]],
  ["都道府県と市町村の公金収納で金融機関の指定は義務か", ["第235条第1項","第235条第2項"]],
  ["指定金融機関の公金事務を監査委員が監査する条件は", ["第235条の2第2項"]],
  ["例月検査の報告先はどこですか", ["第235条の2第3項"]],
  ["住民監査請求で理由なしと認めた場合の通知方法は", ["第242条第5項"]],
]) assert.deepEqual(search(q).points.map(p => p.doc.place), places, q);
for (const q of ["備品の予算が不足しそうです", "納品を控えた備品の相談です", "滞納案件の全体像を確認したい"]) {
  const result = search(q);
  assert(result.clarification?.options.length && !result.points.length && !result.evidence.length, q);
}
assert(!search("年度経過後に歳入不足なら翌年度の予算を繰り上げますか").clarification);
console.log("035 OK: 100 cases, 40 follow-ups, 10 boundary checks");
