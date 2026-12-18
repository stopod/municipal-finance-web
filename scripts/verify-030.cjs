const assert = require("node:assert/strict");
const fs = require("node:fs");
const {createLawSearch} = require("../law-search.js");
const corpus = fs.readFileSync(require.resolve("../content/law-corpus.js"), "utf8").trim();
const search = createLawSearch(JSON.parse(corpus.slice("const lawCorpus = ".length, -1)));
const base = "../specs/029-context-relevance/";
const dir = "../specs/030-direct-answers/";
const before = require(base + "after/results.json");
const after = require(dir + "after/results.json");
const summary = require(dir + "after/corrected-summary.json");
assert.equal(before.stamp.cases, after.stamp.cases);
assert.equal(before.stamp.corpus, after.stamp.corpus);
assert.equal(summary.directFirst, 60);
assert.equal(summary.strict, 100);
assert.equal(summary.edited, "40/40 (100.0%)");
assert.equal(summary.selected, "27/27 (100.0%)");
assert.equal(summary.editRepeat + summary.selectRepeat, 0);
let resolved = 0;
for (const [i, {id, initial}] of after.rows.entries()) {
  const prior = before.rows[i].initial;
  assert.equal(initial.q, prior.q, id);
  if (Number(id.slice(1)) > 6) {
    assert(initial.prompt && !initial.answers.length && !initial.sources.length, id);
    continue;
  }
  assert(!initial.prompt && initial.sources.length, id);
  if (prior.prompt) {
    assert(initial.answers.length, id);
    resolved++;
  }
  if (id === "E1") assert(initial.sources.every(s => s.title.includes("第232条の5")), id);
  if (id === "C3" || id === "F6") {
    const count = id === "C3" ? 7 : 17;
    for (let item = 1; item <= count; item++)
      assert(initial.sources.some(s => s.title.endsWith("第" + item + "号")), id);
  }
}
assert.equal(resolved, 21);
for (const [q, place] of [
  ["一般競争入札で総合評価を使う手続を整理したい", "第167条の10の2第1項"],
  ["施設利用の使用料を滞納した場合の督促", "第231条の3第1項"],
  ["事故繰り越しの法的根拠は？", "第220条第3項"],
  ["一般会計の予算を構成するものは何？", "第215条第1項"],
  ["貸付金の返済を督促したい", "第171条第1項"],
  ["業者への代金を口座に振り替える場合は？", "第165条の2第1項"],
  ["支出の誤払いで戻入する際は？", "第159条第1項"],
  ["普通財産を貸し付ける場合の規定は？", "第238条の5第1項"],
  ["歳入の過納金の払い戻しについて調べたい", "第165条の6第1項"],
  ["決算後に監査委員の審査に付す書類を確認したい", "第233条第2項"]
]) {
  const result = search(q);
  assert(!result.clarification, q);
  assert.equal(result.evidence[0]?.doc.place, place, q);
}
for (const q of ["契約のことを相談したい", "開札時に一社が辞退しました。次の手順は？",
  "市役所の予算をどうしたらよいですか？", "市有地のことで相談を受けた"]) {
  const result = search(q);
  assert(result.clarification && !result.points.length, q);
}
const {score} = require("./clarification-eval.cjs");
const previous = score(require(base + "results.json"));
const current = require(dir + "results.json");
const deadline = current.rows.find(r => r.id === "H3" && !r.need);
assert.match(deadline.initial.answers[0], /五月三十一日.*閉鎖/u);
assert.deepEqual(score(current), previous.map(r =>
  r.id === "H3" && !r.need ? {...r, hasAnswer:true} : r));
for (const name of ["results", "fresh-after", "unseen-after"]) {
  const path = "regression/" + name + ".json";
  assert.deepEqual(require(dir + path), require(base + path), name);
}
console.log("030 passed: 21 resolved, 100 questions, 14 variants, 48 clarification and 180 practical cases");
