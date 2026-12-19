const assert = require("node:assert/strict");
const fs = require("node:fs");
const {createLawSearch} = require("../law-search.js");
const raw = fs.readFileSync(require.resolve("../content/law-corpus.js"),"utf8").trim();
const search = createLawSearch(JSON.parse(raw.slice("const lawCorpus = ".length,-1)));
const tests = [
  ["滞納処分費を何年度に計上するか","142条第3項",/歳入/],
  ["指定公金事務取扱者の帳簿の備付けや保存について","243条の2の2第1項",/保存/],
  ["指定公金事務取扱者の名称変更の届出はいつですか","243条の2第3項",/あらかじめ/],
  ["年度内に業者から誤払いの返納を受けた場合の戻入先は？","159条第1項",/戻入/],
  ["小切手振出時に会計管理者が通知すべき相手は？","165条の3第2項",/指定代理金融機関/],
  ["収納代理金融機関の収納事務を総括する機関は？","168条の2第1項",/総括/],
  ["債務者の所在不明で徴収停止する際の財産要件は？","171条の5第1項第2号",/費用/],
  ["備品を売り払う前に不用決定が必要ですか","170条の4第1項",/不用/],
  ["物品の取扱職員が担当品を譲り受けることは可能？","239条第2項",/政令/],
  ["住民監査請求で勧告後の措置報告を受けたら誰に通知し公表しますか","242条第9項",/請求人/],
];
const failed = tests.filter(([q,place,pattern])=>{
  const r = search(q);
  return r.evidence[0]?.doc.place !== "第"+place || !pattern.test(r.points[0]?.text);
});
assert.deepEqual(failed.map(t=>t[1]),[]);

const controls = [
  ["少額の債権を徴収停止するとき取立費用と比較しますか","171条の5第1項第3号"],
  ["指定納付受託者は帳簿を保存する必要がありますか","231条の2の6第1項"],
  ["小切手の未払資金を繰り越すときは？","165条の5第1項"],
  ["地方自治法第242条第5項","242条第5項"],
  ["地方自治法施行令第168条の3第2項","168条の3第2項"],
  ["備品の少額随意契約に使う基準額は？","167条の2第1項第1号"],
  ["住民監査請求の勧告前に請求要旨を誰に通知しますか","242条第3項"],
];
for (const [q,place] of controls) assert.equal(search(q).evidence[0]?.doc.place,"第"+place,q);
console.log("10 variants and 7 controls passed");

const old = "../specs/040-unseen-review/";
const dir = "../specs/041-procedure-stage/";
const before = require(old+"results.json");
const after = require(dir+"results.json");
for (const key of ["cases","corpus","rubric"]) assert.equal(after.stamp[key],before.stamp[key]);
const grades = folder => fs.readFileSync(require.resolve(folder+"review.tsv"),"utf8").trim().split(/\r?\n/);
const prev = grades(old);
const next = grades(dir);
assert.equal(next.length,100);
assert.equal(after.rows.length,100);
let changed = 0;
for (const [i,row] of after.rows.entries()) {
  const {id,initial} = row;
  const [oldId,grade] = prev[i].split("\t");
  assert.equal(id,oldId);
  if (grade !== "W") {
    assert.deepEqual(row,before.rows[i],id);
    assert.equal(next[i],prev[i],id);
    continue;
  }
  changed++;
  assert.equal(initial.q,before.rows[i].initial.q);
  assert(!initial.prompt && next[i].startsWith(id+"\tS\t"),id);
  const result = search(initial.q);
  assert(result.points.length && initial.sources.length,id);
  for (const {doc,text} of result.points) {
    assert(result.evidence.some(e=>e.doc===doc),id);
    assert(initial.answers.some(a=>a.includes(text)),id);
  }
}
assert.equal(changed,10);
const summary = require(dir+"summary.json");
const baseline = require(old+"summary.json");
for (const key of ["first","final","directFirst","strict"]) assert.equal(summary[key],baseline[key]+10);
console.log("041: 10 corrected, 90 unchanged");
