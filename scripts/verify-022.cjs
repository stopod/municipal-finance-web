const assert = require("node:assert/strict");
const fs = require("node:fs");
const {createLawSearch} = require("../law-search.js");
const corpus = fs.readFileSync(require.resolve("../content/law-corpus.js"), "utf8").trim();
const search = createLawSearch(JSON.parse(corpus.slice("const lawCorpus = ".length, -1)));
const previous = "../specs/021-practical-holdout/";
const dir = "../specs/022-intent-search/";
const fixed = require(previous + "results.json");
const fresh = require(previous + "fresh-after.json");
for (const row of [...fixed, ...fresh]) {
  const result = search(row.question);
  const sources = result.evidence.map(({doc}) => doc.law.title + " " + doc.place);
  if (row.matches.source) assert.deepEqual(sources, row.sources, row.question);
}
for (const [question, article] of [
  ["発注した物品の件で相談です。所属長の決裁を得ていません", "232_3"],
  ["決裁を得ていない物品の発注の相談です", "232_3"],
  ["年度末に頼んだ封筒の納入が新年度にずれた", "143"],
  ["前年度の委託料を5月末に振り込む予定。間に合う？", "235_5"],
  ["消耗品を注文した後で起案しても間に合う？", "232_3"],
]) {
  const result = search(question);
  assert.equal(result.evidence[0]?.doc.article, article, question);
  assert.equal(result.points.length, 0);
  assert.match(result.gaps.join(""), /候補にしました/);
}
assert.match(search("昨年度分の支払期限と注文の決裁を確認したい").gaps.join(""), /複数の論点/);
// Exercise word order and distance independently of the scored browser questions.
for (const [clues, article] of [
  [["注文", "稟議"], "232_3"],
  [["年度末", "納入"], "143"],
  [["昨年度", "振込", "締切"], "235_5"],
  [["補修", "緊急"], "167_2"],
  [["研修", "前金"], "232_5"],
  [["車両", "複数年", "賃借"], "234_3"],
]) {
  for (const order of [clues, [...clues].reverse()]) {
    const q = order.join("について事情を確認しているところです。もう一つのキーワードは");
    const answer = search(q);
    assert.equal(answer.evidence[0]?.doc.article, article, q);
    assert(answer.searchHint, q);
  }
}
for (const q of ["家庭で注文した品の決裁", "注文の件", "納品前", "地方自治法第233条第1項"]) {
  assert(!search(q).gaps.join("").includes("候補にしました"), q);
}
if (process.argv.includes("--development")) process.exit(0);

const unseen = require(dir + "unseen-before.json");
const active = "../specs/023-search-clarification/";
const latest = require(active + "unseen-after.json");
const normalize = s => s.normalize("NFKC").replace(/[\s。?、!]/gu, "");
const questions = rows => rows.map(r => r.question);
const catalog = normalize(fs.readFileSync(require.resolve("../content/question-catalog.js"), "utf8"));
assert.equal(unseen.length, 40);
assert.equal(new Set(questions([...fixed, ...fresh, ...unseen]).map(normalize)).size, 180);
assert.deepEqual(questions(unseen), fs.readFileSync(require.resolve(dir + "unseen.txt"), "utf8")
  .trim().split(/\r?\n/).filter((_, i) => i % 3));
for (const q of questions(unseen)) assert(!catalog.includes(normalize(q)), q);

function counts(rows) {
  return Object.fromEntries(Object.keys(rows[0].matches)
    .map(key => [key, rows.filter(row => row.matches[key]).length]));
}
function compare(before, after) {
  assert.deepEqual(questions(after), questions(before));
  console.log(counts(before), counts(after));
  for (const [i, row] of after.entries()) {
    const result = search(row.question);
    const visible = result.clarification ? [] : result.evidence;
    assert.deepEqual(row.sources, visible.map(({doc}) => doc.law.title + " " + doc.place), row.question);
    assert.equal(row.answer.length, result.points.length);
    if (before !== unseen && before[i].matches.source) assert(row.matches.source, row.question);
    if (result.searchHint) {
      assert.equal(row.status, result.searchHint);
      assert.equal(row.answer.length, 0);
      if (result.clarification) assert.equal(row.clarification[0], result.clarification.question);
      else assert(row.guidance.includes(result.gaps[0]), row.question);
      if (row.sources.length) assert(row.guidance.some(s => s.includes(result.localChecks[0])));
    }
    if (before === unseen && (!row.matches.source || !before[i].matches.source)) {
      console.log(row.matches.source ? "gain" : before[i].matches.source ? "loss" : "miss",
        row.question, row.sources[0], row.answer.length);
    }
  }
}
compare(fixed, require(active + "results.json"));
compare(fresh, require(active + "fresh-after.json"));
compare(unseen, latest);
assert(counts(latest).source > counts(unseen).source);

