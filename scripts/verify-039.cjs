const fs = require("node:fs");
const assert = require("node:assert/strict");
const {createLawSearch} = require("../law-search.js");
const raw = fs.readFileSync(require.resolve("../content/law-corpus.js"),"utf8").trim();
const search = createLawSearch(JSON.parse(raw.slice("const lawCorpus = ".length,-1)));
const examples = [
  ["市の備品をせり売りにする条件を政令との関係で教えて", "234条第2項", /政令/],
  ["時価より大幅に安い見込みを随契の理由にできますか", "167条の2第1項第7号", /著しく有利/],
  ["競争入札に付す方が不利なとき随意契約の根拠は何ですか", "167条の2第1項第6号", /不利/],
  ["契約保証金を国債で代替する場合の準用元はどこですか", "167条の16第2項", /準用/],
  ["落札業者が契約を拒否した場合の随契の事由は何号か", "167条の2第1項第9号", /契約/],
  ["最低制限価格に全ての札が届かず直ちに再度入札できますか", "167条の8第4項", /直ちに/],
  ["議会に予算を出すとき説明書を提出する時期と主体は", "211条第2項", /長/],
  ["歳入と歳出の款の区分は何を基準に分けるのか", "216条第1項", /性質.*目的/],
  ["光熱水費の期間が二年度にまたがる場合の所属年度は", "143条第1項第3号", /支払期限/],
  ["継続費の未支出の年割額はいつまで繰り越せますか", "145条第1項", /継続年度の終/],
  ["出納閉鎖後の支出は何年度の扱いでしょうか", "165条の7第1項", /現年度/],
  ["自治体の支出は誰のために限られるのですか", "232条の5第1項", /債権者/],
  ["法に列挙された支出の方法を一覧にしたい", "232条の5第2項", /資金前渡.*口座振替/],
  ["自治体の財務で債権の定義に入る権利とは何か", "240条第1項", /金銭/],
  ["非強制徴収債権が少額で取立費用にも満たないとき徴収停止できる条件は", "171条の5第1項第3号", /費用/],
  ["公用に使うと決定した段階で行政財産に分類されますか", "238条第4項", /決定/],
  ["行政財産の貸付禁止に反する行為の効力はどうなるか", "238条の4第6項", /無効/],
  ["決算に付ける監査委員の意見を単独で決定できますか", "233条第4項", /合議/],
  ["決算で主要な施策の成果の説明書を添付する義務はあるか", "233条第5項", /成果/],
];
const failed=[];
for(const [query,place,pattern] of examples) {
  const r=search(query);
  if (!r.points.some(({doc,text})=>doc.place==="第"+place && pattern.test(text) && r.evidence.some(e=>e.doc===doc))) failed.push(place);
}
assert.deepEqual(failed,[]);
console.log("19 decision variants passed");

const controls = [
  ["出納閉鎖後の収入と支出をそれぞれどの年度に入れますか", ["第160条第1項", "第165条の7第1項"]],
  ["契約上の義務を履行しなかったら契約保証金の帰属はどう決まる？", ["第234条の2第2項"]],
  ["決算を監査委員の審査に付し、意見を合議で決める手続を教えて", ["第233条第2項","第233条第4項"]],
  ["財産の定義に物品や債権は入りますか", ["第237条第1項"]],
  ["最低制限価格を下回った場合の落札者の決め方は？", ["第167条の10第2項"]],
];
for (const [question, places] of controls) {
  const r = search(question);
  for (const place of places) assert(r.points.some(p=>p.doc.place===place),question);
}
console.log("5 neighboring procedures passed");

if (process.argv[2] !== "--rules") {
  const old = "../specs/038-intent-routing/";
  const dir = "../specs/039-complete-answers/";
  const before = require(old+"results.json");
  const after = require(dir+"results.json");
  const summary = require(dir+"summary.json");
  const grades = folder => fs.readFileSync(require.resolve(folder+"review.tsv"),"utf8").trim().split(/\r?\n/);
  const prev=grades(old), next=grades(dir);
  for (const field of ["cases","corpus","rubric"]) assert.equal(after.stamp[field],before.stamp[field]);
  assert.equal(after.rows.length,100);
  assert.equal(next.length,100);
  assert.equal(summary.strict,100);
  assert.equal(summary.tp,40);
  assert.equal(summary.fp+summary.fn+summary.selectRepeat+summary.editRepeat,0);
  assert.equal(summary.selected,"39/39 (100.0%)");
  assert.equal(summary.edited,"40/40 (100.0%)");
  const changed={Q:0,P:0,R:0};
  for (const [i,row] of after.rows.entries()) {
    const {id,initial}=row;
    const [oldId,grade]=prev[i].split("\t");
    assert.equal(id,oldId);
    assert.equal(initial.q,before.rows[i].initial.q);
    assert(next[i].startsWith(id+"\tS\t"),id);
    if (grade==="S") {
      assert.deepEqual(row,before.rows[i],id);
      assert.equal(next[i],prev[i],id);
      continue;
    }
    changed[grade]++;
    assert(!initial.prompt && initial.answers.length && initial.sources.length,id);
    const result=search(initial.q);
    assert(result.points.length,id);
    for(const {doc,text} of result.points) {
      assert(result.evidence.some(e=>e.doc===doc),id);
      assert(initial.answers.some(answer=>answer.includes(text)),id);
    }
  }
  assert.deepEqual(changed,{Q:13,P:5,R:1});
  console.log("039: 19 reviewed changes, 81 unchanged, 40 correct follow-ups");
}
