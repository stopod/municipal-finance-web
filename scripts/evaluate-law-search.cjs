const assert = require("node:assert/strict");
const { readFileSync, writeFileSync } = require("node:fs");
const { join, resolve } = require("node:path");
const { parseArgs } = require("node:util");
const standardBenchmarks = require("../evaluation/benchmarks.cjs");
const discoveryBenchmarks = require("../evaluation/discovery-benchmarks.cjs");
const comparisonBenchmarks = require("../evaluation/comparison-benchmarks.cjs");
const expandedPrompts = require("../evaluation/expanded-prompts.cjs");
const { generate } = require("../evaluation/generate.cjs");
const { createLawSearch } = require("../law-search.js");

const { values } = parseArgs({
  options: {
    set: { type: "string", default: "development" },
    suite: { type: "string", default: "original" },
    seed: { type: "string", default: "initial" },
    count: { type: "string", default: "12" },
    json: { type: "string" },
    exclude: { type: "string", multiple: true, default: [] },
    strict: { type: "boolean", default: false },
  },
});
assert.ok(["development", "holdout", "generated", "followup"].includes(values.set), "Use --set development, holdout, generated or followup");
assert.ok(["original", "expanded", "discovery", "comparison"].includes(values.suite), "Use --suite original, expanded, discovery or comparison");
const manualOnly = ["discovery", "comparison"].includes(values.suite);
assert.ok(values.suite !== "expanded" || values.set === "generated", "--suite expanded requires --set generated");
assert.ok(!manualOnly || values.set !== "generated", "Discovery and comparison use manual questions");
assert.ok(values.set !== "followup" || manualOnly, "--set followup requires a manual-question suite");
const benchmarks = { discovery: discoveryBenchmarks, comparison: comparisonBenchmarks }[values.suite] ?? standardBenchmarks;
const count = Number(values.count);
assert.ok(Number.isSafeInteger(count) && count > 0, "Use a positive integer for --count");
const corpusSource = readFileSync(join(__dirname, "../content/law-corpus.js"), "utf8").trim();
assert.match(corpusSource, /^const lawCorpus = \{.+\};$/su);
const corpus = JSON.parse(corpusSource.slice("const lawCorpus = ".length, -1));
const search = createLawSearch(corpus);

function documentId(doc) {
  return doc.table
    ? `${doc.law.id}:${doc.table}:${doc.row}`
    : [doc.law.id, doc.article, doc.paragraph, doc.item, doc.subitem].filter(Boolean).join(":");
}

function evaluate(benchmark, query) {
  const answer = search(query);
  const evidence = answer.evidence.map(({ doc }) => documentId(doc));
  const points = answer.points.map(({ doc, text }) => ({ reference: documentId(doc), text }));
  const text = points.map((point) => point.text).join("\n");
  const warnings = [...answer.gaps];
  if (!evidence.length) warnings.push("質問に対応する根拠を特定できませんでした");
  const failures = [];
  function flag(category, detail) { failures.push({ category, detail }); }
  for (const reference of benchmark.required ?? []) {
    if (!evidence.includes(reference)) flag("missing_evidence", reference);
  }
  for (const [label, expectation] of Object.entries(benchmark.conditions ?? {})) {
    if (!expectation.test(text)) flag("missing_condition", label);
  }
  if (benchmark.warning && !benchmark.warning.test(warnings.join("\n"))) {
    flag("missing_warning", benchmark.warning.source);
  }
  if (benchmark.local && !answer.local) flag("missing_local_check", "自治体の確認案内");
  if (benchmark.abstain && points.length) flag("unsupported_answer", "要約を控えるべき入力に要約あり");
  for (const [label, assertion] of Object.entries(benchmark.forbidden ?? {})) {
    if (assertion.test(text)) flag("unsupported_answer", label);
  }
  const review = [];
  if (benchmark.warning && !benchmark.abstain && points.length) {
    review.push("要確認事項に対して、要約が個別案件の結論に読めないか確認");
  }
  if (failures.some(({ category }) => category === "missing_condition") &&
      !failures.some(({ category }) => category === "missing_evidence")) {
    review.push("原文と回答を照合し、条件漏れか表現の違いか確認");
  }
  return { topic: benchmark.id, query, evidence, points, warnings, local: Boolean(answer.local), failures, review };
}

const registered = benchmarks.flatMap(({ development, holdout, followup = [] }) => [...development, ...holdout, ...followup]);
assert.equal(new Set(registered).size, registered.length, "Duplicate development or holdout question");
const excluded = new Set(registered);
for (const file of values.exclude) {
  for (const { query } of JSON.parse(readFileSync(resolve(file), "utf8")).results) excluded.add(query);
}
const results = benchmarks.flatMap((benchmark) => {
  const source = values.suite === "expanded" ? { ...benchmark, prompts: expandedPrompts[benchmark.id] } : benchmark;
  const questions = values.set === "generated" ? generate(source, { count, seed: values.seed, excluded }) : benchmark[values.set];
  return questions.map((question) => evaluate(benchmark, question));
});
assert.equal(new Set(results.map(({ query }) => query)).size, results.length, "Duplicate question");
const failureCounts = {};
for (const { failures } of results) {
  for (const category of new Set(failures.map((failure) => failure.category))) {
    failureCounts[category] = (failureCounts[category] ?? 0) + 1;
  }
}
const summary = {
  set: values.set,
  suite: values.set === "generated" || values.suite !== "original" ? values.suite : undefined,
  seed: values.set === "generated" ? values.seed : undefined,
  perTopic: values.set === "generated" ? count : undefined,
  revisions: corpus.laws.map(({ revision }) => revision),
  total: results.length,
  passed: results.filter(({ failures }) => !failures.length).length,
  review: results.filter(({ review }) => review.length).length,
  failureCounts,
};
if (values.json) writeFileSync(resolve(values.json), JSON.stringify({ summary, results }, null, 2) + "\n");
console.log(JSON.stringify(summary, null, 2));
if (values.strict && summary.passed !== summary.total) process.exitCode = 1;
