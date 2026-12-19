const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const {execFileSync} = require("node:child_process");
const {createHash} = require("node:crypto");
const root = path.resolve(__dirname, "..");

const read = file => fs.readFileSync(path.join(root,file), "utf8").replaceAll("\r","").trim();
const hash = text => createHash("sha256").update(text).digest("hex");
module.exports = function verify({dir,base,reference}) {
  const load = file => JSON.parse(read(dir + file));
  const input = read(dir + "cases.txt");
  const baseline = JSON.parse(read(reference + "/results.json")).stamp;
  const readApp = process.argv[2] === "--archive"
    ? file => execFileSync("git", ["show", base + ":" + file], {cwd:root, encoding:"utf8"}).replaceAll("\r","").trim()
    : read;
  const stamp = {
    cases:hash(input), corpus:hash(read("content/law-corpus.js")),
    app:hash(["index.html","law-search.js","search.js","styles.css"].map(readApp).join("\n")),
    rubric:hash(read(dir + "data-model.md"))
  };
  assert.equal(stamp.corpus,baseline.corpus);
  assert.equal(stamp.app,baseline.app);
  const norm = s => s.normalize("NFKC").toLowerCase().replace(/[\p{P}\p{S}\s]/gu,"");
  const grams = s => new Set(Array.from({length:s.length-2},(_,i)=>s.slice(i,i+3)));
  const cases = input.split(/^# /mu).filter(Boolean).flatMap((block,i)=>{
    const [, ...rows] = block.trim().split("\n");
    assert.equal(rows.length,10);
    return rows.map((line,j)=>{
      const [scenario,criterion] = line.split("\t");
      const fields = scenario.split(" ");
      assert.equal(fields.length,j<6?2:4,line);
      assert(criterion);
      if (j>=6) new RegExp(fields[3]);
      const source=fields[0].replace(/^法/,"地方自治法第").replace(/^令/,"地方自治法施行令第");
      return {id:String.fromCharCode(65+i)+(j+1),query:fields[1],detail:fields[2],criterion,source};
    });
  });
  const questions = cases.flatMap(({id,query,detail})=>[[id,query],...(detail?[[id+"補足",detail]]:[])])
    .map(([id,text])=>({id,text,key:norm(text),set:grams(norm(text)),score:0}));
  assert.equal(questions.length,140);
  assert.equal(new Set(questions.map(q=>q.key)).size,140);
  function compare() {
    const git = (args,input) => execFileSync("git",args,{cwd:root,input,maxBuffer:256*1024*1024});
    const files = git(["ls-tree","-r","-z",base]).toString().split("\0").filter(Boolean)
      .map(entry=>{const [meta,file]=entry.split("\t");return {file,oid:meta.split(" ")[2]};});
    const data = git(["cat-file","--batch"],files.map(f=>f.oid+"\n").join(""));
    const seen = new Set();
    const index = new Map();
    for(const q of questions) for(const g of q.set) {
      if(!index.has(g)) index.set(g,[]);
      index.get(g).push(q);
    }
    function nearest(text,file,skip) {
      const key = norm(text);
      if(key.length<8 || key.length>180 || seen.has(key)) return;
      seen.add(key);
      const set = grams(key), counts = new Map();
      for(const g of set) for(const q of index.get(g)||[]) if(q!==skip)
        counts.set(q,(counts.get(q)||0)+1);
      for(const [q,count] of counts) {
        const score = 2*count/(q.set.size+set.size);
        if(score>q.score) Object.assign(q,{score,file,nearest:text});
      }
    }
    let offset=0;
    for(const {file,oid} of files) {
      const end = data.indexOf(10,offset);
      const [id,type,size] = data.toString("utf8",offset,end).split(" ");
      assert.equal(id,oid);
      assert.equal(type,"blob");
      const body = data.toString("utf8",end+1,end+1+Number(size));
      offset = end+2+Number(size);
      const normalized = norm(body);
      for(const q of questions) assert(!normalized.includes(q.key),q.id+" in "+file);
      for(const piece of body.split(/[\n\t"|\x27` ]+/u)) if(piece.length>=8 && piece.length<=180) nearest(piece,file);
    }
    for(const q of questions) nearest(q.text,q.id,q);
    return {base,files:files.length,candidates:seen.size,rows:questions.map(({id,text,score,file,nearest})=>({id,text,score,file,nearest}))};
  }
  const mode=process.argv[2];
  if(mode==="--freeze" || mode==="--preview") {
    const report=compare();
    console.log(report.files,report.candidates);
    for(const q of report.rows.sort((a,b)=>b.score-a.score).slice(0,12)) console.log(q.id,q.score.toFixed(3),q.nearest);
    if(mode==="--freeze") {
      assert(!fs.existsSync(path.join(root,dir,"freeze.json")));
      const save=(name,value)=>fs.writeFileSync(path.join(root,dir,name),JSON.stringify(value,null,2)+"\n",{flag:"wx"});
      save("novelty.json",report);
      save("freeze.json",{base,stamp,novelty:hash(read(dir+"novelty.json"))});
    }
  } else {
    const frozen=load("freeze.json");
    assert.deepEqual(frozen,{base,stamp,novelty:hash(read(dir+"novelty.json"))});
    const record=load("results.json");
    assert.deepEqual(record.stamp,stamp);
    assert.equal(record.rows.length,100);
    const grades=read(dir+"review.tsv").split("\n");
    assert.equal(grades.length,100);
    const summary=load("summary.json");
    const counts={S:0,P:0,R:0,Q:0,W:0};
    let tp=0,fp=0,first=0,final=0,selected=0,edited=0;
    for(const [i,r] of record.rows.entries()){
      const [id,grade,reason]=grades[i].split("\t");
      assert.equal(r.id,cases[i].id);
      assert.equal(id,r.id);
      assert.equal(r.initial.q,cases[i].query);
      if(r.initial.prompt) cases[i].detail ? tp++ : fp++;
      const rank = state => !state || state.prompt ? 0 : 1 + state.sources.findIndex(s=>{
        const title=s.title.replaceAll(" ","");
        return title.startsWith(cases[i].source) && !/^(?:\d|の\d)/u.test(title.slice(cases[i].source.length));
      });
      const position=rank(r.selected || r.edited || r.initial);
      if(position) final++;
      if(position===1) first++;
      if(rank(r.selected)) selected++;
      if(rank(r.edited)) edited++;
      if(grade==="S" || grade==="R") assert(position,id);
      assert(Object.hasOwn(counts,grade)&&reason);
      counts[grade]++;
    }
    assert.equal(tp,summary.tp);
    assert.equal(fp,summary.fp);
    assert.equal(final,summary.final);
    assert.equal(first,summary.first);
    assert.equal(selected,parseInt(summary.selected,10));
    assert.equal(edited,parseInt(summary.edited,10));
    assert(read(dir+"sufficiency.md").includes(["全体",100,summary.final,...Object.values(counts)].join("|")));
    console.log("Verified",counts,{tp,fp});
  }
};
