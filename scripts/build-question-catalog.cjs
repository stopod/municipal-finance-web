const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const coverageTopics = require("../evaluation/coverage-benchmarks.cjs");
const roadmapTopics = require("../evaluation/roadmap-benchmarks.cjs");

const root = path.resolve(__dirname, "..");
const baseline = "specs/004-law-search-evaluation";
const discovery = "specs/009-finance-question-discovery";
const breadth = "specs/012-question-catalog-balance";
const coverage = "specs/014-finance-topic-coverage";
const roadmap = "specs/015-finance-search-and-verified-rules";
const decisions = "specs/017-lean-finance-rule-coverage";
const reports = [
  ...["development-after", "holdout-recheck", "generated-after", "generated-fresh",
    "generated-final", "expanded-recheck", "expanded-fresh-v2"].map((name) => `${baseline}/${name}.json`),
  ...["discovery", "comparison"].flatMap((suite) => ["development", "holdout", "followup"]
    .map((set) => `${discovery}/${suite}-${set}-final.json`)),
  ...["development", "holdout"].map((set) => `${breadth}/${set}-final.json`),
  ...["development", "holdout"].map((set) => `${coverage}/${set}-verified.json`),
  ...["development", "holdout"].map((set) => `${roadmap}/${set}-verified.json`),
  ...["development", "holdout"].map((set) => `${decisions}/roadmap-${set}-verified.json`),
];

const groups = [
  ["契約・随意契約", [
    ["purchase-cap", "物品購入の上限"], ["lease", "借入れ・予定賃貸借料"],
    ["no-bid", "応札者がいない場合"], ["quote-local", "見積徴取と自治体の規則"],
    ["guarantee", "入札保証金・契約保証金"], ["contract-inspection", "契約の監督・検査"],
    ["long-contract", "長期継続契約"],
  ]],
  ["予算・繰越", [
    ["carryover", "翌年度への繰越"], ["debt-authorization", "債務負担行為"],
    ["reserve-rejected", "予備費と議会の否決"], ["reserve-special", "特別会計の予備費"],
    ["reserve-amendment", "予備費と補正予算"],
  ]],
  ["収入・支出", [
    ["contribution", "分担金"], ["facility-fee", "施設の使用料"], ["service-fee", "事務の手数料"],
    ["fees", "分担金・使用料・手数料の比較"], ["revenue-assessment", "歳入の調定・納入通知"],
    ["public-subsidy", "寄附・補助"], ["expenditure-commitment", "支出負担行為"],
    ["payment-order", "支出命令と確認"],
  ]],
  ["決算・出納", [
    ["settlement-deadline", "決算の議会認定"], ["settlement-documents", "決算の提出書類"],
    ["accounts-close", "出納閉鎖日"], ["cash-keeping", "歳計現金の保管"],
    ["after-close", "出納閉鎖後の収入・支出"], ["close-and-pay", "出納閉鎖日と支出年度"],
    ["shortfall", "歳入不足と翌年度歳入の繰上充用"],
  ]],
  ["財産・基金", [
    ["surplus", "歳計剰余金"], ["fund", "基金の設置"], ["public-property", "行政財産"],
    ["public-private-property", "行政財産と普通財産"], ["property-use-fee", "行政財産の使用許可・使用料"],
    ["municipal-property", "自治体財産の範囲"], ["discount-property", "財産の無償貸付・譲渡"],
    ["property-officer", "物品担当職員による譲受け"],
  ]],
  ["債権・公金管理", [
    ["debt-demand", "債権の督促"], ["debt-stop", "徴収停止"], ["debt-extension", "履行延期・分割"],
    ["funds-private-restriction", "私人による公金取扱いの制限"], ["funds-remittance", "受託者の公金払込み"],
    ["funds-outsourced-payments", "公金の支出事務の委託"],
    ["funds-collection-notice", "受託者が収納するときの納入通知"],
    ["funds-advance-to-agent", "支出を委託した相手への資金交付"],
    ["debt-waiver", "徴収停止と債権免除"],
  ]],
  ["監査", [
    ["audit-deadline", "住民監査請求"], ["two-deadlines", "住民監査請求と出納閉鎖の期限"],
    ["cash-audit", "現金出納の例月検査"], ["bank-inspection", "指定金融機関等の検査"],
    ["bank-correction", "金融機関等の検査後の措置"],
  ]],
  ["前提確認・対象外の例", [
    ["ambiguous-bid", "応札状況の確認"], ["out-of-scope", "収録外"], ["independent-outside", "収録外の言い換え"],
    ["private-context", "民間や家庭の契約"],
  ]],
];

const existing = [
  ["purchase-cap", "備品を買うときに入札を省ける金額はいくらですか"],
  ["no-bid", "入札者が一人もいない場合に随意契約へ進めますか？"],
  ["quote-local", "随意契約で事務用の机を買う場合、見積書は何社必要ですか？"],
  ["carryover", "予算を年度内に使い切れない場合、翌年度への繰越はできますか"],
  ["carryover", "事業の歳出予算を年度をまたいで支出したいです。原則と、繰越しを認める例外を確認したいです"],
  ["settlement-deadline", "役所の決算はいつ議会の認定を受けますか"],
  ["settlement-documents", "役所の決算を議会に出すときにどんな書類が必要ですか？"],
];

const roadmapGenres = { "予算・繰越": "予算・繰越", "収入": "収入・支出", "支出": "収入・支出",
  "契約": "契約・随意契約", "決算・出納": "決算・出納", "財産・基金": "財産・基金",
  "債権・公金管理": "債権・公金管理", "監査": "監査" };
for (const { id, genre, title } of [...coverageTopics,
  ...roadmapTopics.map((topic) => ({ ...topic, genre: roadmapGenres[topic.field] }))]) {
  const group = groups.find(([name]) => name === genre);
  assert.ok(group, `ジャンルがありません: ${genre}`);
  group[1].push([id, title]);
}
const entries = groups.flatMap(([, entries]) => entries);
const topics = new Map(entries.map(([id]) => [id, []]));
assert.equal(entries.length, topics.size, "論点IDが重複しています");
const questions = new Set();
const handWritten = new Set();
function add(topic, query, curated) {
  assert.ok(topics.has(topic), `質問集の分類がありません: ${topic}`);
  assert.ok(typeof query === "string" && query.trim() && query.length <= 200, "質問文が空か長すぎます");
  if (curated) handWritten.add(query);
  if (questions.has(query)) return;
  questions.add(query);
  topics.get(topic).push(query);
}

for (const [topic, query] of existing) add(topic, query, true);
for (const filename of reports) {
  const report = JSON.parse(fs.readFileSync(path.join(root, filename), "utf8"));
  assert.equal(report.summary.total, report.results.length, filename);
  assert.equal(report.summary.passed, report.summary.total, filename);
  for (const { topic, query, failures } of report.results) {
    assert.deepEqual(failures, [], filename);
    add(topic, query, report.summary.set !== "generated");
  }
}

const { active, localDocuments } = require("../evaluation/decision-coverage.cjs");
const catalog = {
  total: questions.size,
  groups: groups.map(([title, entries]) => ({
    title,
    topics: entries.map(([id, title]) => {
      const questions = topics.get(id);
      const curated = questions.filter((query) => handWritten.has(query));
      const representative = curated.find((query) => /[?？]|ですか。?$|知りたい|教えて/u.test(query)) ?? curated[0] ?? questions[0];
      const rule = active[id];
      const decision = rule ? { title: rule[0], materials: rule[1], formId: rule[2] }
        : localDocuments[id] ? { materials: localDocuments[id] } : undefined;
      return { id, title, questions, curated, representative, decision };
    }),
  })),
};
assert.ok(catalog.groups.every(({ topics }) => topics.every(({ questions }) => questions.length)));
assert.ok(process.argv.length === 2 || (process.argv.length === 3 && process.argv[2] === "--check"), "Use --check or no arguments");
const destination = path.join(root, "content/question-catalog.js");
const output = `// Generated by scripts/build-question-catalog.cjs.\nconst questionCatalog = ${JSON.stringify(catalog, null, 2)};\n`;
if (process.argv[2] === "--check") assert.equal(fs.readFileSync(destination, "utf8").replaceAll("\r\n", "\n"), output);
else fs.writeFileSync(destination, output);

console.log(`${catalog.total} questions, ${catalog.groups.length} genres, ${topics.size} topics.`);
