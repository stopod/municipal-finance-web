const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const { spawn } = require("node:child_process");
const { createServer } = require("node:http");
const { pathToFileURL } = require("node:url");
const { join, resolve } = require("node:path");
const { tmpdir } = require("node:os");
const { setTimeout: delay } = require("node:timers/promises");

(async () => {
  const profile = await fs.mkdtemp(join(tmpdir(), "municipal-verify-"));
  const chromePath = process.argv[2] ?? "C:/Program Files/Google/Chrome/Application/chrome.exe";
  const chrome = spawn(chromePath,
    ["--headless", "--disable-gpu", "--no-first-run", "--remote-debugging-port=0", "--user-data-dir=" + profile, "about:blank"],
    { windowsHide: true, stdio: "ignore" });
  const stopped = new Promise((done) => chrome.once("exit", done));
  const staffAssets = new Map([
    ["/staff-procurement.html", "text/html"],
    ["/styles.css", "text/css"],
    ["/content/law-corpus.js", "text/javascript"],
    ["/content/akita-procurement.js", "text/javascript"],
    ["/staff-procurement.js", "text/javascript"],
  ]);
  const server = createServer(async (request, response) => {
    const type = staffAssets.get(request.url);
    if (!type) { response.writeHead(404).end(); return; }
    try {
      const body = await fs.readFile(resolve("." + request.url));
      response.writeHead(200, {"Content-Type": type + "; charset=utf-8"}).end(body);
    } catch {
      response.writeHead(500).end();
    }
  });
  let socket;
  async function until(f) {
    for (let i = 0; i < 150; i += 1) {
      try { const value = await f(); if (value) return value; } catch {}
      await delay(80);
    }
    throw Error("Browser timed out");
  }
  try {
    await new Promise((done, fail) => {
      server.once("error", fail);
      server.listen(0, "127.0.0.1", done);
    });
    const origin = `http://127.0.0.1:${server.address().port}`;
    const port = await until(async () => (await fs.readFile(join(profile, "DevToolsActivePort"), "utf8")).split("\n")[0]);
    const tabs = await (await fetch("http://localhost:" + port + "/json/list")).json();
    socket = new WebSocket(tabs.find((tab) => tab.type === "page").webSocketDebuggerUrl);
    await new Promise((done, fail) => {
      socket.addEventListener("open", done, { once: true });
      socket.addEventListener("error", fail, { once: true });
    });
    let serial = 0;
    const pending = new Map();
    const requests = [];
    socket.addEventListener("message", ({data}) => {
      const response = JSON.parse(data);
      if (response.method === "Network.requestWillBeSent") requests.push(response.params.request.url);
      const pair = pending.get(response.id);
      if (!pair) return;
      pending.delete(response.id);
      if (response.error) pair.fail(Error(response.error.message));
      else pair.done(response.result);
    });
    function send(method, params = {}) {
      return new Promise((done, fail) => {
        const id = ++serial;
        pending.set(id, {done, fail});
        socket.send(JSON.stringify({id, method, params}));
      });
    }
    async function evaluate(expression, userGesture = false) {
      const result = await send("Runtime.evaluate", {expression, returnByValue: true, awaitPromise: true, userGesture});
      if (result.exceptionDetails) throw Error(result.exceptionDetails.text);
      return result.result.value;
    }
    const cases = [
      ["自治体の債権の履行期限を過ぎたら、期限を指定して督促するのですか？", "債権",
        ["第240条第2項", "第171条第1項", "第231条の3第1項"], ["履行期限までに履行しない", "期限を指定"]],
      ["当初予算案の提出期限を確認したい。指定都市の期限と、それ以外の市町村の期限を比べたい。", "年度開始前",
        ["第211条第1項"], ["三十日", "二十日"]],
      ["指定金融機関を選ぶのに議会の議決が必要ですか。都道府県と市町村で義務は同じですか？", "都道府県",
        ["第168条第1項", "第168条第2項"], ["議会の議決", "市町村"]],
      ["指定公金事務取扱者には公金を扱った帳簿を記載・保存する義務がありますか？", "指定公金事務取扱者",
        ["第243条の2の2第1項"], ["帳簿を備え付け", "保存"]],
      ["予算を議決した後、議長はいつまでに長に送り、長はいつ住民に公表しますか？", "予算",
        ["第219条第1項", "第219条第2項"], ["三日以内", "直ちに", "要領を住民に公表"]],
      ["備品を買うときに入札を省ける金額はいくらですか", "別表第五", ["第234条第2項","第167条の2第1項第1号","別表第五"], ["300万円", "150万円", "規則で定める額"]],
      ["消耗品の購入で、見込み額が小さいときは随意契約で発注できますか", "予定価格", ["第234条第2項","第167条の2第1項第1号","別表第五"], ["貸借の場合", "規則で定める額"]],
      ["役所の決算はいつ議会の認定を受けますか","決算", ["第233条第3項","第145条第2項"], ["監査委員", "議会"]],
      ["予算を年度内に使い切れない場合、翌年度への繰越はできますか？","翌年度", ["第220条第3項","第213条第1項","第150条第3項","第146条第2項"], ["ただし", "避けがたい事故","五月三十一日までに繰越計算書"]],
      ["随意契約で事務用の机を買う場合、見積書は何社必要ですか？","予定価格", ["第167条の2第1項第1号"], ["規則で定める額"]],
      ["宇宙旅行の保険はどう適用されますか", null, [], []],
      ["業者が入札に参加しなかった場合はどうやって契約する？", null, [], []],
      ["入札者が一人もいない場合に随意契約へ進めますか？","入札者がない", ["第167条の2第1項第8号","第167条の2第2項"], ["契約保証金", "履行期限"]],
      ["第167条の2第1項第1号", null, ["第167条の2第1項第1号"], []],
      ["事務机を購入する契約を競争入札なしにできる額の上限を知りたい。", "別表第五", ["第167条の2第1項第1号","別表第五"], ["300万円","150万円"]],
      ["自治体の契約事務を調べています。事業について歳出予算を翌年度へ繰り越す条件と例外を知りたい", "翌年度", ["第220条第3項","第213条第1項"], ["繰越明許費","避けがたい事故"]],
      ["実務の確認です。量子コンピューターの冷却について教えてください", null, [], []],
      ["家庭用の冷蔵庫は何年で買い替えるべきですか。", null, [], []],
      ["用品を扱う業者が一社、入札に参加していません。随意契約への切替えを検討できますか", null, [], []],
      ["実務の確認です。富士山の積雪予報はどのように決まるのでしょうか。簡単に説明してください", null, [], []],
      ["事業の歳出予算を年度をまたいで支出したいです。原則と、繰越しを認める例外を確認したいです", "翌年度", ["第220条第3項","第213条第1項"], ["繰越明許費","避けがたい事故"]],
      ["繰越明許費", "翌年度に繰り越して使用", ["第213条第1項"], ["性質上","予算の定めるところ"]],
      ["契約保証金", "契約保証金", ["第167条の16第1項"], ["規則で定める率又は額"]],
      ["歳計現金の保管", "歳計現金", ["第168条の6第1項"], ["指定金融機関"]],
      ["繰越明許費はどんな条件で使える？", "翌年度に繰り越して使用", ["第213条第1項"], ["予算の定めるところ"]],
      ["自治体の会計管理者が支出するとき、長の命令のほかに何を確認する必要がありますか。", "命令", ["第232条の4第1項","第232条の4第2項"], ["債務が確定"]],
      ["入札保証金と契約保証金の違い", "入札保証金", ["第167条の7第1項","第167条の16第1項"], ["入札に参加しようとする者","契約を締結する者"]],
      ["住民監査請求の期限と出納閉鎖日をそれぞれ教えてください。", "一年を経過", ["第242条第2項","第235条の5第1項"], ["正当な理由","五月三十一日"]],
      ["民間同士の契約で契約保証金は法律上必要ですか？", null, [], []],
      ["徴収停止をした債権は消えますか。取立ての停止と、履行延期後の債権免除の根拠を比較したい。", "保全及び取立て", ["第171条の5第1項","第171条の7第1項"], ["十年を経過","弁済することができる見込みがない"]],
      ["　", null, [], []],
    ];
    const catalogSamples = [
      ["監査委員から勧告を受けたら、自治体は措置を取って監査委員へ通知する義務がありますか？", true, false],
      ["歳入の過納金を払い戻すとき、どの歳入から戻出しますか？", true, false],
      ["備品を買うときに入札を省ける金額はいくらですか", true, true],
      ["入札者が一人もいない場合に随意契約へ進めますか？", true, false],
      ["予算を年度内に使い切れない場合、翌年度への繰越はできますか", true, false],
      ["役所の決算はいつ議会の認定を受けますか", true, false],
      ["役所の決算を議会に出すときにどんな書類が必要ですか？", true, false],
      ["自治体の会計管理者が支出するとき、長の命令のほかに何を確認する必要がありますか。", true, false],
      ["行政財産と普通財産の貸付けの違い", true, false],
      ["住民監査請求の期限と出納閉鎖日をそれぞれ教えてください。", true, false],
      ["自治体の債権の履行期限を過ぎたら、期限を指定して督促するのですか？", true, false],
      ["指定公金事務取扱者が受け取った歳入を、内訳とともに払い込む手続はどの条文にありますか。", true, false],
      ["民間同士の契約で契約保証金は法律上必要ですか？", false, false],
    ];
    const page = pathToFileURL(resolve("index.html")).href;
    const sourceUrls = new Set();
    await send("Network.enable");
    await send("Browser.grantPermissions", {origin, permissions:["clipboardReadWrite","clipboardSanitizedWrite"]});
    await send("Page.bringToFront");
    await send("Emulation.setFocusEmulationEnabled", {enabled:true});
    for (const [width,height,mobile] of [[1920,1080,false],[1280,800,false],[390,844,true]]) {
      await send("Emulation.setDeviceMetricsOverride", {width,height,mobile,deviceScaleFactor:1});
      await send("Emulation.setTouchEmulationEnabled", {enabled:mobile});
      await send("Page.navigate", {url:page});
      await until(()=>evaluate("document.readyState === 'complete' && location.href === "+JSON.stringify(page)));
      const layout = await evaluate(`(() => {
        const sidebar = document.querySelector(".question-sidebar");
        const rect = sidebar.getBoundingClientRect();
        const intro = document.querySelector(".intro").getBoundingClientRect();
        const header = document.querySelector(".search-masthead").getBoundingClientRect();
        return {left:rect.left, gap:intro.left-rect.right, top:rect.top, headerBottom:header.bottom,
          introBottom:intro.bottom, overflow:getComputedStyle(sidebar).overflowY};
      })()`);
      if (mobile) {
        assert.ok(layout.top >= layout.introBottom);
      } else {
        assert.ok(Math.abs(layout.left) < 1, "Sidebar must start at the viewport edge");
        assert.ok(layout.gap >= 20 && layout.gap <= 50, "Search content must start near the sidebar");
        assert.equal(layout.top,layout.headerBottom);
        assert.equal(layout.overflow,"auto");
      }
      const questionCount = await evaluate("questionCatalog.total");
      assert.ok(questionCount >= 2018);
      assert.equal(await evaluate(`document.querySelector("#question-count").textContent`), `全${questionCount.toLocaleString("ja")}問`);
      assert.equal(await evaluate(`document.querySelectorAll("#question-catalog > details").length`), 8);
      assert.equal(await evaluate(`document.querySelectorAll("#question-catalog a").length`), 0);
      await evaluate(`for (const details of document.querySelectorAll("#question-catalog details")) details.open = true;true`);
      await until(()=>evaluate(`document.querySelectorAll("#question-catalog a").length === ${questionCount}`));
      assert.ok(await evaluate(`document.querySelectorAll(".question-spelling").length >= 2 &&
        [...document.querySelectorAll(".question-alternatives")].some(details=>!details.open) &&
        [...document.querySelectorAll(".question-topic")].every(topic=>topic.querySelector(":scope > ul").children.length===1)`));
      assert.ok(await evaluate(`(() => {
        const questions = new Set(questionCatalog.groups.flatMap(group=>group.topics.flatMap(topic=>topic.questions)));
        const links = [...document.querySelectorAll("#question-catalog a")];
        return links.every(link=>{const url=new URL(link.href);
          return url.pathname === location.pathname && url.hash === "#results-title" &&
            questions.delete(url.searchParams.get("q"));}) && questions.size === 0;
      })()`));
      await evaluate(`(() => {const input=document.querySelector("#question-filter");input.value="該当しないテスト語句";input.dispatchEvent(new Event("input"));})()`);
      assert.match(await evaluate(`document.querySelector("#question-count").textContent`), /該当する質問がありません/);
      await send("Page.navigate", {url:page});
      await until(()=>evaluate("document.readyState === 'complete' && location.href === "+JSON.stringify(page)));
      for (const [question,hasSummary,hasGuide] of catalogSamples) {
        assert.equal(await evaluate(`document.querySelector("#article-result").hidden`), false);
        assert.equal(await evaluate(`document.querySelector("#guide-title").textContent`), "参考解説");
        assert.ok(await evaluate(`document.querySelector(".results").hidden && !document.querySelector(".results #article-result")`));
        assert.equal(await evaluate(`document.querySelector("#question-index").open`), !mobile);
        assert.equal(await evaluate(`document.querySelector(".question-sidebar").getBoundingClientRect().left <
          document.querySelector(".intro").getBoundingClientRect().left`), !mobile);
        if (mobile) await evaluate(`document.querySelector("#question-index summary").click();true`);
        assert.ok(await evaluate(`document.querySelector("#question-index").open`));
        const url = await evaluate(`(() => {
          const input=document.querySelector("#question-filter");
          input.value=${JSON.stringify(question)};input.dispatchEvent(new Event("input"));
          const link=[...document.querySelectorAll("#question-catalog a")].find(link=>link.textContent===input.value);
          link.click();return link.href;
        })()`);
        await until(()=>evaluate(`document.readyState === "complete" && location.href === ${JSON.stringify(url)} &&
          document.querySelector("#status").textContent`));
        assert.equal(await evaluate(`!document.querySelector("#answer").hidden && Boolean(document.querySelector(".source"))`),hasSummary);
        assert.equal(await evaluate(`document.querySelector('#question-index [aria-current="page"]').href`),url);
        assert.equal(await evaluate(`!document.querySelector("#article-result").hidden`),hasGuide);
        if (hasGuide) {
          assert.equal(await evaluate(`document.querySelector("#guide-title").textContent`), "関連する解説");
          assert.ok(await evaluate(`!document.querySelector(".results #article-result") &&
            document.querySelector("#article-result").getBoundingClientRect().top >=
            document.querySelector(".results").getBoundingClientRect().bottom`));
          if (!mobile) {
            await evaluate("window.scrollTo(0, Math.min(300,document.documentElement.scrollHeight-innerHeight));true");
            assert.ok(await evaluate(`(() => {
              const sidebar=document.querySelector(".question-sidebar").getBoundingClientRect();
              const header=document.querySelector(".search-masthead").getBoundingClientRect();
              return scrollY>0 && Math.abs(sidebar.left)<1 && Math.abs(sidebar.top-header.bottom)<1;
            })()`));
          }
        }
        assert.ok(await evaluate("document.documentElement.scrollWidth <= innerWidth"));
        await send("Page.navigate", {url:page});
        await until(()=>evaluate("document.readyState === 'complete' && location.href === "+JSON.stringify(page)));
      }
      console.log(width+"×"+height,`全${questionCount}問の質問リンクと代表${catalogSamples.length}件の操作 OK`);
      for (const [query,lead,expectedRefs,expectedTexts] of cases) {
        await evaluate(`document.querySelector("#query").value=${JSON.stringify(query)};document.querySelector("button").click();true`);
        await until(()=>evaluate(`document.readyState === "complete" && new URL(location.href).searchParams.get("q") === ${JSON.stringify(query)} && document.querySelector("#status").textContent`));
        const state = await evaluate(`({
          width:innerWidth,
          scroll:document.documentElement.scrollWidth,
          status:document.querySelector("#status").textContent,
          answer:[...document.querySelectorAll("#answer-list li")].map(n=>n.textContent),
          limitations:document.querySelector("#limitations").textContent,
          source:[...document.querySelectorAll(".source")].map(n=>[n.querySelector("h4").textContent,n.querySelector("a[href^='https:']").href]),
          purchaseGuideVisible:!document.querySelector("#article-result").hidden,
          local:!document.querySelector("#local-check").hidden,
          localText:document.querySelector("#local-check").textContent
        })`);
        assert.equal(state.width,width);
        assert.ok(state.scroll <= width);
        for (const ref of expectedRefs) assert.ok(state.source.some(([title])=>title.includes(ref)), ref);
        for (const text of expectedTexts) assert.ok(state.answer.join(" ").includes(text), text);
        for (const [,url] of state.source) sourceUrls.add(url);
        if (query.includes("備品") || query.includes("消耗品")) assert.ok(state.local);
        if (query.includes("何社")) assert.match(state.limitations,/見積先の数/);
        if (query.startsWith("自治体の債権の履行期限を過ぎたら")) {
          assert.equal(state.limitations, "");
          assert.ok(!state.source.some(([title]) => title.includes("第240条第3項")));
        }
        if (query.startsWith("指定公金事務取扱者には")) {
          assert.match(state.status,/確認できた範囲/);
          assert.match(state.limitations,/省令/);
          assert.ok(state.local);
          assert.match(state.localText,/委託契約書/);
        }
        if (query.startsWith("当初予算案の提出期限")) {
          assert.ok(state.local);
          assert.match(state.localText,/提出日/u);
        }
        if (query === "予算を年度内に使い切れない場合、翌年度への繰越はできますか？") {
          assert.equal(state.limitations, "");
          assert.ok(!state.source.some(([title]) => title.includes("第220条第1項")));
        }
        if (/参加しなかった|一社、入札に参加していません/u.test(query)) assert.match(state.limitations,/入札者が一人もいなかった/);
        if (lead) {
          assert.ok(state.answer[0].includes(lead),state.answer[0]);
          assert.ok(await evaluate(`(() => {const a=document.querySelector("#answer-list a");a.click();return Boolean(document.getElementById(decodeURIComponent(location.hash.slice(1))));})()`));
        } else {
          assert.equal(state.answer.length,0);
        }
        if (!expectedRefs.length) assert.equal(state.source.length,0);
        if (!expectedRefs.length) assert.equal(state.purchaseGuideVisible,false);
        console.log(width+"×"+height, query.trim() || "空白", state.source.length+"件", "OK");
      }
      await evaluate(`[...document.querySelectorAll(".examples a")].find(link=>link.textContent==="少額随意契約").click();true`);
      await until(() => evaluate(`document.readyState === "complete" && document.querySelector("#query").value === "少額随意契約" &&
        !document.querySelector("#article-result").hidden`));
      function submitFinanceCheck(id, values) {
        return evaluate(`(() => {
          const form = document.getElementById(${JSON.stringify(id)});
          form.closest("details").open = true;
          for (const [key, value] of Object.entries(${JSON.stringify(values)})) form.elements[key].value = value;
          form.requestSubmit();
          const result = form.nextElementSibling;
          return {text:result.textContent, links:[...result.querySelectorAll("a")].map(a=>a.href),
            scroll:document.documentElement.scrollWidth};
        })()`);
      }
      const contract = { category:"二　財産の買入れ", authority:"municipality", estimate:"1000000",
        limit:"1000000", provenance:"契約規則・予定価格調書（検証用）" };
      for (const [date, message, revision] of [
        ["2025-03-31", /800,000円.*上限を超えています/u, "20250328_507CO0000000094"],
        ["2025-04-01", /1,500,000円.*金額要件を満たします/u, "20250401_507CO0000000153"],
        ["2026-12-12", /1,500,000円.*金額要件を満たします/u, "20261001_508CO0000000274"],
        ["2026-12-13", /法令版で判定できません/u, null],
      ]) {
        const check = await submitFinanceCheck("contract-amount", { ...contract, date });
        assert.match(check.text, message);
        assert.ok(check.scroll <= width);
        if (revision) {
          assert.ok(check.links.some((url)=>url.includes(revision)));
          assert.match(check.text, /予定価格調書/u);
          for (const link of check.links) sourceUrls.add(link);
        } else assert.equal(check.links.length, 0);
      }
      const notSatisfied = await submitFinanceCheck("contract-amount", { date:"2026-12-12", estimate:"1000001" });
      assert.match(notSatisfied.text, /金額要件を満たしません/u);
      await evaluate(`document.querySelector("#query").value="予算を年度内に使い切れない場合、翌年度への繰越はできますか？";
        document.querySelector(".search-row button").click();true`);
      await until(() => evaluate(`document.readyState === "complete" && Boolean(document.getElementById("budget-carryover"))`));
      const carryover = await submitFinanceCheck("budget-carryover", {
        date:"2026-12-12", expectedUnspent:"satisfied", budgetAuthorization:"satisfied",
        commitment:"satisfied", provenance:"補正予算書・事故記録（検証用）",
      });
      assert.match(carryover.text, /繰越明許費.*入力上、要件に該当.*事故繰越し.*要件の確認が必要.*避けがたい事故/u);
      assert.ok(carryover.scroll <= width);
      assert.ok(carryover.links.some((url)=>url.includes("20261203_508AC0000000027")));
      const accidents = await submitFinanceCheck("budget-carryover", {
        expectedUnspent:"unsatisfied", unavoidable:"satisfied", unfinishedBecauseOfAccident:"satisfied",
      });
      assert.match(accidents.text, /繰越明許費.*該当しない要件あり.*事故繰越し.*入力上、要件に該当/u);
      console.log(width+"×"+height, "Lean判定・改正前後・根拠リンク OK");
      await evaluate(`[...document.querySelectorAll(".examples a")].find(link=>link.textContent==="少額随意契約").click();true`);
      await until(() => evaluate(`document.readyState === "complete" && document.querySelector("#query").value === "少額随意契約" &&
        !document.querySelector("#article-result").hidden`));
      await evaluate(`document.querySelector('a[href="small-contract.html"]').click();true`);
      await until(() => evaluate(`document.readyState === "complete" && location.pathname.endsWith("/small-contract.html")`));
      await evaluate(`document.querySelector('a[href="staff-procurement.html"]').click();true`);
      await until(() => evaluate(`document.readyState === "complete" && Boolean(document.querySelector("#staff-memo")?.value)`));
      assert.equal(await evaluate("innerWidth"), width);
      assert.ok(await evaluate("document.documentElement.scrollWidth <= innerWidth"));
      const urls = await evaluate(`[...document.querySelectorAll('main a[href^="https:"]')].map(link=>link.href)`);
      assert.equal(urls.length, 7);
      assert.equal(urls.filter((url)=>url.includes("city.akita.lg.jp")).length,4);
      for (const url of urls) sourceUrls.add(url);
      assert.match(await evaluate(`document.querySelector("#case-status").textContent`), /未入力/);
      const urlBefore = await evaluate("location.href");
      const requestCount = requests.length;
      for (const [date, message] of [["2025-02-17","旧版"],["2026-12-12","案件への適用は未確認"],["2028-03-19","将来"]]) {
        await evaluate(`(() => {const field=document.querySelector("#case-date");field.value=${JSON.stringify(date)};field.dispatchEvent(new Event("input"));})()`);
        assert.ok((await evaluate(`document.querySelector("#case-status").textContent`)).includes(message));
        const memo = await evaluate(`document.querySelector("#staff-memo").value`);
        for (const term of [date,"施行日","第120条第2号","第121条第1項・第2項","別表第2の2・3","追加確認事項"]) assert.ok(memo.includes(term), term);
        assert.equal(await evaluate("location.href"),urlBefore);
      }
      assert.equal(await evaluate("localStorage.length + sessionStorage.length"),0);
      assert.equal(await evaluate("location.href"),urlBefore);
      assert.equal(requests.length,requestCount);
      await evaluate(`document.querySelector("#copy-memo").click();true`, true);
      const localCopy = await until(() => evaluate(`document.querySelector("#copy-status").textContent`));
      if (localCopy.includes("選択しました")) {
        assert.ok(await evaluate(`(() => {const m=document.querySelector("#staff-memo");return m.selectionStart===0&&m.selectionEnd===m.value.length;})()`));
      } else {
        assert.match(localCopy,/コピーしました/);
      }
      const staffPage = origin + "/staff-procurement.html";
      await send("Page.navigate", {url:staffPage});
      await until(() => evaluate(`document.readyState === "complete" && location.href === ${JSON.stringify(staffPage)} && Boolean(document.querySelector("#staff-memo")?.value)`));
      const staffRequests = requests.length;
      await evaluate(`(() => {const d=document.querySelector("#case-date");d.value="2028-03-19";d.dispatchEvent(new Event("input"));document.querySelector("#copy-memo").click();})()`, true);
      const copyMessage = await until(() => evaluate(`document.querySelector("#copy-status").textContent`));
      if (!copyMessage.includes("コピーしました")) {
        const diag = await evaluate(`(async () => {
          try { await navigator.clipboard.writeText(document.querySelector("#staff-memo").value); return "Clipboard write passed"; }
          catch (error) { return error.name + ": " + error.message + " focus=" + document.hasFocus(); }
        })()`, true);
        assert.match(copyMessage,/コピーしました/,diag);
      }
      const copiedText = await evaluate("navigator.clipboard.readText()", true);
      assert.equal(copiedText.replaceAll("\r\n", "\n"), await evaluate(`document.querySelector("#staff-memo").value`));
      assert.equal(await evaluate("location.href"),staffPage);
      // Chrome may fetch the same-origin favicon after the document is complete.
      assert.deepEqual(requests.slice(staffRequests).filter((url) => url !== origin + "/favicon.ico"), []);
      console.log(width+"×"+height,"法令解説 → 秋田市資料 → 日付・確認メモ・クリップボード・通信なし OK", localCopy);
    }
    for (const url of sourceUrls) {
      const response = await fetch(url,{signal:AbortSignal.timeout(15000)});
      assert.equal(response.status, 200, url);
      console.log(response.status, url);
    }
    console.log(await evaluate("navigator.userAgent"));
  } finally {
    socket?.close();
    chrome.kill();
    server.closeAllConnections();
    server.close();
    await Promise.race([stopped,delay(1500)]);
    await fs.rm(profile,{recursive:true,force:true,maxRetries:4}).catch(()=>{});
  }
})().catch((error) => { console.error(error); process.exitCode = 1; });
