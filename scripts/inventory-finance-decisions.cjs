const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { strict: assert } = require("node:assert");
const { corpus, provisionId, isCoreFinanceProvision } = require("./inventory-finance-provisions.cjs");

const inputs = ["benchmarks", "discovery-benchmarks", "comparison-benchmarks",
  "breadth-benchmarks", "coverage-benchmarks", "roadmap-benchmarks"];
const benchmarks = inputs.flatMap((name) => require(`../evaluation/${name}.cjs`));
const catalogSource = readFileSync(join(__dirname, "../content/question-catalog.js"), "utf8").trim();
const prefix = "const questionCatalog = ";
assert.ok(catalogSource.includes(prefix) && catalogSource.endsWith(";"));
const catalog = JSON.parse(catalogSource.slice(catalogSource.indexOf(prefix) + prefix.length, -1));
const benchmarkByQuestion = new Map(benchmarks.flatMap((benchmark) =>
  [...benchmark.development, ...benchmark.holdout, ...(benchmark.followup ?? [])].map((question) => [question, benchmark])));
const byId = new Map(benchmarks.map((benchmark) => [benchmark.id, benchmark]));
const discoveryReports = ["discovery", "comparison"].flatMap((suite) => ["development", "holdout", "followup"]
  .map((set) => `009-finance-question-discovery/${suite}-${set}-final.json`));
for (const file of discoveryReports) {
  const report = JSON.parse(readFileSync(join(__dirname, "../specs", file), "utf8"));
  for (const { topic, query } of report.results) {
    if (!benchmarkByQuestion.has(query) && byId.has(topic)) benchmarkByQuestion.set(query, byId.get(topic));
  }
}

const { active, localDocuments, fromProvisions } = require("../evaluation/decision-coverage.cjs");
const clean = (value) => value.replaceAll("|", "\\|").replaceAll("\n", " ");
const lines = [
  "# 法令判定の棚卸し",
  "",
  "質問集と評価から作った初期台帳。検索で扱う論点に対してLeanの判定が使える範囲を記録する。未実装の行は判定対象・要件・例外・必要資料の確認が残っている。要根拠確認の行は国の法令の条項が検索評価に登録されていない。条項列は既存の検索評価の必須根拠。",
];
let count = 0;
let implemented = 0;
const topicsBySource = new Map();
for (const group of catalog.groups) {
  if (group.title === "前提確認・対象外の例") continue;
  lines.push("", `## ${group.title}`, "",
    "| ID | 検索論点 | 状態・判定範囲 | 評価の必須根拠 | 確認資料 |",
    "| --- | --- | --- | --- | --- |");
  for (const topic of group.topics) {
    const match = byId.get(topic.id) ?? topic.questions.map((question) => benchmarkByQuestion.get(question)).find(Boolean);
    const id = topic.id;
    assert.ok(id, `論点IDが必要です: ${topic.title}`);
    count++;
    const rule = active[id];
    if (rule) implemented++;
    const judgment = fromProvisions.find(({ id: judgmentId, topicIds }) => judgmentId === id || topicIds?.includes(id));
    const requirements = match?.required ?? judgment?.sources ?? [];
    for (const source of requirements) {
      const topics = topicsBySource.get(source) ?? new Set();
      topics.add(id);
      topicsBySource.set(source, topics);
    }
    const sources = requirements.join("、");
    let status = "要根拠確認";
    if (rule) {
      status = `実装済み（${rule[0]}）`;
    } else if (sources) {
      status = "未実装";
    }
    lines.push(`| ${id} | ${clean(topic.title)} | ${status} | ${sources || "要確認"} | ${rule?.[1] ?? localDocuments[id] ?? match?.localDocument ?? "要確認"} |`);
  }
}
lines.push("", "## 法令本文から追加した判断", "",
  "| ID | 判断 | 状態 | 根拠 | 確認する事実 | 確認資料 |",
  "| --- | --- | --- | --- | --- | --- |");
const corpusIds = new Set(corpus.laws.flatMap((law) => law.units
  .filter((unit) => unit.scope === "main" || unit.table)
  .map((unit) => provisionId(law, unit))));
const provisionJudgmentIds = new Set();
const judgmentsBySource = new Map();
for (const { id, judgment, sources, facts, documents } of fromProvisions) {
  assert.ok(!provisionJudgmentIds.has(id), `判断IDが重複しています: ${id}`);
  provisionJudgmentIds.add(id);
  for (const source of sources) {
    assert.ok(corpusIds.has(source), `収録されていない根拠です: ${id}, ${source}`);
    const judgments = judgmentsBySource.get(source) ?? [];
    judgments.push(id);
    judgmentsBySource.set(source, judgments);
  }
  const status = active[id] ? "実装済み" : "未実装";
  lines.push(`| ${id} | ${clean(judgment)} | ${status} | ${sources.join("、")} | ${clean(facts)} | ${clean(documents)} |`);
}
lines.push("", "## 収録法令からの照合", "",
  "財務・監査の中核条項と、検索評価・本文棚卸しで参照した条項を、項・号・別表の行ごとに確認する一覧。論点・判断IDがない根拠単位は、独立した判断や例外、手続、期限の有無を本文から確認する。IDがある場合も、ほかの判断が含まれていないか確認する。");
const matchedSources = new Set();
for (const law of corpus.laws) {
  const groups = new Map();
  let outsideReviewList = 0;
  let linkedUnits = 0;
  let pendingUnits = 0;
  for (const unit of law.units) {
    const source = provisionId(law, unit);
    const canLink = unit.scope === "main" || unit.table;
    const topics = canLink ? topicsBySource.get(source) : undefined;
    const judgments = canLink ? judgmentsBySource.get(source) : undefined;
    if (!isCoreFinanceProvision(law, unit) && !topics && !judgments) {
      outsideReviewList++;
      continue;
    }
    if (topics) matchedSources.add(source);
    const groupId = unit.article ?? unit.table;
    const group = groups.get(groupId) ?? { caption: unit.caption ?? "", linked: new Map(), unreviewed: new Set() };
    const localId = source.slice(law.id.length + 1);
    if (topics || judgments) {
      linkedUnits++;
      group.linked.set(localId, [...new Set([...(topics ?? []), ...(judgments ?? [])])].sort());
    } else {
      pendingUnits++;
      group.unreviewed.add(localId);
    }
    groups.set(groupId, group);
  }
  lines.push("", `### ${law.title}`, "", `参照版 \`${law.revision}\`。`, "",
    `収録 ${law.units.length}単位のうち ${linkedUnits + pendingUnits}単位を掲載。論点・判断に参照される単位は ${linkedUnits}、論点・判断の登録がない単位は ${pendingUnits}、関連規定の選別待ちは ${outsideReviewList}。参照される単位にも、未確認の判断が含まれることがある。`, "",
    "| 条・別表 | 見出し | 根拠単位と論点・判断ID | 論点・判断が未登録の根拠単位 |",
    "| --- | --- | --- | --- |");
  for (const [groupId, { caption, linked, unreviewed }] of groups) {
    const links = [...linked].map(([source, topics]) => `\`${source}\`（${topics.join("、")}）`);
    const other = [...unreviewed].map((source) => `\`${source}\``);
    lines.push(`| ${groupId.replaceAll("_", "の")} | ${clean(caption)} | ${links.join("、")} | ${other.join("、")} |`);
  }
}
const unmatchedSources = [...topicsBySource.keys()].filter((source) => !matchedSources.has(source)).sort();
if (unmatchedSources.length) {
  lines.push("", "### 収録単位と一致しない検索評価の識別子", "");
  for (const source of unmatchedSources) {
    lines.push(`- \`${source}\`（${[...topicsBySource.get(source)].sort().join("、")}）`);
  }
}
console.log([...lines.slice(0, 3), "", `既存の実務論点 ${count}件。判定に接続済み ${implemented}件。`, ...lines.slice(3)].join("\n"));
