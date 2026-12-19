const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {createHash} = require("node:crypto");
const root = path.join(__dirname, "..");
const revisions = {"029":"specs/029-context-relevance", "030":"specs/030-direct-answers"};
const revision = /^--assessment-(029|030)$/.exec(process.argv[2])?.[1];
const updated = process.argv[2] === "--assessment-032";
const regression = process.argv[2] === "--assessment-032-regression";
const current = "specs/032-clause-precision";
const fresh = regression || revision || process.argv[2] === "--assessment-028";
const independent = updated || process.argv[2] === "--assessment-031";
const followups = {
  "034": "specs/034-context-answers",
  "035": "specs/035-misdirection-guards",
  "036": "specs/036-direct-completeness",
};
const version = process.argv[2]?.match(/^--assessment-(034|035|036)$/)?.[1];
const contextual = Boolean(version);
const reruns = {"041":"specs/041-procedure-stage", "038":"specs/038-intent-routing", "039":"specs/039-complete-answers"};
const routing = process.argv[2]?.match(/^--assessment-(038|039|041)$/)?.[1];
const round40 = routing === "041" || process.argv[2] === "--assessment-040";
const unseen = round40 || Boolean(routing) || process.argv[2] === "--assessment-037";
const sufficiency = unseen || contextual || process.argv[2] === "--assessment-033";
const original = round40 ? "specs/040-unseen-review" : unseen ? "specs/037-unseen-sufficiency" : sufficiency ? "specs/033-answer-sufficiency" : independent ? "specs/031-independent-assessment" : fresh ? "specs/028-fresh-assessment" : "specs/026-unseen-assessment";
const feature = routing ? reruns[routing] : contextual ? followups[version] : updated || regression ? current : revisions[revision] ?? (fresh || independent || sufficiency ? original : "specs/027-relevance-routing");
const baseline = process.argv[2] === "--assessment-before";
const dir = routing || contextual || feature === original ? feature : feature + (regression ? "/previous" : baseline ? "/before" : "/after");
const read = file => fs.readFileSync(path.join(root, file), "utf8").replaceAll("\r", "").trim();
const input = read(original + "/cases.txt");
const normalize = text => text.normalize("NFKC").replace(/[\p{P}\s]/gu, "");
const digest = text => createHash("sha256").update(text).digest("hex");
const cases = input.split(/^# /mu).filter(Boolean).flatMap((block, group) => {
  const [topic, ...lines] = block.trim().split("\n");
  assert.equal(lines.length, 10, topic);
  return lines.map((line, i) => {
    const [scenario, criterion, extra] = line.split("\t");
    assert.equal(extra, undefined);
    assert.equal(Boolean(criterion), sufficiency);
    const fields = scenario.split(" ");
    assert.equal(fields.length, i < 6 ? 2 : 4, line);
    const [ref, query, detail, choice] = fields;
    const source = ref.replace(/^法/, "地方自治法第").replace(/^令/, "地方自治法施行令第");
    return {id: String.fromCharCode(65+group) + (i+1), topic, query, source, detail, choice, criterion};
  });
});
assert.equal(cases.length, 100);
// Secondary analysis only. Keep the original choice patterns and scores on disk.
const alternate = independent && process.argv.includes("--check-choice");
const prefix = alternate ? "choice-" : "";
if (alternate) {
  const c = cases.find(c => c.id === "D7");
  assert.equal(c.choice, "年度");
  c.choice = "支出する年度";
}
const list = folder => fs.readdirSync(path.join(root,folder), {withFileTypes:true}).flatMap(e =>
  e.isDirectory() ? list(folder + "/" + e.name) : [folder + "/" + e.name]);
const previous = [...list("evaluation"), ...list("specs").filter(f => !/^specs\/(?:03[4-9]|04[01])-/.test(f) && !f.startsWith(original + "/") && !f.startsWith(feature + "/") &&
  (sufficiency || (!f.startsWith(current + "/") && (independent || !Object.values(revisions).some(folder => f.startsWith(folder + "/")))))),
  ...list("scripts").filter(f => !f.endsWith("assessment.cjs")), "content/question-catalog.js", "law-search.js"]
  .filter(f => /\.(json|txt|md|tsv|cjs|js)$/.test(f));
const queries = cases.flatMap(c => [c.query, c.detail].filter(Boolean)).map(normalize);
assert.equal(new Set(queries).size, 140);
for (const file of previous) {
  const text = normalize(read(file));
  for (const q of queries) assert(!text.includes(q), file + " " + q);
}
const corpus = read("content/law-corpus.js");
const laws = JSON.parse(corpus.slice("const lawCorpus = ".length,-1)).laws;
const units = new Map();
for (const law of laws) for (const u of law.units) {
  if (!u.article || u.subitem) continue;
  const title = law.title + "第" + u.article.replace("_","条の").replaceAll("_","の").replace(/^(\d+)$/, "$1条")
    + "第" + u.paragraph + "項" + (u.item ? "第" + u.item.replaceAll("_","の") + "号" : "");
  units.set(title,{text:u.text.trim(),url:law.url});
}
const matches = (title, expected) => new RegExp("^"+expected+"(?![0-9]|の[0-9])").test(title.replaceAll(" ",""));
for (const c of cases) assert([...units.keys()].some(t => matches(t,c.source)), c.source);
const stamp = {cases:digest(input), corpus:digest(corpus), app:digest(["index.html","law-search.js","search.js","styles.css"].map(read).join("\n"))};
console.log("Checked 100 questions and 40 edits against", previous.length, "files",stamp.cases);
if (unseen) {
  const frozen = JSON.parse(read(original + "/freeze.json"));
  stamp.rubric = digest(read(original + "/data-model.md"));
  if (!round40 && !routing && require.main === module) stamp.app = frozen.stamp.app;
  if (["038","039"].includes(routing) && require.main === module) stamp.app = JSON.parse(read(feature + "/results.json")).stamp.app;
  assert.deepEqual(stamp, routing ? {...frozen.stamp, app:stamp.app} : frozen.stamp);
  assert.equal(digest(read(original + "/novelty.json")),frozen.novelty);
} else if (sufficiency) {
  const frozen = JSON.parse(read(current + "/after/results.json")).stamp;
  if (!contextual && require.main !== module) assert.equal(stamp.app, frozen.app);
  assert.deepEqual(stamp, {...frozen, app:stamp.app, cases:"26959377162d0d5de47ee800dfa5ccf6753f3adb389dd5974699f92430761f4c"});
  stamp.rubric = digest(read(original + "/data-model.md"));
  assert.equal(stamp.rubric, "ea5eb97123ee3e27cae8d723b71c51ce18781c3d4d2edf0feb6ce8c86026afe7");
} else if (independent) {
  const frozen = JSON.parse(read(revisions["030"] + "/after/results.json")).stamp;
  assert.equal(stamp.cases, "6f4e38c29cb7ee021827eb53a596a9daf387eae2f8271196bf312febe090aa7f");
  assert.equal(stamp.corpus, frozen.corpus);
  if (!updated && require.main !== module) assert.equal(stamp.app, frozen.app);
} else if (fresh) {
  assert.equal(stamp.cases, "cc291a660231ff5a973e25bd820369f19878b19ba74a5ebcf7c8a98c55b78dfe");
  const frozen = JSON.parse(read("specs/027-relevance-routing/after/results.json")).stamp;
  if (!regression && !revision && require.main !== module) assert.equal(stamp.app, frozen.app);
  assert.equal(stamp.corpus, frozen.corpus);
} else assert.equal(stamp.cases, "d123aa7ee57bc4f5c2849ea39c174a09c208524313cdb54260028f0f72cad42a");
const write = (name, text) => {
  fs.mkdirSync(path.join(root,dir),{recursive:true});
  fs.writeFileSync(path.join(root,dir,prefix + name), text + "\n");
};
const file = dir + "/" + prefix + "results.json";
module.exports = async function({page, send, evaluate, until}) {
  if (baseline) assert.deepEqual(stamp,JSON.parse(read(original + "/results.json")).stamp);
  await send("Emulation.setDeviceMetricsOverride", {width:1280,height:800,mobile:false,deviceScaleFactor:1});
  async function snapshot(q) {
    await until(() => evaluate(`document.readyState==="complete" &&
      new URL(location.href).searchParams.get("q")===${JSON.stringify(q)} &&
      document.querySelector("#confidence")?.innerText`));
    const state = await evaluate(`(() => {
      const visible = selector => [...document.querySelectorAll(selector)].filter(n=>n.checkVisibility());
      const texts = selector => visible(selector).map(n=>n.innerText.trim());
      return {
        q:document.querySelector("#query").value, confidence:texts("#confidence")[0],
        prompt:texts("#followup-title")[0] || "", choices:texts("#followup-options a"),
        answers:texts("#answer-list li"), guidance:texts("#limitations,#local-check,#decision-coverage"),
        sources:visible(".source").map(n=>({title:n.querySelector("h4").innerText,
          text:n.querySelector("blockquote").innerText.trim(),url:n.querySelector('a[href^="https://laws.e-gov.go.jp/"]')?.href || ""})),
        back:texts("#original-question a")[0] || ""
      };
    })()`);
    assert.equal(state.q,q);
    return state;
  }
  const rows = [];
  for (const c of cases) {
    await send("Page.navigate",{url:page+"?q="+encodeURIComponent(c.query)});
    const initial = await snapshot(c.query);
    const row = {id:c.id,initial};
    rows.push(row);
    if (!initial.prompt || !c.detail) continue;
    async function answer(q) {
      const state = await snapshot(q);
      assert.equal(state.back,c.query);
      await evaluate('document.querySelector("#original-question a").click();true');
      assert.deepEqual(await snapshot(c.query),initial);
      return state;
    }
    const choices = initial.choices.filter(label=>new RegExp(c.choice).test(label));
    if (choices.length === 1) {
      const selector = `document.querySelectorAll("#followup-options a")[${initial.choices.indexOf(choices[0])}]`;
      const target = await evaluate(`new URL(${selector}.href).searchParams.get("q")`);
      await evaluate(selector+".click();true");
      row.selected = await answer(target);
    }
    await evaluate(`document.querySelector("#refined-query").value=${JSON.stringify(c.detail)};
      document.querySelector("#refine").requestSubmit();true`);
    row.edited = await answer(c.detail);
  }
  const record = {stamp,rows};
  if (alternate) {
    const frozen = JSON.parse(read(dir + "/results.json"));
    const replay = structuredClone(record);
    const d7 = replay.rows.find(r => r.id === "D7");
    assert(d7.selected);
    delete d7.selected;
    assert.deepEqual(replay, frozen);
    console.log("Exact replay of all original screens plus D7 selection");
  }
  if (fs.existsSync(path.join(root,file))) {
    assert.equal(digest(JSON.stringify(record)),digest(JSON.stringify(JSON.parse(read(file)))), "Replay differs from frozen run");
    console.log("Exact replay");
  } else write("results.json",JSON.stringify(record,null,2));
  report(record);
};

function report(record, corrected = false) {
  if (fresh && !corrected) report(record, true);
  const corrections = {G2:"地方自治法施行令第154条第3項", J4:"地方自治法第235条の2第3項"};
  const save = (name, text) => write((corrected ? "corrected-" : "") + name, text);
  const archived = (fresh || independent) && !updated && !regression && require.main === module;
  const expected = {...stamp};
  if (sufficiency && !contextual && !unseen) expected.app = JSON.parse(read(current + "/after/results.json")).stamp.app;
  if (contextual && version !== "036" && require.main === module) expected.app = JSON.parse(read(feature + "/results.json")).stamp.app;
  if (archived) expected.app = independent || revision === "030"
    ? "f4aedaec11098899fa8d6296509273d066d265c995d80da682d38bfdd091dd07"
    : revision ? "392f9bc2957e03800061d96783ef7290990348bfd32eaf6d80130f0bd1c159b8" : JSON.parse(read("specs/027-relevance-routing/after/results.json")).stamp.app;
  assert.deepEqual(record.stamp, baseline ? JSON.parse(read(original + "/results.json")).stamp : expected);
  assert.equal(record.rows.length,100);
  const rank = (state,c) => {
    if (!state) return null;
    if (state.prompt) return 0;
    const index = state.sources.findIndex(s => {
      if (!matches(s.title,c.source)) return false;
      const original = units.get(s.title.replaceAll(" ",""));
      return original && s.url === original.url && s.text.length > 0 &&
        original.text.replace(/\s/gu,"") === s.text.replace(/\s/gu,"");
    });
    return index + 1;
  };
  const rows = cases.map((c,i) => {
    if (corrected && corrections[c.id]) c = {...c,source:corrections[c.id]};
    const {id, initial, selected, edited} = record.rows[i];
    assert.equal(id,c.id);
    assert.equal(initial.q,c.query);
    const need = Boolean(c.detail), ask = Boolean(initial.prompt);
    assert.equal(Boolean(edited),need && ask);
    assert.equal(Boolean(selected),need && ask && initial.choices.filter(s=>new RegExp(c.choice).test(s)).length===1);
    if (edited) assert.equal(edited.q,c.detail);
    for (const state of [edited,selected].filter(Boolean)) assert.equal(state.back,c.query);
    const final = selected || edited || initial;
    return {...c,need,ask,initial:rank(initial,c),selected:rank(selected,c),edited:rank(edited,c),
      repeat:ask && edited?.prompt === initial.prompt, selectedRepeat:ask && selected?.prompt === initial.prompt,
      pending:Boolean(edited?.prompt), final:rank(final,c),
      path:selected ? "選択" : edited ? "編集" : "初回",
      lead:final.sources[0]?.title || final.prompt || "候補なし", answer:final.answers.length>0};
  });
  const count = f => rows.filter(f).length;
  const tp = count(r=>r.ask&&r.need), fp=count(r=>r.ask&&!r.need);
  const ratio = (n,d) => d ? n+"/"+d+" ("+(100*n/d).toFixed(1)+"%)" : "—";
  const summary = {
    tp,fp,fn:40-tp,tn:60-fp,precision:ratio(tp,tp+fp),recall:ratio(tp,40),
    direct:ratio(count(r=>!r.need&&r.initial),60),directFirst:count(r=>!r.need&&r.initial===1),
    missedHit:count(r=>r.need&&!r.ask&&r.initial),selected:ratio(count(r=>r.selected),count(r=>r.selected!==null)),
    edited:ratio(count(r=>r.edited),tp),editRepeat:count(r=>r.repeat),selectRepeat:count(r=>r.selectedRepeat),
    pending:count(r=>r.pending), initialMiss:count(r=>!r.initial && !r.ask),
    answered:ratio(count(r=>r.need&&r.ask&&r.final),tp),needsFinal:ratio(count(r=>r.need&&r.final),40),
    first:count(r=>r.final===1),final:count(r=>r.final),missWithAnswer:count(r=>!r.final&&r.answer),
    strict:count(r=>r.need===r.ask&&r.final)
  };
  console.log(corrected ? "Corrected" : "Frozen", summary);
  const lines = ["# 026 分野別・質問別の結果", "",
    "直接は6問中の初回一致、必要時と過剰は追加質問の表示件数。最終は選択肢を優先し、合うものがない場合は文章補足を使った結果。", "",
    "|分野|直接 /6|必要時 /4|過剰 /6|最終先頭 /10|最終候補内 /10|",
    "|---|---:|---:|---:|---:|---:|"];
  for (const topic of new Set(rows.map(r=>r.topic))) {
    const n = f => count(r=>r.topic===topic && f(r));
    lines.push("|"+[topic,n(r=>!r.need&&r.initial),n(r=>r.need&&r.ask),n(r=>!r.need&&r.ask),n(r=>r.final===1),n(r=>r.final)].join("|")+"|");
  }
  lines.push("", "## 全100問", "", "初回・選択・編集は想定原文の表示順位。×は未到達、—は未実施。質問は必要性と実際の表示を対にした。[入力と期待値](cases.txt)・[画面記録](results.json)", "",
    "|ID|相談|想定|質問（想定／実際）|初回|選択|編集|最終経路|最終先頭または質問|",
    "|---|---|---|---|---:|---:|---:|---|---|");
  const pos = n => n===null ? "—" : n || "×";
  for (const r of rows) lines.push("|"+[r.id,r.query,r.source,(r.need?"要":"不要")+"／"+(r.ask?"あり":"なし"),
    pos(r.initial),pos(r.selected),pos(r.edited),r.path,r.lead].join("|")+"|");
  const table = lines.join("\n").replace("(cases.txt)", routing ? "(../"+original.split("/")[1]+"/cases.txt)" : contextual ? "(../033-answer-sufficiency/cases.txt)" : feature === original ? "(cases.txt)" : "(../../"+original.split("/")[1]+"/cases.txt)");
  const number = routing || (round40 ? "040" : unseen ? "037" : contextual ? version : sufficiency ? "033" : updated || regression ? "032" : independent ? "031" : revision || "028");
  const heading = "# " + number + (alternate ? " 補足検査（D7で支出を選択）" : "");
  save("breakdown.md", table.replace("# 026", (fresh || independent || sufficiency ? heading : "# 026") + (corrected ? " 訂正版（G2・J4）" : "")).replace("(results.json)", "(" + prefix + "results.json)"));
  save("summary.json",JSON.stringify(summary,null,2));
  if (corrected) return;
  const follow = ["# 追加質問と回答後の結果", "",
    "過剰な聞き返しでは補足を行わない。未確定は絞り込みの案内が残る場合。", "",
    "|ID|初回の質問|表示した追加質問|選択した回答|補足して再検索した文|編集後の結果|",
    "|---|---|---|---|---|---|"];
  for (const [i,r] of rows.entries()) {
    if (!r.ask) continue;
    const {initial,edited} = record.rows[i];
    const label = r.selected === null ? "—" : initial.choices.find(s=>new RegExp(r.choice).test(s));
    const outcome = !edited ? "未実施" : r.edited ? "一致" : r.repeat ? "同じ質問" :
      r.pending ? "未確定（"+edited.prompt+"）" : "未一致";
    follow.push("|"+[r.id,r.query,initial.prompt,label,r.detail || "—",outcome].join("|")+"|");
  }
  write("followups.md",follow.join("\n"));
  if (sufficiency && fs.existsSync(path.join(root,dir,"review.tsv"))) {
    const grades = read(dir + "/review.tsv").split("\n");
    assert.equal(grades.length, rows.length);
    const labels = {S:"十分", P:"部分的", R:"原文頼み", Q:"未解決", W:"誤誘導"};
    const reviewed = rows.map((row,i) => {
      const [id, grade, note, extra] = grades[i].split("\t");
      assert.equal(id,row.id);
      assert(Object.hasOwn(labels,grade) && note && !extra, id);
      const {initial,selected,edited} = record.rows[i];
      const state = selected || edited || initial;
      if (grade === "S") assert(row.final && (state.answers.length || state.guidance.length), id);
      if (grade === "R") assert(row.final, id);
      if (grade === "Q") assert(!row.final, id);
      return {...row, grade, note, state};
    });
    const report = ["# " + number + " 回答の十分性", "",
      `[事前基準](${routing ? "../"+original.split("/")[1]+"/" : ""}data-model.md)に従い、選択・補足を含む最終画面の説明を点検した。原文の順位は候補内での位置。`, "",
      "|対象|件数|原文一致|十分|部分的|原文頼み|未解決|誤誘導|", "|---|---:|---:|---:|---:|---:|---:|---:|"];
    function tally(label, data) {
      const n = f => data.filter(f).length;
      report.push("|" + [label, data.length, n(r=>r.final), ...Object.keys(labels).map(g=>n(r=>r.grade===g))].join("|") + "|");
    }
    tally("全体",reviewed);
    tally("直接相談",reviewed.filter(r=>!r.need));
    tally("要確認相談",reviewed.filter(r=>r.need));
    for (const topic of new Set(rows.map(r=>r.topic))) tally(topic,reviewed.filter(r=>r.topic===topic));
    report.push("", "## 設問別の判断", "", "|ID|経路|原文順位|必要な説明|判定|理由|","|---|---|---:|---|---|---|");
    for (const r of reviewed) report.push("|" + [r.id,r.path,pos(r.final),r.criterion,labels[r.grade],r.note].join("|") + "|");
    report.push("", "## 採点した表示文", "");
    for (const {id,query,detail,state} of reviewed) {
      report.push("### " + id + "　" + query, "");
      if (detail) report.push("想定した補足　" + detail, "");
      const display = [state.prompt, ...state.answers, ...state.guidance].filter(Boolean);
      report.push(...(display.length ? display : ["要点・確認事項なし"]).map(t=>"> "+t.replaceAll("\n","\n> ")), "");
    }
    write("sufficiency.md",report.join("\n").trimEnd());
    console.log(report.slice(6,9).join("\n"));
  }
}
if (require.main===module && fs.existsSync(path.join(root,file))) report(JSON.parse(read(file)));

