const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {createLawSearch} = require("../law-search.js");
const root = path.join(__dirname, "..");
const dir = path.join(root, "specs/021-practical-holdout");
const read = file => fs.readFileSync(file, "utf8").trim();
const search = createLawSearch(JSON.parse(read(path.join(root, "content/law-corpus.js")).slice("const lawCorpus = ".length, -1)));
const before = require("../specs/020-practical-search/results.json");
// Compare the active browser run with the original 020 and 021 baselines.
const active = path.join(root, "specs/022-intent-search");
const after = require(path.join(active, "results.json"));
const original = require(path.join(dir, "fresh-before.json"));
const current = require(path.join(active, "fresh-after.json"));
const questions = rows => rows.map(r => r.question);
const normalized = s => s.normalize("NFKC").replace(/[\s。?、！!]/gu, "");
assert.equal(before.length, 100);
assert.equal(original.length, 40);
assert.deepEqual(questions(after), questions(before));
assert.deepEqual(questions(current), questions(original));
assert.deepEqual(questions(current), read(path.join(dir, "fresh.txt")).split(/\r?\n/).filter((_, i) => i % 3));
assert.equal(new Set(questions([...before, ...current]).map(normalized)).size, 140);
const catalog = normalized(read(path.join(root, "content/question-catalog.js")));
for (const q of questions(current)) assert(!catalog.includes(normalized(q)), q);

for (const [i, prior] of before.entries()) {
  const row = after[i];
  if (prior.matches.source) {
    assert.deepEqual(row, prior, row.question);
    continue;
  }
  assert(row.matches.action && !row.matches.warning, row.question);
  const result = search(row.question);
  assert(result.localChecks?.length, row.question);
  assert(row.guidance.some(s => s.includes(result.localChecks[0])), row.question);
  if (prior.topic === "入札不調") {
    assert.equal(row.sources.length + row.answer.length, 0);
    assert.match(row.guidance.join(""), /開札調書.*他の入札者/);
  } else assert(row.matches.source, row.question);
  if (prior.topic === "見積") assert.match(row.guidance.join(""), /見積先の数.*契約規則/);
}
for (const row of [...after, ...current]) {
  const result = search(row.question);
  assert.deepEqual(row.sources, result.evidence.map(({doc}) => doc.law.title + " " + doc.place), row.question);
  assert.equal(row.answer.length, result.points.length, row.question);
}
for (const rows of [before, after, original, current]) {
  console.log(rows.length, Object.fromEntries(Object.keys(rows[0].matches)
    .map(key => [key, rows.filter(row => row.matches[key]).length])));
}
for (const [i, row] of current.entries()) {
  if (!row.matches.source || !original[i].matches.source)
    console.log(original[i].matches.source ? "lost" : row.matches.source ? "new" : "miss",
      row.question, row.sources[0], row.answer.length);
}
