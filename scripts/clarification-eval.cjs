const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const dir = path.join(__dirname, "../specs/036-direct-completeness");
const load = name => fs.readFileSync(path.join(dir, name), "utf8").trim();
const input = load("../024-clarification-evaluation/cases.tsv");
const cases = input.split(/\r?\n/).map(line => {
  const fields = line.split("\t");
  assert.equal(fields.length, 6);
  const [id, brief, complete, topic, choice, source] = fields;
  return {id, brief, complete, topic, choice, source};
});
const digest = crypto.createHash("sha256").update(input.replaceAll("\r", "")).digest("hex");
const normalize = s => s.normalize("NFKC").replace(/[\s。?、!]/gu, "");
const questions = cases.flatMap(c => [c.brief, c.complete]).map(normalize);
assert.equal(cases.length, 24);
assert.equal(new Set(cases.map(c => c.id)).size, 24);
assert.equal(new Set(questions).size, 48);
const previous = ["../019-practical-scenarios/cases.txt", "../021-practical-holdout/fresh.txt",
  "../022-intent-search/unseen.txt", "../../content/question-catalog.js"].map(load).map(normalize);
for (const q of questions) assert(!previous.some(s => s.includes(q)), q);

module.exports = async function run({page, send, evaluate, until}) {
  const rows = [];
  async function snapshot(q) {
    await until(() => evaluate(`document.readyState === "complete" &&
      new URL(location.href).searchParams.get("q") === ${JSON.stringify(q)} &&
      document.querySelector("#confidence")?.innerText`));
    return evaluate(`(() => {
      const visible = sel => Array.from(document.querySelectorAll(sel)).filter(n => n.checkVisibility());
      return {
        query: document.querySelector("#query").value,
        confidence: document.querySelector("#confidence").innerText,
        prompt: visible("#followup-title")[0]?.innerText || "",
        choices: visible("#followup-options a").map(a => a.innerText),
        answers: visible("#answer-list li").map(n => n.innerText),
        sources: visible(".source").map(n => ({
          title: n.querySelector("h4").innerText,
          text: n.querySelector("blockquote").innerText.trim(),
          url: n.querySelector('a[href^="https://laws.e-gov.go.jp/"]')?.href || ""
        })),
        back: visible("#original-question a")[0]?.innerText || ""
      };
    })()`);
  }
  for (const c of cases) {
    for (const need of [true, false]) {
      const q = need ? c.brief : c.complete;
      await send("Page.navigate", {url: page + "?q=" + encodeURIComponent(q)});
      const initial = await snapshot(q);
      assert.equal(initial.query, q);
      const row = {id: c.id, need, initial};
      rows.push(row);
      if (!initial.prompt) continue;
      const matches = initial.choices.filter(s => new RegExp(c.choice).test(s));
      if (matches.length === 1) {
        const index = initial.choices.indexOf(matches[0]);
        const selector = `document.querySelectorAll("#followup-options a")[${index}]`;
        const target = await evaluate(`new URL(${selector}.href).searchParams.get("q")`);
        await evaluate(selector + ".click();true");
        row.selected = await snapshot(target);
        assert.equal(row.selected.back, q);
        await evaluate('document.querySelector("#original-question a").click();true');
        assert.deepEqual(await snapshot(q), initial);
      }
      const edit = need ? c.complete : "改めて確認です。" + c.complete;
      await evaluate(`document.querySelector("#refined-query").value=${JSON.stringify(edit)};
        document.querySelector("#refine").requestSubmit();true`);
      row.edited = await snapshot(edit);
      assert.equal(row.edited.back, q);
      await evaluate('document.querySelector("#original-question a").click();true');
      assert.deepEqual(await snapshot(q), initial);
    }
  }
  const record = {digest, rows};
  fs.writeFileSync(path.join(dir, "clarifications.json"), JSON.stringify(record, null, 2) + "\n");
  report(record);
};

function score({digest: hash, rows}) {
  assert.equal(hash, digest, "Scenario set changed");
  assert.equal(rows.length, 48);
  const summary = [];
  for (const [i, row] of rows.entries()) {
    const c = cases[Math.floor(i/2)];
    assert.equal(row.id, c.id);
    assert.equal(row.need, i % 2 === 0);
    assert.equal(row.initial.query, row.need ? c.brief : c.complete);
    const hit = state => state && !state.prompt && state.sources.some(s =>
      new RegExp("^" + c.source + "(?![0-9]|の[0-9])").test(s.title.replaceAll(" ", "")) &&
      s.text && s.url.startsWith("https://laws.e-gov.go.jp/law/"));
    const asked = Boolean(row.initial.prompt);
    assert.equal(Boolean(row.edited), asked);
    assert.equal(Boolean(row.selected), asked && row.initial.choices.filter(label => new RegExp(c.choice).test(label)).length === 1);
    for (const state of [row.selected, row.edited].filter(Boolean)) {
      assert.equal(state.back, row.initial.query);
    }
    summary.push({id:c.id, need:row.need, asked, focused:asked && new RegExp(c.topic).test(row.initial.prompt),
      initial:!!hit(row.initial), selected:row.selected ? !!hit(row.selected) : null,
      edited:row.edited ? !!hit(row.edited) : null, repeat:!!row.edited?.prompt,
      hasAnswer:row.initial.answers.length > 0, selectedRepeat:!!row.selected?.prompt});
  }
  return summary;
}
module.exports.score = score;

function report(record) {
  const summary = score(record);
  const tp = summary.filter(r => r.need && r.asked).length;
  const fp = summary.filter(r => !r.need && r.asked).length;
  const ratio = (a, b) => b ? (100 * a / b).toFixed(1) + "%" : "n/a";
  console.log({tp, fp, fn:cases.length - tp, tn:cases.length - fp,
    precision:ratio(tp, tp + fp), recall:ratio(tp, cases.length),
    falsePositiveRate:ratio(fp, cases.length)});
  const mark = value => value === null ? "—" : value ? "○" : "×";
  const table = ["# ケース別結果", "",
    "IDは [相談ペア](../024-clarification-evaluation/cases.tsv) に対応する。○は該当、×は非該当、—は未実施。選択と編集は情報不足の相談に対する回答後の原文一致。補足済み相談の列は独立した初回表示。", "",
    "|ID|聞き返しあり|焦点一致|選択後|編集後|編集後に再質問|補足済みにも質問|補足済み原文一致|",
    "|---|---|---|---|---|---|---|---|"];
  for (let i = 0; i < summary.length; i += 2) {
    const a = summary[i], b = summary[i + 1];
    const cells = [a.asked, a.asked ? a.focused : null, a.selected, a.edited,
      a.asked ? a.repeat : null, b.asked, b.initial];
    table.push("|" + a.id + "|" + cells.map(mark).join("|") + "|");
  }
  fs.writeFileSync(path.join(dir, "clarifications.md"), table.join("\n") + "\n");
  for (const need of [true, false]) {
    const group = summary.filter(r => r.need === need);
    for (const key of ["asked", "focused", "initial", "selected", "edited", "repeat", "hasAnswer", "selectedRepeat"]) {
      const measured = group.filter(r => r[key] !== null &&
        (!["focused", "repeat"].includes(key) || r.asked) && (key !== "selectedRepeat" || r.selected !== null));
      if (!measured.length) continue;
      const passed = measured.filter(r => r[key]);
      console.log(need ? "brief" : "complete", key, passed.length + "/" + measured.length, passed.map(r => r.id).join(" "));
    }
  }
}
if (require.main === module) report(JSON.parse(load("clarifications.json")));
