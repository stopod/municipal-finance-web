const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const { mkdtempSync, readFileSync, rmdirSync, unlinkSync, writeFileSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join, resolve } = require("node:path");

const files = process.argv.slice(2).map((path) => resolve(path));
assert.equal(files.length, 3, "指定順: 改正前コーパス、改正後コーパス、現行コーパス");
const runner = join(__dirname, "finance-rule-sources.cjs");
const run = (...args) => {
  const result = spawnSync(process.execPath, [runner, ...args], { encoding: "utf8" });
  if (result.error) throw result.error;
  return result;
};

const reviewed = run("check", ...files);
assert.equal(reviewed.status, 0, reviewed.stderr);
const operatingDocumentsChanges = run("compare", files[1], files[2]);
assert.equal(operatingDocumentsChanges.status, 0, operatingDocumentsChanges.stderr);
for (const [rule, paragraph] of [["corporation-operating-documents", "1"], ["real-estate-trust-operating-documents", "2"]]) {
  const { changedSources } = JSON.parse(operatingDocumentsChanges.stdout).changes.find((entry) => entry.rule === rule);
  assert.equal(changedSources.length, 1);
  assert.equal(changedSources[0].status, "renumbered");
  assert.equal(changedSources[0].beforeReference, `322CO0000000016:173_5:${paragraph}`);
  assert.equal(changedSources[0].afterReference, `322CO0000000016:173_6:${paragraph}`);
}
const source = readFileSync(files[2], "utf8").trim();
const prefix = "const lawCorpus = ";
assert.ok(source.startsWith(prefix) && source.endsWith(";"));
const corpus = JSON.parse(source.slice(prefix.length, -1));
const act = corpus.laws.find(({ id }) => id === "322AC0000000067");
const provision = act.units.find(({ article, paragraph, item }) => article === "235_2" && paragraph === "1" && !item);
assert.ok(provision);
provision.text += "（変更検出のテスト）";

const folder = mkdtempSync(join(tmpdir(), "municipal-rule-review-"));
const changed = join(folder, "law-corpus.js");
try {
  writeFileSync(changed, `${prefix}${JSON.stringify(corpus)};\n`);
  const review = run("compare", files[2], changed);
  assert.equal(review.status, 0, review.stderr);
  const changes = JSON.parse(review.stdout).changes.filter(({ changedSources }) => changedSources.length);
  assert.deepEqual(changes.map(({ rule }) => rule), ["cash-inspection"]);
  assert.equal(changes[0].changedSources[0].status, "changed");
  assert.ok(changes[0].changedSources[0].searchTopics.includes("cash-audit"));

  const rejected = run("check", files[0], files[1], changed);
  assert.notEqual(rejected.status, 0);
  assert.ok(rejected.stderr.includes(`根拠本文の再確認が必要: ${corpus.asOf} / cash-inspection`), rejected.stderr);

  const renumbered = JSON.parse(source.slice(prefix.length, -1));
  const order = renumbered.laws.find(({ id }) => id === "322CO0000000016");
  const expense = order.units.find(({ article, paragraph, item, subitem }) =>
    article === "161" && paragraph === "1" && item === "1" && !subitem);
  assert.ok(expense);
  expense.item = "999";
  writeFileSync(changed, `${prefix}${JSON.stringify(renumbered)};\n`);
  const renumbering = run("compare", files[2], changed);
  assert.equal(renumbering.status, 0, renumbering.stderr);
  const affected = JSON.parse(renumbering.stdout).changes.filter(({ changedSources }) => changedSources.length);
  assert.deepEqual(affected.map(({ rule }) => rule).sort(),
    ["cash-advance-expense-eligibility", "funds-outsourced-payments", "other-municipality-advance"]);
  const unreviewedNumber = run("check", files[0], files[1], changed);
  assert.notEqual(unreviewedNumber.status, 0);
  assert.match(unreviewedNumber.stderr, /参照条項を確認できません: 第161条第1項第1号/u);

  const notYetEffective = JSON.parse(source.slice(prefix.length, -1));
  notYetEffective.laws.find(({ id }) => id === "322AC0000000067").effective = "9999-01-01";
  writeFileSync(changed, `${prefix}${JSON.stringify(notYetEffective)};\n`);
  const premature = run("check", files[0], files[1], changed);
  assert.notEqual(premature.status, 0);
  assert.match(premature.stderr, /施行日前を含む適用期間/u);
} finally {
  unlinkSync(changed);
  rmdirSync(folder);
}
console.log("Reviewed files, unreviewed text, renumbering, and future effective date checks passed.");
