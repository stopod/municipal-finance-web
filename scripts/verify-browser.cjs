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
      ["備品を買うときに入札を省ける金額はいくらですか", "別表第五", ["第234条第2項","第167条の2第1項第1号","別表第五"], ["300万円", "150万円", "規則で定める額"]],
      ["消耗品の購入で、見込み額が小さいときは随意契約で発注できますか", "予定価格", ["第234条第2項","第167条の2第1項第1号","別表第五"], ["貸借の場合", "規則で定める額"]],
      ["役所の決算はいつ議会の認定を受けますか","決算", ["第233条第3項","第145条第2項"], ["監査委員", "議会"]],
      ["予算を年度内に使い切れない場合、翌年度への繰越はできますか","翌年度", ["第220条第3項","第213条第1項"], ["ただし", "避けがたい事故"]],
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
      ["　", null, [], []],
    ];
    const page = pathToFileURL(resolve("index.html")).href;
    const sourceUrls = new Set();
    await send("Network.enable");
    await send("Browser.grantPermissions", {origin, permissions:["clipboardReadWrite","clipboardSanitizedWrite"]});
    await send("Page.bringToFront");
    await send("Emulation.setFocusEmulationEnabled", {enabled:true});
    for (const [width,height,mobile] of [[1280,800,false],[390,844,true]]) {
      await send("Emulation.setDeviceMetricsOverride", {width,height,mobile,deviceScaleFactor:1});
      await send("Emulation.setTouchEmulationEnabled", {enabled:mobile});
      await send("Page.navigate", {url:page});
      await until(()=>evaluate("document.readyState === 'complete' && location.href === "+JSON.stringify(page)));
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
          local:!document.querySelector("#local-check").hidden
        })`);
        assert.equal(state.width,width);
        assert.ok(state.scroll <= width);
        for (const ref of expectedRefs) assert.ok(state.source.some(([title])=>title.includes(ref)), ref);
        for (const text of expectedTexts) assert.ok(state.answer.join(" ").includes(text), text);
        for (const [,url] of state.source) sourceUrls.add(url);
        if (query.includes("備品") || query.includes("消耗品")) assert.ok(state.local);
        if (query.includes("何社")) assert.match(state.limitations,/見積先の数/);
        if (/参加しなかった|一社、入札に参加していません/u.test(query)) assert.match(state.limitations,/入札者が一人もいなかった/);
        if (lead) {
          assert.ok(state.answer[0].includes(lead),state.answer[0]);
          assert.ok(await evaluate(`(() => {const a=document.querySelector("#answer-list a");a.click();return Boolean(document.getElementById(decodeURIComponent(location.hash.slice(1))));})()`));
        } else {
          assert.equal(state.answer.length,0);
        }
        if (!expectedRefs.length) assert.equal(state.source.length,0);
        console.log(width+"×"+height, query.trim() || "空白", state.source.length+"件", "OK");
      }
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
      assert.equal(requests.length,staffRequests);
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
