const assert = require("node:assert/strict");
const fs = require("node:fs");
const {createLawSearch} = require("../law-search.js");
const corpus = fs.readFileSync(require.resolve("../content/law-corpus.js"), "utf8").trim();
const search = createLawSearch(JSON.parse(corpus.slice("const lawCorpus = ".length, -1)));
const before = require("../specs/033-answer-sufficiency/results.json");
const dir = "../specs/034-context-answers/";
const after = require(dir + "results.json");
const summary = require(dir + "summary.json");
const review = fs.readFileSync(require.resolve(dir + "review.tsv"), "utf8").trim().split(/\r?\n/);
assert.equal(after.stamp.cases, before.stamp.cases);
assert.equal(after.stamp.rubric, before.stamp.rubric);
assert.equal(after.stamp.corpus, before.stamp.corpus);
assert.equal(after.rows.length, 100);
assert(summary.final >= 78);
assert.equal(summary.selected, "35/35 (100.0%)");
assert.equal(summary.edited, summary.selected);
assert(review.filter(line => line.includes("\tS\t")).length >= 70);
let count = 0;
for (const [i, {id, initial, selected, edited}] of after.rows.entries()) {
  assert.deepEqual(initial, before.rows[i].initial, id);
  if (!before.rows[i].selected) continue;
  count++;
  assert.equal(selected.q, before.rows[i].selected.q);
  assert(selected.answers.length && selected.guidance.length, id);
  assert.deepEqual(selected.answers, edited.answers, id);
  assert.deepEqual(selected.guidance, edited.guidance, id);
  assert(review[i].startsWith(id + "\tS\t"), id);
  const live = search(edited.q, initial.q);
  assert(live.local && live.localChecks.length && live.points.length, id);
  for (const {doc,text} of live.points) {
    assert(live.evidence.some(entry => entry.doc === doc), id);
    assert(edited.answers.some(answer => answer.includes(text)), id);
  }
  if (selected.q.startsWith("地方自治法")) assert.deepEqual(search(selected.q).points, []);
}
assert.equal(count, 35);
const fund = after.rows.find(row => row.id === "I10").initial.q;
for (const reply of ["基金の運用ではない", "運用か処分か不明", "運用と処分を調べます"]) {
  const result = search(reply, fund);
  assert(result.unresolved && !result.points.length && !result.evidence.length, reply);
}
const unrelated = "地方自治法第217条";
assert.deepEqual(search(unrelated, fund), search(unrelated));
const bid = after.rows.find(row => row.id === "B7").initial.q;
const options = search(bid).clarification.options;
for (const [label,target] of options) {
  assert(search(target, bid, label).confidence.reason.includes(label));
  assert(!search(target, bid, "任意の文字列").confidence.reason.includes("任意の文字列"));
}
console.log("034 OK: 100 initial screens unchanged, 35 choice and text answer pairs, context guards");
