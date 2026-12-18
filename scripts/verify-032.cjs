const assert = require("node:assert/strict");
const fs = require("node:fs");
const {createLawSearch} = require("../law-search.js");
const corpus = fs.readFileSync(require.resolve("../content/law-corpus.js"), "utf8").trim();
const search = createLawSearch(JSON.parse(corpus.slice("const lawCorpus = ".length, -1)));
const dir = "../specs/032-clause-precision/";
const old = "../specs/031-independent-assessment/";
const previous = "../specs/030-direct-answers/";

// Similar terms should lead to different provisions depending on the procedural stage.
const switchReason = "入札後の随契で当初の予定価格を変更できますか？";
for (const [query, place, prior] of [
  ["落札した会社が契約締結を拒みました", "第167条の2第3項", switchReason],
  ["再入札でも不落です", "第167条の2第2項", switchReason],
  ["不落のまま再入札を終えた場合の随契の履行期限は？", "第167条の2第2項"],
  ["随契で予定価格の変更ができるか。落札者が契約を拒否しました", "第167条の2第3項"],
  ["一般競争の参加資格を公示する根拠は？", "第167条の5第2項"],
  ["使用料を督促してから徴収する延滞金の規定", "第231条の3第2項"],
  ["明許繰越の計算書について書式の規定は？", "第146条第3項"],
  ["予算執行のため補助先に実績報告を求めたい", "第221条第2項"],
  ["旅費の概算払の精算残金を戻入するには？", "第159条第1項"],
  ["出張旅費の概算払の根拠を読みたい", "第162条第1項第1号"],
  ["市営施設の使用料の督促手続を知りたい", "第231条の3第1項"],
]) {
  const r = search(query, prior);
  assert(!r.clarification && !r.unresolved, query);
  assert.equal(r.evidence[0]?.doc.place, place, query);
}
for (const [query, prior] of [
  [switchReason], ["年度末の借入金の扱いを相談したい"],
  ["まだ分かりません", switchReason],
  ["収入と支出の所属年度の両方です", "年度替わりの手数料の処理を相談したい"],
]) {
  const r = search(query, prior);
  assert(r.clarification || r.unresolved, query);
  assert.deepEqual(r.points, [], query);
  assert.deepEqual(r.evidence, [], query);
}

const before = require(old + "results.json");
const after = require(dir + "after/results.json");
const baseline = require(old + "summary.json");
const summary = require(dir + "after/summary.json");
const digest = require("node:crypto").createHash("sha256");
const app = ["index.html", "law-search.js", "search.js", "styles.css"]
  .map(name => fs.readFileSync(require.resolve("../" + name), "utf8").replaceAll("\r", "").trim());
assert.equal(digest.update(app.join("\n")).digest("hex"), after.stamp.app);
assert.equal(before.stamp.cases, after.stamp.cases);
assert.equal(before.stamp.corpus, after.stamp.corpus);
assert.equal(summary.missWithAnswer, 0);
assert(summary.final > baseline.final && summary.first > baseline.first);
assert.equal(summary.editRepeat + summary.selectRepeat, 0);
const target = {
  A3: "第167条の2第3項", B3: "第167条の5第2項", B5: "第167条の2第2項",
  C4: "第221条第2項", D2: "第146条第3項", D7: "第143条第1項", E4: "第159条第1項",
  F9: "第234条の2第1項", H4: "第231条の3第2項", I10: "第230条第1項",
  F1: "第162条第1項第5号", F3: "第163条第1項第2号",
  C2: "第218条第3項", J2: "第233条第6項", I2: "第238条の5第5項",
};
const unrelated = {
  C2: /第218条第4項|第149条/u,
  J2: /第145条/u,
  F9: /第167条の4/u,
  D7: /第177条/u,
  A3: /第234条第4項/u,
  E4: /第162条/u,
};
for (const [i, row] of after.rows.entries()) {
  const {id, initial, selected, edited} = row;
  assert.equal(initial.q, before.rows[i].initial.q);
  if (before.rows[i].selected) assert(selected, id);
  if (initial.prompt) assert.deepEqual(initial.answers, [], id);
  if (!target[id]) continue;
  if (["D7", "F9", "I10"].includes(id)) assert(edited, id);
  for (const state of edited ? [selected, edited].filter(Boolean) : [initial]) {
    assert(state.sources[0]?.title.endsWith(target[id]), id);
    if (state.answers.length) assert(state.answers.some(s => s.includes(target[id])), id);
    if (unrelated[id]) assert(!state.answers.some(s => unrelated[id].test(s)), id);
    if (id === "I2") assert(state.answers.some(s => s.includes("行政財産への準用")), id);
  }
}
const selections = after.rows.filter(r => r.selected).length;
assert.equal(summary.selected, `${selections}/${selections} (100.0%)`);
assert.equal(summary.edited, `${summary.tp}/${summary.tp} (100.0%)`);
assert(summary.tp >= baseline.tp);
const prior = require(dir + "previous/corrected-summary.json");
assert.equal(prior.strict, 100);
assert.equal(prior.edited, "40/40 (100.0%)");
assert.equal(prior.selected, "27/27 (100.0%)");
const {score} = require("./clarification-eval.cjs");
const rows = score(require(dir + "results.json"));
assert.equal(rows.length, 48);
for (const r of rows) {
  assert.equal(r.asked, r.need, r.id);
  assert(r.need ? r.focused && r.selected && r.edited && !r.repeat && !r.selectedRepeat && !r.hasAnswer : r.initial, r.id);
}
for (const name of ["results", "fresh-after", "unseen-after"]) {
  const path = "regression/" + name + ".json";
  assert.deepEqual(require(dir + path), require(previous + path), name);
}
console.log("032 passed: 15 variants, 100 new and 100 previous cases, 48 clarification and 180 practical cases");
