const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");
const initialSuites = ["benchmarks", "discovery-benchmarks", "comparison-benchmarks", "breadth-benchmarks"];
const benchmarks = initialSuites.flatMap((suite) => require(`../evaluation/${suite}.cjs`));
const feature = resolve(__dirname, "../specs/014-finance-topic-coverage");
const addedBenchmarks = require("../evaluation/coverage-benchmarks.cjs");
const includeRoadmap = process.argv[2] === "--roadmap";
const roadmapBenchmarks = require("../evaluation/roadmap-benchmarks.cjs");
const corpusFile = resolve(__dirname, "../content/law-corpus.js");
const corpus = JSON.parse(readFileSync(corpusFile, "utf8").trim().slice("const lawCorpus = ".length, -1));
const financeAct = "322AC0000000067";
const auditArticles = new Set(["195", "196", "197", "198", "198_2", "198_3", "198_4", "199", "199_2", "199_3", "200", "200_2", "201", "202"]);

function buildRequirements(topics) {
  const requirements = new Map();
  for (const { id, required = [] } of topics) {
    for (const source of required) {
      const ids = requirements.get(source) ?? new Set();
      ids.add(id);
      requirements.set(source, ids);
    }
  }
  return requirements;
}
const initialRequirements = buildRequirements(benchmarks);
function verifiedRequirements(directory, topicList) {
  const verifiedBySet = ["development", "holdout"].map((set) => {
    const report = JSON.parse(readFileSync(resolve(directory, `${set}-verified.json`), "utf8"));
    return new Set(report.results.filter(({ failures }) => !failures.length).map(({ topic }) => topic));
  });
  return buildRequirements(topicList.filter(({ id }) => verifiedBySet.every((set) => set.has(id))));
}
const addedRequirements = verifiedRequirements(feature, addedBenchmarks);
const roadmapRequirements = includeRoadmap
  ? verifiedRequirements(resolve(feature, "../015-finance-search-and-verified-rules"), roadmapBenchmarks) : new Map();

const lines = [
  "# 財務会計条項の棚卸し",
  "",
  "評価で必須根拠とされる条項を収録原文に照合した表。両欄が空欄の条・別表は、評価で必須根拠として確認していない。IDがある場合も、検証したのはその論点が参照する項・号などに限られる。",
];
for (const law of corpus.laws) {
  const articles = new Map();
  for (const unit of law.units) {
    const number = Number(unit.article?.split("_")[0]);
    const inScope = unit.scope === "main" && (law.id === financeAct
      ? auditArticles.has(unit.article) || (number >= 208 && number <= 243)
      : number >= 138 && number <= 173 && unit.article !== "173_8");
    if (!inScope && unit.table !== "別表第五") continue;
    const key = unit.article ?? unit.table;
    const entry = articles.get(key) ?? { caption: unit.caption ?? "", initial: new Set(), added: new Set() };
    const source = unit.article
      ? [law.id, unit.article, unit.paragraph, unit.item, unit.subitem].filter(Boolean).join(":")
      : [law.id, unit.table, unit.row].join(":");
    for (const topic of initialRequirements.get(source) ?? []) entry.initial.add(topic);
    for (const topic of addedRequirements.get(source) ?? []) entry.added.add(topic);
    for (const topic of roadmapRequirements.get(source) ?? []) entry.added.add(topic);
    articles.set(key, entry);
  }
  const initialCount = [...articles.values()].filter(({ initial }) => initial.size).length;
  const currentCount = [...articles.values()].filter(({ initial, added }) => initial.size || added.size).length;
  lines.push("", `## ${law.title}`, "", `参照版 \`${law.revision}\``, "",
    `収録 ${articles.size}件。評価で必須根拠に含むものは初期 ${initialCount}件、追加後 ${currentCount}件。未確認 ${articles.size - currentCount}件。`,
    "", "| 条・別表 | 見出し | 初期評価の論点ID | 追加評価で確認した論点ID |", "| --- | --- | --- | --- |");
  for (const [key, { caption, initial, added }] of articles) {
    lines.push(`| ${key.replaceAll("_", "の")} | ${caption.replaceAll("|", "\\|")} | ${[...initial].sort().join("、")} | ${[...added].sort().join("、")} |`);
  }
}
console.log(lines.join("\n"));
