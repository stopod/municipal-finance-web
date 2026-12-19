const fs = require("node:fs");
const assert = require("node:assert/strict");
const {createLawSearch} = require("../law-search.js");
const raw = fs.readFileSync(require.resolve("../content/law-corpus.js"),"utf8").trim();
const search = createLawSearch(JSON.parse(raw.slice("const lawCorpus = ".length,-1)));
const rules = [
  ["一般競争の参加資格を定めたら公開する必要はある？", "167条の5第2項"],
  ["予算の執行手続を定める権限は誰にあるのか", "220条第1項"],
  ["随時の歳入で納入通知書を送付するときの所属年度は？", "142条第1項第2号"],
  ["随時の収入で納入通知書を発しない場合は何年度の歳入ですか", "142条第1項第3号"],
  ["歳入の過納金の払い戻しに資金前渡はできますか", "161条第2項"],
  ["手数料の徴収を不正に免れた者への過料は条例でいくらまで？", "228条第3項"],
  ["概算払の精算残金を返すとき元の経費にどう戻すのか", "159条第1項"],
  ["指定金融機関に小切手を持参されたら振出し後半年でも支払義務がありますか", "232条の6第2項"],
  ["手数料の徴収違反に対する過料の限度を条例に書きたい", "228条第2項"],
  ["現金は物品から除外されるのでしょうか", "239条第1項第1号"],
  ["定期監査のほかに臨時の財務監査をする条件は？", "199条第5項"],
  ["監査委員が外部の業者に帳簿の提出を要求できる条件は", "199条第8項"],
  ["出納閉鎖後に精算残金の戻入金を受け取った年度の扱いは？", "160条第1項"],
  ["財務の定期監査は最低何回必要ですか", "199条第4項"],
  ["包括外部監査人が監査委員と協議し関係人に帳簿の提出を求める権限は？", "252条の38第1項"],
];
const has = (result, place) => result.points.some(({doc}) => doc.place==="第"+place && result.evidence.some(e=>e.doc===doc));
const failures = rules.filter(([q,p])=>!has(search(q),p));
assert.deepEqual(failures,[]);
for (const q of ["街路樹の苗の購入で年度またぎの相談です", "物品購入で納入と支払いが別の日になります。扱いに迷っています"]) {
  const r=search(q);
  assert(r.clarification && !r.evidence.length && !r.points.length,q);
  const target=r.clarification.options.find(([name])=>name.includes("支出する年度"))[1];
  assert(has(search(target,q),"143条第1項第4号"));
}
assert.deepEqual(search("地方自治法第199条第8項").points,[]);
assert(has(search("少額随意契約で物品購入をする場合の上限金額は？"),"167条の2第1項第1号"));
console.log("Intent variants and controls passed");

if (process.argv[2] !== "--rules") {
  const dir="../specs/038-intent-routing/";
  const old="../specs/037-unseen-sufficiency/";
  const before=require(old+"results.json");
  const after=require(dir+"results.json");
  const summary=require(dir+"summary.json");
  const review = folder => fs.readFileSync(require.resolve(folder+"review.tsv"),"utf8").trim().split(/\r?\n/);
  const current=review(dir), previous=review(old);
  for(const key of ["cases","rubric","corpus"]) assert.equal(after.stamp[key],before.stamp[key]);
  assert.equal(after.rows.length,100);
  assert.equal(current.length,100);
  assert.equal(summary.fn,0);
  assert(summary.fp<=13);
  assert.equal(summary.selectRepeat+summary.editRepeat,0);
  assert.equal(summary.selected,"39/39 (100.0%)");
  assert.equal(summary.edited,"40/40 (100.0%)");
  let improved=0;
  for(const [i,row] of after.rows.entries()){
    const {id,initial,selected,edited}=row;
    assert.equal(initial.q,before.rows[i].initial.q);
    if(previous[i].includes("\tW\t")){
      improved++;
      assert(current[i].startsWith(id+"\tS\t"),id);
      if(["D10","F7","F10"].includes(id)){
        assert(initial.prompt && !initial.answers.length && !initial.sources.length,id);
        assert.deepEqual(selected.answers,edited.answers,id);
      } else assert(!initial.prompt,id);
      const state=selected || initial;
      const live=search(state.q,selected ? initial.q : undefined);
      assert(live.points.length && state.answers.length,id);
      for(const {doc,text} of live.points){
        assert(live.evidence.some(e=>e.doc===doc),id);
        assert(state.answers.some(a=>a.includes(text)),id);
      }
    } else {
      assert.deepEqual(row,before.rows[i],id);
      assert.equal(current[i],previous[i],id);
    }
  }
  assert.equal(improved,12);
  assert.equal(current.filter(line=>line.includes("\tS\t")).length,81);
  console.log("038: 12 reviewed improvements, 88 unchanged screens");
}
