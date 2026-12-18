const assert = require("node:assert/strict");
const fs = require("node:fs");
const {createLawSearch} = require("../law-search.js");
const corpus = fs.readFileSync(require.resolve("../content/law-corpus.js"), "utf8").trim();
const search = createLawSearch(JSON.parse(corpus.slice("const lawCorpus = ".length, -1)));
const base = "../specs/028-fresh-assessment/";
const dir = "../specs/029-context-relevance/";
const before = require(base + "results.json");
const after = require(dir + "after/results.json");
const summary = require(dir + "after/corrected-summary.json");
assert.equal(before.stamp.cases, after.stamp.cases);
assert.equal(before.stamp.corpus, after.stamp.corpus);
assert(summary.final > require(base + "corrected-summary.json").final);
assert.equal(summary.missWithAnswer, 0);
assert.equal(summary.edited, "40/40 (100.0%)");
assert.equal(summary.selected, "27/27 (100.0%)");
assert.equal(summary.editRepeat + summary.selectRepeat, 0);
const expected = {
  A2: "第167条の2第1項第9号", G4: "第228条第1項", I2: "第239条第1項", J1: "第166条第1項",
  D9: "第146条第2項", D10: "第143条第1項", I8: "第237条第2項",
  E8: "第232条の4第2項", F9: "第234条の2第1項"
};
for (const [i, row] of after.rows.entries()) {
  const {id, initial, selected, edited} = row;
  assert.equal(initial.q, before.rows[i].initial.q);
  if (before.rows[i].selected) assert(selected, id);
  if (initial.prompt) {
    assert.deepEqual(initial.answers, [], id);
    assert.deepEqual(initial.sources, [], id);
  }
  if (expected[id]) {
    for (const state of edited ? [edited, selected].filter(Boolean) : [initial]) {
      assert(state.sources[0].title.endsWith(expected[id]), id);
      assert(!state.sources.some(s => s.title.endsWith("第167条の2第1項第8号")), id);
    }
  }
}
const budget = "来期の予算が足りません。どうする？";
for (const answer of ["予備費を使いません", "補正予算か予備費か未確認です", "流用と補正予算"]) {
  const result = search(answer, budget);
  assert(result.unresolved && !result.points.length && !result.evidence.length, answer);
}
assert.equal(search("補正予算を編成する予定です", budget).evidence[0].doc.article, "218");
assert.equal(search("会社が落札したが契約の締結を拒否した。随契の条件は？").evidence[0].doc.item, "9");
assert.equal(search("年度替わりの保守費の処理で相談です").evidence.length, 0);
assert.equal(search("メーカーしか修理できません", "設備の契約について相談です").evidence[0].doc.item, "2");

const {score} = require("./clarification-eval.cjs");
const rows = score(require(dir + "results.json"));
assert.equal(rows.length, 48);
for (const r of rows) {
  assert.equal(r.asked, r.need, r.id);
  assert(r.need ? r.focused && r.selected && r.edited && !r.repeat && !r.selectedRepeat && !r.hasAnswer : r.initial, r.id);
}
for (const name of ["results", "fresh-after", "unseen-after"]) {
  const path = "regression/" + name + ".json";
  const old = require("../specs/027-relevance-routing/" + path);
  const updated = require(dir + path);
  assert.equal(updated.length, old.length);
  for (const [i, row] of updated.entries()) {
    const prior = old[i];
    if (prior.confidence !== row.confidence) {
      assert.match(row.question, /繰越明許費の計算書/);
      assert.match(row.confidence, /^根拠を特定/);
    }
    assert.deepEqual(row, {...prior, confidence:row.confidence});
  }
}
console.log("029 passed: 100 questions, 7 variants, 48 clarification and 180 practical cases");
