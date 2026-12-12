const assert = require("node:assert/strict");
const { readFileSync, writeFileSync } = require("node:fs");
const { resolve } = require("node:path");

const act = "322AC0000000067";
const order = "322CO0000000016";
const reviewedPeriods = [
  ["2025-03-31", "2025-03-31", "20250301_505AC0000000084", "20250328_507CO0000000094"],
  ["2025-04-01", "2025-04-01", "20250401_507AC0000000014", "20250401_507CO0000000153"],
  ["2026-12-03", "2026-12-12", "20261203_508AC0000000027", "20261001_508CO0000000274"],
];
const dependencies = {
  "contract-amount": [
    [act, "234", "2", null, "第234条第2項"],
    [order, "167_2", "1", "1", "第167条の2第1項第1号"],
    [order, null, null, null, "別表第五"],
  ],
  "budget-carryover": [
    [act, "213", "1", null, "第213条第1項"],
    [act, "220", "3", null, "第220条第3項"],
    [order, "150", "3", null, "第150条第3項"],
    [order, "146", "2", null, "第146条第2項"],
  ],
};

function loadCorpus(path) {
  const script = readFileSync(path, "utf8").trim();
  const prefix = "const lawCorpus = ";
  assert.ok(script.startsWith(prefix) && script.endsWith(";"), path);
  return JSON.parse(script.slice(prefix.length, -1));
}

function sourcesOf(corpus, references, strict) {
  return references.map(([id, article, paragraph, item, label]) => {
    const law = corpus.laws.find((entry) => entry.id === id);
    assert.ok(law, id);
    const units = law.units.filter((unit) => article
      ? unit.article === article && unit.paragraph === paragraph && (unit.item ?? null) === item && !unit.subitem
      : unit.table === label);
    assert.ok(!strict || (units.length && (!article || units.length === 1)), `参照条項を確認できません: ${label}`);
    return {
      reference: (article ? [id, article, paragraph, item].filter(Boolean) : [id, label]).join(":"),
      label: `${law.title} ${label}`,
      effective: law.effective, revision: law.revision, url: law.url,
      units: units.map(({ category, row, text }) => ({ category, row, text })),
    };
  });
}

function nationalCeilings(source) {
  const digits = "〇一二三四五六七八九";
  const categories = new Map();
  for (const { category, text } of source.units) {
    const number = /([一二三四五六七八九百十]+)万円$/u.exec(text)?.[1];
    assert.ok(number && category, text);
    let tenThousands = 0;
    let digit = 0;
    for (const character of number) {
      if (character === "百" || character === "十") {
        tenThousands += (digit || 1) * (character === "百" ? 100 : 10);
        digit = 0;
      } else digit = digits.indexOf(character);
    }
    const limits = categories.get(category) ?? {};
    const types = /都道府県及び指定都市/u.test(text) ? ["prefecture-or-designated"]
      : /^市町村/u.test(text) ? ["municipality"]
        : ["prefecture-or-designated", "municipality"];
    for (const type of types) {
      assert.ok(!Object.hasOwn(limits, type), category);
      limits[type] = String((tenThousands + digit) * 10000);
    }
    categories.set(category, limits);
  }
  assert.equal(categories.size, 6);
  assert.ok([...categories.values()].every((limits) => Object.keys(limits).length === 2));
  return Object.fromEntries(categories);
}

function rulesFrom(corpus, strict = true) {
  return Object.fromEntries(Object.entries(dependencies).map(([id, references]) => {
    const sources = sourcesOf(corpus, references, strict);
    if (id !== "contract-amount") return [id, { sources }];
    try {
      return [id, { sources, ceilings: nationalCeilings(sources.at(-1)) }];
    } catch (error) {
      if (strict) throw error;
      return [id, { sources, ceilings: null, ceilingParseError: error.message }];
    }
  }));
}

const [command, ...files] = process.argv.slice(2);
if (command === "compare") {
  assert.equal(files.length, 2, "compare <旧版コーパス> <新版コーパス>");
  const [oldCorpus, newCorpus] = files.map(loadCorpus);
  const oldRules = rulesFrom(oldCorpus, false);
  const newRules = rulesFrom(newCorpus, false);
  const benchmarks = ["benchmarks", "breadth-benchmarks", "comparison-benchmarks", "discovery-benchmarks",
    "coverage-benchmarks", "roadmap-benchmarks"].flatMap((name) => require(`../evaluation/${name}.cjs`));
  const changes = Object.entries(newRules).map(([rule, { sources }]) => ({
    rule,
    changedSources: sources.flatMap((source, i) => {
      const before = oldRules[rule].sources[i];
      return JSON.stringify(before.units) === JSON.stringify(source.units) ? [] : [
        { label: source.label, before: before.revision, after: source.revision,
          status: !source.units.length ? "removed-or-moved" : !before.units.length ? "added" : "changed",
          searchTopics: [...new Set(benchmarks.filter(({ required }) => required?.some((reference) =>
            reference === source.reference || reference.startsWith(`${source.reference}:`))).map(({ id }) => id))].sort() },
      ];
    }),
  }));
  console.log(JSON.stringify({ before: oldCorpus.asOf, after: newCorpus.asOf, changes,
    ceilingBefore: oldRules["contract-amount"].ceilings,
    ceilingAfter: newRules["contract-amount"].ceilings,
    ceilingParseErrorBefore: oldRules["contract-amount"].ceilingParseError,
    ceilingParseErrorAfter: newRules["contract-amount"].ceilingParseError }, null, 2));
} else {
  assert.ok(command === "build" || command === "check", "build/check <改正前> <改正後> <現行> または compare");
  assert.equal(files.length, reviewedPeriods.length);
  const versions = files.map((file, index) => {
    const corpus = loadCorpus(file);
    const [from, through, actSuffix, orderSuffix] = reviewedPeriods[index];
    assert.equal(corpus.asOf, through);
    const revisions = { [act]: `${act}_${actSuffix}`, [order]: `${order}_${orderSuffix}` };
    for (const [id, revision] of Object.entries(revisions)) {
      assert.equal(corpus.laws.find((law) => law.id === id)?.revision, revision);
    }
    const rules = rulesFrom(corpus);
    for (const rule of Object.values(rules)) {
      rule.sources = rule.sources.map(({ units, ...source }) => source);
    }
    return { from, through, rules };
  });
  const output = `// Generated from approved e-Gov snapshots by scripts/finance-rule-sources.cjs.\nconst financeRuleSources = ${JSON.stringify(versions, null, 2)};\n`;
  const destination = resolve(__dirname, "../content/finance-rule-sources.js");
  if (command === "build") writeFileSync(destination, output);
  else assert.equal(readFileSync(destination, "utf8").replaceAll("\r\n", "\n"), output);
  console.log(`Reviewed source periods: ${versions.length}.`);
}
