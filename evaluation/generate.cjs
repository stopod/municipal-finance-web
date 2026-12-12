const { createHash } = require("node:crypto");

const context = [
  ["", ""],
  ["自治体の契約事務を調べています。", ""],
  ["実務の確認です。", ""],
  ["起案前の下調べです。", "確認先も知りたいです。"],
  ["条文を確認したいです。", ""],
  ["事務を引き継いだので確認しています。", ""],
  ["", "根拠になる国のルールを知りたいです。"],
];

function generate(benchmark, { count, seed, excluded }) {
  const candidates = new Set();
  for (const template of benchmark.prompts) {
    for (const object of benchmark.objects) {
      for (const [prefix, suffix] of context) {
        const sentence = template.replace("{object}", object);
        const query = prefix + sentence + (suffix && !/[？。]$/u.test(sentence) ? "。" : "") + suffix;
        if (!excluded.has(query)) candidates.add(query);
      }
    }
  }
  const ordered = [...candidates].map((query) => ({
    query,
    rank: createHash("sha256").update(JSON.stringify([seed, benchmark.id, query])).digest("hex"),
  })).sort((left, right) => left.rank.localeCompare(right.rank));
  if (ordered.length < count) throw new Error(`${benchmark.id}: ${ordered.length} generated questions available, ${count} requested`);
  return ordered.slice(0, count).map(({ query }) => query);
}

module.exports = { generate };
