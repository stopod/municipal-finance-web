const assert = require("node:assert/strict");
const fs = require("node:fs");
const {createLawSearch} = require("../law-search.js");
const corpus = fs.readFileSync(require.resolve("../content/law-corpus.js"), "utf8").trim();
const search = createLawSearch(JSON.parse(corpus.slice("const lawCorpus = ".length, -1)));
const old = "../specs/022-intent-search/";
const groups = ["results", "fresh-after", "unseen-after"];
const records = groups.flatMap(file => require(old + file + ".json"));
assert.equal(records.length, 180);
for (const q of [
  "次年度まで持ち越したい工事がある。豪雨で現場に入れない",
  "一社だけ辞退した。随契に変えられる？",
  "昨年度分の支払期限と注文の決裁を確認したい",
  "発注数より届いた個数が少ない状態で検収してよい？",
]) {
  const r = search(q);
  assert(r.clarification, q);
  assert.equal(r.points.length, 0);
  assert(r.clarification.options.length >= 2);
  for (const [, followup] of r.clarification.options) {
    const resolved = search(followup);
    assert(resolved.evidence.length && !resolved.clarification, followup);
  }
}
for (const q of ["地方自治法第233条第1項", "少額随意契約", "家庭で使う冷蔵庫を買いたい"]) {
  assert(!search(q).clarification, q);
}
const latest = groups.flatMap(file => require("../specs/023-search-clarification/" + file + ".json"));
assert.deepEqual(latest.map(row => row.question), records.map(row => row.question));
let asked = 0, suppressed = 0, options = 0;
for (const [i, row] of records.entries()) {
  const r = search(row.question);
  const screen = latest[i];
  assert(screen.confidence.includes(r.confidence.reason), row.question);
  assert.equal(screen.matches.source, row.matches.source, row.question);
  if (r.clarification) {
    asked++;
    if (row.answer.length) suppressed++;
    assert.equal(screen.answer.length + screen.sources.length, 0);
    assert.equal(r.points.length, 0);
    assert.deepEqual(screen.clarification, [r.clarification.question, ...r.clarification.options.map(([label]) => label)]);
    for (const [, target] of r.clarification.options) {
      const answer = search(target);
      assert(answer.evidence.length && !answer.clarification, target);
      options++;
    }
  } else {
    assert.deepEqual(screen.sources, row.sources, row.question);
    assert.deepEqual(screen.answer, row.answer, row.question);
    assert.equal(screen.clarification.length, 0);
  }
}
assert.equal(asked, 12);
console.log({asked, suppressed, options});
