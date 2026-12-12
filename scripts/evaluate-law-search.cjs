const assert = require("node:assert/strict");
const { readFileSync, writeFileSync } = require("node:fs");
const { join, resolve } = require("node:path");
const { parseArgs } = require("node:util");
const standardBenchmarks = require("../evaluation/benchmarks.cjs");
const discoveryBenchmarks = require("../evaluation/discovery-benchmarks.cjs");
const comparisonBenchmarks = require("../evaluation/comparison-benchmarks.cjs");
const breadthBenchmarks = require("../evaluation/breadth-benchmarks.cjs");
const coverageBenchmarks = require("../evaluation/coverage-benchmarks.cjs");
const roadmapBenchmarks = require("../evaluation/roadmap-benchmarks.cjs");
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
const manualSuites = { discovery: discoveryBenchmarks, comparison: comparisonBenchmarks,
  breadth: breadthBenchmarks, coverage: coverageBenchmarks, roadmap: roadmapBenchmarks };
const verifyCitedPoints = ["coverage", "roadmap"].includes(values.suite);
assert.ok(["original", "expanded"].includes(values.suite) || Object.hasOwn(manualSuites, values.suite), "Unknown --suite");
const manualOnly = Object.hasOwn(manualSuites, values.suite);
assert.ok(values.suite !== "expanded" || values.set === "generated", "--suite expanded requires --set generated");
assert.ok(!manualOnly || values.set !== "generated", "This suite uses manual questions");
assert.ok(values.set !== "followup" || ["discovery", "comparison", "roadmap"].includes(values.suite), "This suite has no followup set");
const benchmarks = manualOnly ? manualSuites[values.suite] : standardBenchmarks;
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
    else if (verifyCitedPoints && !points.some((point) => point.reference === reference)) {
      flag("missing_cited_point", reference);
    }
    if (values.suite === "roadmap") {
      const doc = answer.evidence.find((entry) => documentId(entry.doc) === reference)?.doc;
      if (doc && (!doc.law.effective || doc.law.effective > corpus.asOf ||
        doc.law.url !== `https://laws.e-gov.go.jp/law/${doc.law.id}/${doc.law.revision.slice(doc.law.id.length + 1)}`)) {
        flag("missing_edition", reference);
      }
    }
  }
  if (verifyCitedPoints && warnings.some((warning) =>
    !benchmark.allowsDelegationGap || !warning.startsWith("省令に委ねられた事項"))) {
    flag("unexpected_warning", warnings.join("、"));
  }
  if (benchmark.localDocument && !answer.localChecks?.some((check) => check.includes(benchmark.localDocument))) {
    flag("missing_local_document", benchmark.localDocument);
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
  return { topic: benchmark.id, query, evidence, points, warnings, local: Boolean(answer.local),
    ...(verifyCitedPoints ? { localChecks: answer.localChecks ?? [] } : {}), failures, review };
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
