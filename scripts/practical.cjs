const fs = require("node:fs/promises");
const assert = require("node:assert/strict");
const dir = "specs/019-practical-scenarios/";
const previous = "specs/021-practical-holdout/";
const output = "specs/027-relevance-routing/regression/";

module.exports = async function ({page, send, evaluate, until}) {
  const groups = (await fs.readFile(dir + "cases.txt", "utf8")).trim().split(/\r?\n\r?\n/);
  const unseen = process.argv[2].startsWith("--unseen");
  const fresh = unseen || process.argv[2].startsWith("--fresh");
  const input = unseen ? "specs/022-intent-search/unseen.txt" : previous + "fresh.txt";
  const lines = fresh ? (await fs.readFile(input, "utf8")).trim().split(/\r?\n/) : [];
  if (fresh) assert.equal(lines.length, groups.length * 3);
  const rows = [];
  for (const group of groups) {
    const [header, ...questions] = group.split(/\r?\n/);
    const [topic, ...patterns] = header.split(" ");
    assert.equal(patterns.length, 5);
    assert.equal(questions.length, 5);
    if (fresh) {
      assert.equal(lines.shift(), topic);
      questions.splice(0, questions.length, ...lines.splice(0, 2));
    }
    for (const question of questions) {
      const url = page + "?q=" + encodeURIComponent(question);
      await send("Page.navigate", {url});
      await until(() => evaluate(`document.readyState === "complete" &&
        new URL(location.href).searchParams.get("q") === ${JSON.stringify(question)} &&
        document.querySelector("#status")?.textContent`).catch(() => false));
      const state = await evaluate(`(() => {
        const visible = selector => [...document.querySelectorAll(selector)]
          .filter(n => n.checkVisibility()).map(n => n.innerText.trim()).filter(Boolean);
        return {
          status: document.querySelector("#status").innerText,
          confidence: visible("#confidence")[0],
          clarification: visible("#followup-title, #followup-options a"),
          sources: visible(".source h4"),
          answer: visible("#answer-list li"),
          guidance: visible("#limitations, #decision-coverage, #local-check, #article-result")
        };
      })()`);
      const text = [...state.answer, ...state.guidance].join("\n");
      const matches = {};
      ["source", "condition", "action", "local", "warning"].forEach((key, i) => {
        const input = i === 0 ? state.sources.join("\n") : text;
        const pattern = i === 0 ? "(?<![0-9])(?:" + patterns[i] + ")(?!の[0-9])" : patterns[i];
        matches[key] = input.match(new RegExp(pattern))?.[0] ?? null;
      });
      rows.push({topic, question, matches, ...state});
    }
  }
  assert.equal(rows.length, fresh ? 40 : 100);
  assert.equal(new Set(rows.map(r => r.question)).size, rows.length);
  assert(rows.some(r => r.sources.length && r.answer.length));
  const file = fresh ? (unseen ? "unseen-after" : "fresh-after") : "results";
  await fs.mkdir(output, {recursive: true});
  await fs.writeFile(output + file + ".json", JSON.stringify(rows, null, 2) + "\n");
  for (const key of Object.keys(rows[0].matches))
    console.log(key, rows.filter(r => r.matches[key]).length);
};
