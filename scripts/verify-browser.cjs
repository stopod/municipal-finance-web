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
  const assessment = /^--assessment(?:-before|-0(?:28|29|30|31|32|33|34|35|36|37|38|39|40|41)|-032-regression)?$/.test(process.argv[2]);
  const practical = assessment || ["--practical", "--fresh", "--unseen", "--clarification-eval"].includes(process.argv[2]);
  const chromePath = process.argv.slice(practical ? 3 : 2).find(arg => arg !== "--check-choice")
    ?? "C:/Program Files/Google/Chrome/Application/chrome.exe";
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
      if (result.exceptionDetails) {
        throw Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
      }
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
    if (assessment) {
      await require("./assessment.cjs")({page, send, evaluate, until});
      return;
    }
    if (practical) {
      const run = process.argv[2] === "--clarification-eval"
        ? require("./clarification-eval.cjs") : require("./practical.cjs");
      await run({page, send, evaluate, until});
      return;
    }
    const sourceUrls = new Set();
  const checklistIds = new Set([
    "administrative-audit-timeliness",
    "administrative-property-discontinued-use-handover",
    "appointed-bank-announcement",
    "approved-budget-accounting-notice",
    "audit-administration-principles",
    "audit-opinion-publication",
    "audit-recommendation-decision",
    "audit-recommendation-response",
    "audit-report-measures-notice",
    "audit-request-by-executive",
    "audit-result-no-consensus",
    "audit-result-report",
    "bank-inspection",
    "bid-award-criteria",
    "budget-detail-attachments",
    "budget-execution-internal-oversight",
    "budget-execution-planning-and-allocation",
    "cash-inspection",
    "cash-keeping",
    "comprehensive-external-audit-contract",
    "comprehensive-external-audit-document",
    "comprehensive-external-audit-report",
    "continuing-expense-settlement",
    "continuing-expenses",
    "contract-inspection",
    "cross-boundary-public-facility",
    "customary-property-use-council-resolution",
    "debt-budget-terms",
    "debt-waiver",
    "designated-payment-provider-publication",
    "designated-payment-receipt-report",
    "designated-payment-recordkeeping",
    "expenditure-before-payment-review",
    "expenditure-commitment-compliance",
    "external-audit-inquiry",
    "facility-fee",
    "facility-manager-designation",
    "facility-manager-fees",
    "facility-manager-report",
    "fund-operation-report",
    "funds-advance-to-agent",
    "funds-remittance",
    "gross-budget",
    "nominated-bid-notice",
    "ordinary-property-securities-trust",
    "prefectural-audit-secretariat",
    "public-agent-ledger",
    "public-bid-notice",
    "public-property-prior-consultation",
    "relent-debt-waiver",
    "remote-creditor-notice",
    "remote-payment-cancellation",
    "revenue-assessment-review",
    "revenue-security-nonpayment-notice",
    "service-fee",
    "settlement-auditor-review-and-opinion",
    "settlement-public-summary",
    "settlement-rejection-measures-disclosure",
    "settlement-submission-to-assembly",
    "settlement-submission-to-chief"
  ]);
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
      if (width === 1920) {
        const mistakes = await evaluate(`(() => {
          const target = document.querySelector("#finance-checks");
          const checks = questionCatalog.groups.flatMap(({ topics }) => topics).filter(({ decision }) => decision?.formId);
          const find = createLawSearch(lawCorpus);
          const missing = [];
          try {
            for (const { id, representative, curated, decision } of checks) {
              for (const question of new Set([representative, ...curated])) {
                target.replaceChildren();
                renderFinanceRuleForms(find(question), question);
                const matches = [...target.querySelectorAll("[id]")].filter((node) => node.id === decision.formId);
                const [guide] = matches;
                const isChecklist = new Set(${JSON.stringify([...checklistIds])}).has(decision.formId);
                const valid = matches.length === 1 && (isChecklist
                  ? guide.matches(".finance-checklist") && !guide.querySelector("form,input,select,button") && guide.querySelector("[data-checklist-sources] a")
                  : guide.matches("form"));
                if (!valid) missing.push(id + ": " + question);
              }
              for (const version of financeRuleSources) {
                if (!version.rules[decision.formId]?.sources.length) missing.push(id + " の参照版 " + version.from);
              }
            }
          } finally {
            target.replaceChildren();
            target.hidden = true;
          }
          return missing;
        })()`);
        assert.deepEqual(mistakes, [], "台帳の判定と登録済み自然文・参照版の不一致");
      }
      assert.ok(await evaluate(`(() => {
        const questionIndex = document.querySelector("#question-index");
        const information = document.querySelector(".search-information");
        const followsQuestionIndex = questionIndex.nextElementSibling === information;
        questionIndex.open = false;
        const date = document.querySelector("#search-source-date").textContent;
        const method = document.querySelector("#search-method-title").parentElement;
        const items = [...document.querySelectorAll("#search-source-laws li")];
        return followsQuestionIndex && information.getBoundingClientRect().top >= questionIndex.getBoundingClientRect().bottom
          && information.getBoundingClientRect().height > 0 && document.querySelector("#search-method-title").checkVisibility()
          && method.querySelectorAll("ol li").length === 4 && method.textContent.includes("二値TF・IDF")
          && method.querySelector(".search-scoring").textContent.includes("ln(1 + N / df)")
          && method.querySelector("#search-lean-title").checkVisibility()
          && method.textContent.includes("Lean 4") && method.textContent.includes("判定表をブラウザーが参照")
          && date.includes(lawCorpus.asOf) && items.length === lawCorpus.laws.length
          && lawCorpus.laws.every((law, index) => items[index].querySelector("a")?.href === law.url
            && items[index].textContent.includes(law.title) && items[index].textContent.includes(law.effective));
      })()`));
      assert.ok(await evaluate(`(() => {
        const scoring = document.querySelector(".search-scoring");
        if (scoring.open) return false;
        scoring.querySelector("summary").click();
        const visible = scoring.querySelector("p").checkVisibility();
        scoring.open = false;
        return visible && document.documentElement.scrollWidth <= innerWidth;
      })()`));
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
      const request = "次年度まで持ち越したい工事がある。豪雨で現場に入れない";
      const waitForQuery = q => until(() => evaluate(`document.readyState === "complete" &&
        new URL(location.href).searchParams.get("q") === ${JSON.stringify(q)} &&
        document.querySelector("#confidence")?.innerText`).catch(() => false));
      await send("Page.navigate", {url:page + "?q=" + encodeURIComponent(request)});
      await waitForQuery(request);
      assert(await evaluate(`document.querySelector("#clarification").checkVisibility() &&
        document.querySelector("#followup-title").innerText.includes("持ち越す") &&
        document.querySelector("#answer").hidden && document.querySelector("#finance-checks").hidden &&
        !document.querySelector(".source").checkVisibility() &&
        document.documentElement.scrollWidth <= innerWidth`));
      await evaluate('document.querySelector("#followup-options a").click();true');
      await waitForQuery("地方自治法第220条第3項");
      assert(await evaluate(`document.querySelector("#clarification").hidden &&
        document.querySelector(".source h4").innerText.includes("第220条第3項")`));
      await evaluate('document.querySelector("#original-question a").click();true');
      await waitForQuery(request);
      assert.equal(await evaluate('document.querySelector("#refined-query").value'), request);
      await evaluate(`document.querySelector("#refined-query").value="繰越明許費";
        document.querySelector("#refine").requestSubmit();true`);
      await waitForQuery("繰越明許費");
      assert(await evaluate('document.querySelector(".source h4").innerText.includes("第213条")'));
      console.log(width+"×"+height, "追加質問・回答・復帰・編集 OK");
      const bidQuery = "一社だけ辞退した。随契に変えられる？";
      await send("Page.navigate", {url:page + "?q=" + encodeURIComponent(bidQuery)});
      await waitForQuery(bidQuery);
      const originalPrompt = await evaluate('document.querySelector("#followup-title").innerText');
      assert.match(originalPrompt, /開札/);
      for (const reply of ["まだ分かりません", "一人もいませんでした"]) {
        await evaluate(`document.querySelector("#refined-query").value=${JSON.stringify(reply)};
          document.querySelector("#refine").requestSubmit();true`);
        await waitForQuery(reply);
        assert.notEqual(await evaluate('document.querySelector("#followup-title").innerText'), originalPrompt);
        if (reply.startsWith("まだ")) {
          assert(await evaluate(`document.querySelector("#answer").hidden &&
            document.querySelector("#followup-options a")?.checkVisibility() &&
            document.querySelector("#status").innerText.includes("絞れません")`));
          assert.equal(await evaluate('document.querySelector("#original-question a").innerText'), bidQuery);
        } else {
          assert(await evaluate(`document.querySelector("#clarification").hidden &&
            document.querySelector(".source h4").innerText.includes("第167条の2第1項第8号")`));
          await evaluate('document.querySelector("#original-question a").click();true');
          await waitForQuery(bidQuery);
        }
      }
      console.log(width+"×"+height, "再質問防止・短い補足 OK");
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
          localText:document.querySelector("#local-check").textContent,
          decisionText:document.querySelector("#decision-coverage").hidden ? "" : document.querySelector("#decision-coverage").textContent
        })`);
        assert.equal(state.width,width);
        assert.ok(state.scroll <= width);
        for (const ref of expectedRefs) assert.ok(state.source.some(([title])=>title.includes(ref)), ref);
        for (const text of expectedTexts) assert.ok(state.answer.join(" ").includes(text), text);
        for (const [,url] of state.source) sourceUrls.add(url);
        if (query.includes("備品") || query.includes("消耗品")) assert.ok(state.local);
        if (query.includes("何社")) {
          assert.match(state.limitations,/見積先の数/);
          assert.match(state.decisionText,/自治体資料で確認した見積徴取の要件.*見積徴取要領/u);
          assert.equal(await evaluate('document.querySelector("#decision-coverage a")?.hash'), "#quote-local");
        }
        if (query === "住民監査請求の期限と出納閉鎖日をそれぞれ教えてください。") {
          assert.match(state.decisionText,/住民監査請求の1年の期間制限と正当な理由の例外/u);
          assert.equal(await evaluate('document.querySelector("#decision-coverage a")?.hash'), "#audit-deadline");
          assert.ok(await evaluate('Boolean(document.getElementById("account-closing"))'));
        }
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
      function readChecklist(id) {
        return evaluate(`(() => {
          const guide = document.getElementById(${JSON.stringify(id)});
          return {visible:guide.checkVisibility(), kind:guide.classList.contains("finance-checklist"),
            inputs:guide.querySelectorAll("form,input,select,button").length,
            items:[...guide.querySelectorAll("[data-checklist-items] li")].map((li)=>li.textContent),
            links:[...guide.querySelectorAll("[data-checklist-sources] a")].map((a)=>({label:a.textContent,url:a.href})),
            coverage:document.querySelector("#decision-coverage a")?.getAttribute("href"),
            text:guide.textContent, scroll:document.documentElement.scrollWidth};
        })()`);
      }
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
      for (const [question, id, fields, accepted, changes, other] of [
        ["自治体の出納を閉めるのは翌年度のいつですか？", "account-closing", {fiscalYear:"2025", activityDate:"2026-05-31"},
          /2026-05-31.*出納閉鎖日以前/u, {activityDate:"2026-06-01"}, /出納閉鎖後/u],
        ["使わなくなった備品を売り払う前に不用決定は必要ですか？", "goods-sale",
          {intendedForSale:"unsatisfied", declaredSurplus:"satisfied"}, /条件を満たします/u,
          {declaredSurplus:"unsatisfied"}, /売払い前に不用の決定が必要/u],
        ["現金出納の例月検査は誰が何回行う？", "cash-inspection",
          {regularDaySet:"satisfied", inspectorsChecked:"satisfied"}, /条件を満たします/u,
          {inspectorsChecked:"unknown"}, /検査の記録を確認/u],
        ["法令に基づく納入通知や督促には、自治体の債権の時効を更新する効力がありますか？", "limitation-renewal",
          {noticeOrDemand:"satisfied", madeByMunicipalityUnderLaw:"satisfied"}, /時効更新の要件に該当/u,
          {madeByMunicipalityUnderLaw:"unknown"}, /発出主体、法令上の根拠/u],
        ["公有財産の事務を担当する職員が、扱っている財産を自分の物と交換できますか？", "staff-property-restriction",
          {handlesProperty:"satisfied", takesOrExchanges:"satisfied"}, /禁止に該当.*無効/u,
          {handlesProperty:"unknown"}, /財産の取扱者.*確認/u],
        ["監査委員が特に措置が必要と認めて勧告を出す場合、理由と公表が必要ですか？", "audit-recommendation-disclosure",
          {statesReasons:"satisfied", published:"satisfied"}, /理由と内容の公表を確認/u,
          {published:"unsatisfied"}, /公表の要件を満たしていない/u],
        ["特定目的で積み立てた基金を、別の目的のために処分できますか？", "fund-disposal-purpose",
          {inScope:"satisfied", requiredFact:"unsatisfied"}, /目的外の処分/u,
          {inScope:"unknown"}, /対象または要件を確認/u],
        ["指定金融機関や収納代理金融機関を変更したら告示が必要ですか？", "appointed-bank-announcement",
          {inScope:"satisfied", requiredFact:"satisfied"}, /告示要件を満たします/u,
          {inScope:"unsatisfied"}, /条項の対象には該当しません/u],
        ["議会の認定に付した決算の要領は住民に公表する必要がありますか？", "settlement-public-summary",
          {inScope:"satisfied", requiredFact:"satisfied"}, /公表要件を満たします/u,
          {requiredFact:"unknown"}, /対象または要件を確認/u],
        ["自治体は財政状況を年に何回住民へ公表しますか？", "financial-status-publication",
          {count:"2", periodConfirmed:"satisfied"}, /最低回数 2回.*最低回数を満たします/u,
          {count:"1"}, /最低回数に達していません/u],
        ["定期の財務監査は、自治体で毎会計年度に少なくとも何回必要ですか？", "regular-financial-audit",
          {count:"1", periodConfirmed:"satisfied"}, /最低回数 1回.*最低回数を満たします/u,
          {periodConfirmed:"unknown"}, /対象期間全体の記録/u],
        ["一般競争入札で一度提出した入札書は撤回できますか？", "withdraw-submitted-bid",
          {inScope:"satisfied", requiredFact:"satisfied"}, /撤回はできません/u,
          {inScope:"unknown"}, /対象または要件を確認/u],
        ["暫定予算は本予算が成立すると失効しますか。既に行った支出や債務負担はどうなりますか？", "interim-budget-expiration",
          {inScope:"satisfied", requiredFact:"satisfied"}, /効力を失います.*みなされます/u,
          {requiredFact:"unsatisfied"}, /失効条件に該当しません/u],
        ["一時借入金の最高額はどこで決まり、どの年度の歳入で返済しますか？", "temporary-loan-terms",
          {estimate:"1000", limit:"1000", currentYearRevenue:"satisfied"}, /最高額以内.*条件を満たします/u,
          {estimate:"1001"}, /最高額を超えます.*条件を満たしていません/u],
        ["自治体の債権の履行期限を過ぎたら、期限を指定して督促するのですか？", "debt-demand",
          {inScope:"satisfied", requiredFact:"satisfied"}, /期限を指定して督促する必要/u,
          {inScope:"unsatisfied"}, /条項の対象には該当しません/u],
        ["自治体の債権で履行期限を繰り上げる理由が生じたら、いつ債務者に通知しますか？", "debt-acceleration-notice",
          {trigger:"satisfied", exception:"unsatisfied"}, /遅滞なく債務者へ/u,
          {exception:"satisfied"}, /ただし書の例外に該当/u],
        ["督促後も履行されず債務名義がある自治体の債権は、強制執行しますか？", "receivable-enforcement-title",
          {ordinary:"satisfied", overdue:"satisfied", hasTitle:"satisfied", exception:"unsatisfied"}, /強制執行の手続をとること/u,
          {exception:"unknown"}, /例外の有無を確認/u],
        ["債務者の破産手続開始を知ったとき、自治体は債権者として何をしますか？", "receivable-bankruptcy-filing",
          {inScope:"satisfied", requiredFact:"satisfied"}, /直ちに配当要求等/u,
          {requiredFact:"unknown"}, /対象または要件を確認/u],
        ["監査委員は必要なとき、関係者に帳簿や記録を出すよう求められますか？", "audit-request-for-records",
          {inScope:"satisfied", requiredFact:"satisfied"}, /記録の提出を求められる条件/u,
          {requiredFact:"unsatisfied"}, /監査のために必要という条件に該当しません/u],
        ["会計管理者が指定金融機関を検査する際、何を確認しますか？", "bank-inspection",
          {inScope:"satisfied", requiredFact:"unsatisfied"}, /実施すべき検査が行われていません/u,
          {requiredFact:"unknown"}, /対象または要件を確認/u],
        ["契約の性質や目的が競争入札に適しない場合の随意契約の根拠は何ですか？", "discretionary-contract-unsuitable-competition",
          {inScope:"satisfied", requiredFact:"satisfied"}, /第2号の随意契約の条件に該当します/u,
          {requiredFact:"unknown"}, /対象または要件を確認/u],
        ["緊急の必要があって競争入札に付せないときの随意契約の根拠は何ですか？", "discretionary-contract-urgency",
          {inScope:"satisfied", requiredFact:"satisfied"}, /第5号の随意契約の条件に該当します/u,
          {requiredFact:"unknown"}, /対象または要件を確認/u],
        ["競争入札に付すると不利と認められる場合、随意契約にできる根拠は何ですか？", "discretionary-contract-disadvantage",
          {inScope:"satisfied", requiredFact:"satisfied"}, /第6号の随意契約の条件に該当します/u,
          {requiredFact:"unknown"}, /対象または要件を確認/u],
        ["時価に比べ著しく有利な価格で契約できる場合の随意契約の根拠はどこですか？", "discretionary-contract-favorable-price",
          {inScope:"satisfied", requiredFact:"satisfied"}, /第7号の随意契約の条件に該当します/u,
          {requiredFact:"unknown"}, /対象または要件を確認/u],
        ["入札者がいない場合の随意契約で、予定価格を分割して複数の相手と契約できますか？", "discretionary-contract-bid-procedure-split",
          {inScope:"satisfied", requiredFact:"satisfied"}, /第4項の分割契約の条件に該当します/u,
          {requiredFact:"unknown"}, /対象または要件を確認/u],
        ["障害者支援施設が製作した物品を買うとき、随意契約の相手方と手続の条件は何ですか？", "discretionary-contract-welfare-goods",
          {supplier:"satisfied", subject:"satisfied", procedure:"satisfied"}, /第3号の当該類型の条件を満たしています/u,
          {procedure:"unknown"}, /未確認の要件があります/u],
        ["シルバー人材センターから役務の提供を受ける随意契約の条件を教えてください。", "discretionary-contract-welfare-services",
          {supplier:"satisfied", subject:"satisfied", procedure:"satisfied"}, /第3号の当該類型の条件を満たしています/u,
          {procedure:"unknown"}, /未確認の要件があります/u],
        ["母子・父子福祉団体等から役務を受ける随意契約では、誰がその事業に従事する必要がありますか？", "discretionary-contract-family-or-training-services",
          {supplier:"satisfied", subject:"satisfied", procedure:"satisfied"}, /第3号の当該類型の条件を満たしています/u,
          {procedure:"unknown"}, /未確認の要件があります/u],
        ["長の認定を受けた事業者から新商品を借りるとき、随意契約の条件は何ですか？", "discretionary-contract-innovative-offerings",
          {supplier:"satisfied", subject:"satisfied", procedure:"satisfied"}, /第4号の当該類型の条件を満たしています/u,
          {procedure:"unknown"}, /未確認の要件があります/u],
        ["長は決算と書類を監査委員の審査に付し、意見は監査委員の合議で決めますか？", "settlement-auditor-review-and-opinion",
          {inScope:"satisfied", review:"satisfied", opinion:"unknown"}, /合議で決定した — 要確認/u,
          {opinion:"satisfied"}, /合議で決定した — 確認済み/u],
        ["指定金融機関がある自治体では、小切手の代わりに債権者の申出で現金払いできますか？", "designated-bank-payment-instruments",
          {inScope:"satisfied", requiredFact:"satisfied"}, /現金で支払わせる条件/u, {requiredFact:"unsatisfied"}, /債権者からの申出の条件に該当しません/u],
        ["自治体の小切手と公金振替書の記載事項や振出しの通知を教えてください。", "check-issue-details-and-notice",
          {inScope:"satisfied", details:"satisfied", payee:"unknown", issued:"satisfied", notified:"satisfied"}, /受取人氏名 — 要確認/u, {payee:"satisfied"}, /受取人氏名 — 確認済み/u],
        ["職員給与を自治体の小切手で支払えますか？", "staff-payroll-check-restriction",
          {inScope:"satisfied", requiredFact:"satisfied"}, /小切手を振り出せません/u, {requiredFact:"unsatisfied"}, /給与に係る禁止の条件に該当しません/u],
        ["振出日から10日以上で1年未満の自治体の小切手が提示されたら、指定金融機関は支払う義務がありますか？", "designated-bank-check-presentation",
          {inScope:"satisfied", requiredFact:"satisfied"}, /金融機関は支払わなければなりません/u, {requiredFact:"unsatisfied"}, /明記された提示期間には該当しません/u],
        ["行政財産の土地に鉄道や道路のための地上権を設定するとき、対象の法人と施設は何ですか？", "administrative-land-superficies",
          {land:"satisfied", purpose:"satisfied", structure:"satisfied", party:"satisfied"}, /第5号による地上権設定の条件に該当します/u, {party:"unsatisfied"}, /条件に該当しません/u],
        ["電線路のため行政財産の土地に地役権を設定する場合の施設と相手方の条件は何ですか？", "administrative-land-easement",
          {land:"satisfied", purpose:"satisfied", structure:"satisfied", party:"satisfied"}, /第6号による地役権設定の条件に該当します/u, {purpose:"unsatisfied"}, /条件に該当しません/u],
        ["行政財産の土地上の特定施設を譲渡する場合、譲受人に土地を貸し付ける条件は何ですか？", "administrative-land-transfer-of-facility",
          {inScope:"satisfied",requiredFact:"satisfied"}, /譲受予定者への土地貸付けの条件に該当します/u, {requiredFact:"unknown"}, /対象または要件を確認/u],
        ["行政財産の使用許可を、公用に供する必要が生じた場合に取り消せますか？", "administrative-property-permit-revocation",
          {inScope:"satisfied",publicNeed:"unsatisfied",violation:"satisfied"}, /取消し事由に該当します/u, {violation:"unknown"}, /未確認の事項があります/u],
        ["委員会が行政財産の用途を変更する場合、あらかじめ自治体の長に協議する根拠は何ですか？", "public-property-prior-consultation",
          {inScope:"satisfied", requiredFact:"unsatisfied"}, /当該行為の前に長への協議が必要/u, {requiredFact:"satisfied"}, /長への事前協議を確認できています/u],
        ["委員会が管理する行政財産の用途を廃止したとき、長への引継ぎはいつ必要ですか？", "administrative-property-discontinued-use-handover",
          {inScope:"satisfied", requiredFact:"satisfied"}, /第238条の2第3項の引継ぎを確認/u, {requiredFact:"unsatisfied"}, /直ちに長に引き継ぐ条件を満たしていません/u],
        ["普通財産の貸付けを公共用の必要で解除する場合、借受人は損失の補償を求められますか？", "property-lease-public-need-and-compensation",
          {lease:"satisfied", publicNeed:"satisfied", cancelled:"satisfied", loss:"unknown"}, /長が契約を解除できる条件.*損失を確認/u, {loss:"satisfied"}, /借受人は解除で生じた損失の補償を求められます/u],
        ["指名競争入札の入札保証金にも、規則で決める率や代替担保の規定が適用されますか？", "nominated-bid-guarantee",
          {inScope:"satisfied", requiredFact:"unknown"}, /適用される率・額/u,
          {requiredFact:"satisfied"}, /納付または代替担保の提供を確認できています/u],
        ["落札者が契約を締結しない場合、入札保証金は自治体に帰属しますか？", "winning-bid-guarantee-forfeiture",
          {inScope:"satisfied", requiredFact:"unknown"}, /締結しないことが確定したか/u,
          {requiredFact:"satisfied"}, /入札保証金または代替担保は自治体に帰属します/u],
        ["入札保証金と契約保証金の違い", "open-bid-guarantee",
          {inScope:"satisfied", requiredFact:"unknown"}, /適用される率・額/u,
          {requiredFact:"satisfied"}, /納付または代替担保の提供を確認できています/u],
        ["入札保証金と契約保証金の違い", "contract-guarantee",
          {inScope:"satisfied", requiredFact:"unsatisfied"}, /納付も代替担保の提供も確認できていません/u,
          {requiredFact:"satisfied"}, /納付または代替担保の提供を確認できています/u],
        ["隔地の債権者に送金する際、会計管理者は支払場所を指定し、相手に通知しますか？", "remote-creditor-notice",
          {inScope:"satisfied", place:"satisfied", funds:"satisfied", notice:"unknown"}, /通知した — 要確認/u,
          {notice:"satisfied"}, /通知した — 確認済み/u],
        ["隔地払の資金交付から一年が過ぎて請求された場合、誰が支払いますか？", "late-remote-payment",
          {inScope:"satisfied", requiredFact:"satisfied"}, /会計管理者は債権者に支払う必要/u,
          {requiredFact:"unsatisfied"}, /会計管理者への支払請求はありません/u],
        ["債権者から申出があったとき、自治体の支払を口座振替で行えますか？", "bank-transfer-expenditure",
          {inScope:"satisfied", requiredFact:"satisfied"}, /口座振替の条件を満たしています/u,
          {requiredFact:"unsatisfied"}, /通知の条件を満たしていません/u],
        ["長以外の機関がした使用料の徴収処分は、誰に審査請求し、議会への諮問は必要ですか？", "revenue-appeal-authority",
          {filingScope:"satisfied", filing:"satisfied", decisionScope:"satisfied", decision:"satisfied", opinionScope:"satisfied", opinion:"unknown", reportScope:"unsatisfied", litigationScope:"satisfied", litigation:"unknown"},
          /20日以内に意見を述べた — 要確認/u,
          {decisionScope:"unsatisfied", reportScope:"satisfied", report:"satisfied", litigation:"unsatisfied"}, /裁決を経た — 条件を満たしていません/u],
        ["行政財産の使用に関する処分の審査請求は、どこに提出し、議会への諮問と意見の期限はどうなりますか？", "administrative-property-use-appeal",
          {filingScope:"satisfied", filing:"satisfied", decisionScope:"satisfied", decision:"satisfied", opinionScope:"satisfied", opinion:"unknown", reportScope:"unsatisfied"},
          /20日以内に意見を述べた — 要確認/u,
          {decisionScope:"unsatisfied", reportScope:"satisfied", report:"unsatisfied"}, /却下した旨を議会に報告した — 条件を満たしていません/u],
        ["普通財産を指定用途に使わない場合、契約を解除できますか？", "ordinary-property-designated-use-termination",
          {inScope:"satisfied", requiredFact:"satisfied"}, /解除の条件に該当します/u,
          {requiredFact:"unknown"}, /対象または要件を確認/u],
        ["旧慣による公有財産の使用を変更するとき、議会の議決は必要ですか？", "customary-property-use-council-resolution",
          {inScope:"satisfied", requiredFact:"satisfied"}, /議会の議決の条件を満たしています/u,
          {requiredFact:"unknown"}, /対象または要件を確認/u],
        ["行政財産の土地を堅固な工作物の所有者に貸し付けるには、どのような構造や目的が条件ですか？", "administrative-land-permanent-structure-lease",
          {land:"satisfied", purpose:"satisfied", structure:"satisfied", party:"satisfied"}, /第1号による貸付けの条件に該当します/u,
          {purpose:"unsatisfied"}, /条件に該当しません/u],
        ["行政財産の土地上の建物を区分所有するために土地を貸す場合、相手方になれる法人はどれですか？", "administrative-land-shared-building-lease",
          {land:"satisfied", purpose:"satisfied", structure:"satisfied", party:"satisfied"}, /第2号による貸付けの条件に該当します/u,
          {purpose:"unsatisfied"}, /条件に該当しません/u],
        ["行政財産の土地と隣接地にまたがる建物を区分所有する場合、行政財産の土地を貸す条件は何ですか？", "administrative-land-adjacent-shared-building-lease",
          {land:"satisfied", purpose:"satisfied", structure:"satisfied", party:"satisfied"}, /第3号による貸付けの条件に該当します/u,
          {purpose:"unsatisfied"}, /条件に該当しません/u],
        ["行政財産の庁舎に余裕部分がある場合、外部の事業者に貸し付ける条件は何ですか？", "administrative-building-surplus-space-lease",
          {inScope:"satisfied", requiredFact:"satisfied"}, /余裕部分を貸し付ける第4号の条件に該当します/u,
          {requiredFact:"unsatisfied"}, /余裕部分または相手方に関する条件に該当しません/u],
        ["物品を扱う職員が、不用と決めた備品を譲り受ける場合の例外はありますか？", "goods-officer-transfer-exception",
          {trigger:"satisfied", fixedPrice:"unsatisfied", saleOrSurplus:"satisfied", designated:"satisfied"}, /譲受け制限の例外に該当します/u,
          {designated:"unsatisfied"}, /当該職員は物品を譲り受けられません/u],
        ["会計管理者が物品を出納するには長の通知が必要ですか？", "goods-issue-chief-notice",
          {inScope:"satisfied", requiredFact:"unsatisfied"}, /会計管理者は当該出納を行えません/u,
          {requiredFact:"satisfied"}, /長の通知を確認できています/u],
        ["資金前渡の対象経費と、財務規則で定める経費の条件を教えてください。", "cash-advance-expense-eligibility",
          {inScope:"satisfied", listed:"unsatisfied", disruption:"satisfied", regulated:"unknown"}, /自治体規則の定めを確認/u, {regulated:"satisfied"}, /自治体規則に基づく条件に該当します/u],
        ["歳入を過納した人に払い戻すとき、還付加算金を含めて資金前渡できますか？", "cash-advance-for-revenue-refund",
          {inScope:"satisfied", requiredFact:"satisfied"}, /第161条第2項の資金前渡の条件に該当します/u, {requiredFact:"unknown"}, /対象または要件を確認/u],
        ["繰替払ではどの経費にどの収入金を使えますか。地方税の報奨金や証紙の手数料も知りたいです。", "offset-payment-expenses-and-receipts",
          {inScope:"satisfied", listed:"satisfied", disruption:"unknown", regulated:"unknown"}, /自治体規則に基づく条件に該当します/u, {listed:"unsatisfied", disruption:"unsatisfied"}, /自治体規則に基づく条件に該当しません/u],
        ["小切手が翌年度の5月31日と振出日から1年の時点でそれぞれ未払いなら、どのように整理しますか？", "issued-check-carry-and-revenue",
          {unpaidAtClose:"satisfied", carried:"satisfied", unpaidAfterYear:"satisfied", recognized:"unknown"}, /繰越整理 — 確認済み.*歳入への組入れ — 要確認/u,
          {recognized:"satisfied"}, /歳入への組入れ — 確認済み/u],
        ["隔地払の資金が交付から1年経っても未払いのとき、送金を取り消して歳入に納付しますか？", "remote-payment-cancellation",
          {inScope:"satisfied", cancelled:"satisfied", revenue:"unsatisfied"}, /年度の歳入に納付した — 条件を満たしていません/u,
          {revenue:"satisfied"}, /年度の歳入に納付した — 確認済み/u],
        ["小切手の所持人から償還請求を受けた会計管理者は、何をしなければなりませんか？", "check-redemption-request",
          {request:"satisfied", investigated:"satisfied", eligible:"satisfied", redeemed:"unknown"}, /請求の調査 — 確認済み.*場合の償還 — 要確認/u,
          {redeemed:"satisfied"}, /場合の償還 — 確認済み/u],
        ["旅費以外に概算払の対象となる経費には何がありますか。自治体規則も確認しますか？", "estimated-payment-expense-eligibility",
          {listed:"unsatisfied", disruption:"satisfied", regulated:"unknown"}, /自治体規則の定めを確認/u,
          {regulated:"satisfied"}, /概算払の対象経費に該当します/u],
        ["前金払の対象になる経費と、自治体規則で定める対象経費の条件は何ですか？", "advance-payment-expense-eligibility",
          {listed:"satisfied", disruption:"unknown", regulated:"unknown"}, /前金払の対象経費に該当します/u,
          {listed:"unsatisfied", disruption:"unsatisfied"}, /前金払の対象経費に該当しません/u],
        ["支出負担行為とはどんな行為で、何に従う必要がありますか？", "expenditure-commitment-compliance",
          {inScope:"satisfied", requiredFact:"unknown"}, /対象または要件を確認/u,
          {requiredFact:"satisfied"}, /第232条の3の条件を満たしています/u],
        ["支出命令さえあれば会計管理者は直ちに支払える？", "expenditure-before-payment-review",
          {inScope:"satisfied", order:"satisfied", compliance:"satisfied", fixed:"unsatisfied"}, /債務の確定を確認した — 条件を満たしていません/u,
          {fixed:"satisfied"}, /債務の確定を確認した — 確認済み/u],
        ["支出命令は債務が確定した後に行うのが原則ですか。確定前の区分もありますか？", "expenditure-order-debt-timing",
          {fixed:"unsatisfied", utilities:"unsatisfied", telecom:"unsatisfied", kind:"satisfied", term:"satisfied", price:"satisfied", regulation:"unknown"}, /経費に当たるかを確認/u,
          {regulation:"satisfied"}, /支出命令の時期の条件を満たしています/u],
        ["役所の決算はいつ議会の認定を受けますか", "settlement-recognition-timing",
          {inScope:"satisfied", opinion:"satisfied", meetingDate:"2026-12-11", submittedDate:"2026-12-11", byMeeting:"unknown"}, /会議までに認定に付した — 要確認/u,
          {byMeeting:"satisfied"}, /会議までに認定に付した — 確認済み/u],
        ["会計管理者が長に決算を提出する期限と、添付する書類を教えてください。", "settlement-submission-to-chief",
          {inScope:"satisfied", timely:"unsatisfied", vouchers:"satisfied"}, /3か月以内に長に提出した — 条件を満たしていません/u,
          {timely:"satisfied"}, /3か月以内に長に提出した — 確認済み/u],
        ["自治体の長が決算を議会の認定に付す際、どの書類を添付しますか？", "settlement-submission-to-assembly",
          {inScope:"satisfied", opinion:"satisfied", results:"unknown"}, /成果を説明する書類を添えた — 要確認/u,
          {results:"satisfied"}, /成果を説明する書類を添えた — 確認済み/u],
        ["決算認定の議案が否決され、対応措置を講じた長は議会に報告して公表しますか？", "settlement-rejection-measures-disclosure",
          {inScope:"satisfied", reported:"satisfied", published:"unsatisfied"}, /速やかに公表した — 条件を満たしていません/u,
          {inScope:"unsatisfied"}, /速やかに公表した — 対象外/u],
        ["再度入札でも落札者がいない場合、随意契約へ移るときに当初の価格や条件を変更できますか？", "discretionary-contract-no-bid-terms",
          {noBidder:"unsatisfied", noWinnerOnRebid:"satisfied", originalPrice:"satisfied", otherTerms:"satisfied"}, /第8号の事由と第2項の条件を満たしています/u,
          {originalPrice:"unsatisfied"}, /第2項の条件を満たしていません/u],
        ["落札者が契約を締結しないとき、随意契約に移る際の金額や条件の制限は何ですか？", "discretionary-contract-award-declined-terms",
          {declined:"satisfied", direction:"maximum", limit:"100000", estimate:"100000", otherTerms:"satisfied"}, /金額の制限と条件変更の制限を満たしています/u,
          {estimate:"100001"}, /少なくとも一つを満たしていません/u],
        ["指定納付受託者は納付事務の帳簿を備え付けて保存する必要がありますか？", "designated-payment-recordkeeping",
          {inScope:"satisfied", maintained:"satisfied", recorded:"satisfied", retained:"unknown"}, /帳簿を保存している — 要確認/u,
          {retained:"satisfied"}, /帳簿を保存している — 確認済み/u],
        ["指定納付受託者に対して、自治体の長が報告を求めたり職員に立入検査をさせたりできる条件は何ですか？", "designated-payment-oversight-powers",
          {inScope:"satisfied", requiredFact:"satisfied"}, /目的・範囲の条件を満たしています/u,
          {requiredFact:"unsatisfied"}, /必要な範囲の条件を満たしていません/u],
        ["指定納付受託者への立入検査では、職員は身分証明書をいつ提示しますか？", "designated-payment-inspector-identification",
          {inScope:"satisfied", carried:"satisfied", requested:"unsatisfied", presented:"unsatisfied"}, /携帯 — 確認済み.*提示 — 対象外/u,
          {requested:"satisfied"}, /提示 — 条件を満たしていません/u],
        ["指定納付受託者の指定を取り消せるのはどんな場合で、取消し後に告示が必要ですか？", "designated-payment-designation-cancellation",
          {inScope:"satisfied", eligibility:"unknown", report:"satisfied", records:"unsatisfied", inspection:"unsatisfied", cancelled:"satisfied", published:"unsatisfied"},
          /取消しの事由に該当します.*取消し後の告示 — 条件を満たしていません/u,
          {report:"unsatisfied", published:"satisfied"}, /取消し事由に未確認.*取消し後の告示 — 確認済み/u],
        ["指定納付受託者を新たに指定したとき、自治体は何を告示しますか？", "designated-payment-provider-publication",
          {inScope:"satisfied", name:"satisfied", address:"satisfied", revenues:"satisfied", ordinance:"unknown"}, /施行規則で定める事項を告示した — 要確認/u,
          {ordinance:"satisfied"}, /施行規則で定める事項を告示した — 確認済み/u],
        ["指定納付受託者が住所を変更する際、事前に届け出て、自治体が告示する必要がありますか？", "designated-payment-provider-change",
          {changePlanned:"satisfied", filed:"satisfied", filingReceived:"satisfied", published:"unsatisfied"}, /事前届出 — 確認済み.*告示 — 条件を満たしていません/u,
          {published:"satisfied"}, /告示 — 確認済み/u],
        ["指定納付受託者が自治体の指定する期限までに納付した場合、委託日を納付日とみなしますか？", "designated-payment-remittance-and-deemed-date",
          {inScope:"satisfied", entrustedDate:"2026-12-04", dueDate:"2026-12-06", settledDate:"2026-12-06"}, /みなし納付日は 2026-12-04/u,
          {settledDate:"2026-12-07"}, /みなし納付の条件に該当しません/u],
        ["指定納付受託者が委託を受けたとき、自治体の長への報告はいつ何を伝えますか？", "designated-payment-receipt-report",
          {inScope:"satisfied", requiredFact:"satisfied"}, /報告内容と時期の条件を確認できています/u,
          {requiredFact:"unsatisfied"}, /報告内容または時期の条件を満たしていません/u],
        ["指定金融機関のない町が証券の取立てと納付を受託する場合、取立費用は誰が負担しますか？", "revenue-security-collection-entrustment",
          {inScope:"satisfied", requiredFact:"satisfied", feeApplies:"satisfied", feeProvided:"unsatisfied"}, /取立費用に相当する金額をあわせて提供させる必要/u,
          {feeApplies:"unsatisfied"}, /費用相当額の提供は不要/u],
        ["町が引き受けた証券の取立てを金融機関に再委託する条件は何ですか？", "revenue-security-collection-reentrustment",
          {inScope:"satisfied", requiredFact:"satisfied"}, /取立てを再委託できます/u,
          {requiredFact:"unknown"}, /対象または要件を確認/u],
        ["指定納付受託者には財産的基礎のほかにどんな資格要件がありますか？", "designated-payment-provider-qualifications",
          {capital:"satisfied", experience:"satisfied", credit:"unknown"}, /未確認の事項を確認/u,
          {credit:"satisfied"}, /第158条の全要件を満たしています/u],
        ["自治体の歳入を調定するとき、何を確認すればよいですか？", "revenue-assessment-review",
          {inScope:"satisfied", fiscalYear:"satisfied", revenueAccount:"satisfied", amount:"unknown", payer:"satisfied", legalCompliance:"satisfied"},
          /納入すべき金額を調査した — 要確認/u, {amount:"satisfied"}, /納入すべき金額を調査した — 確認済み/u],
        ["自治体の歳入の納付に出された小切手の支払が確実でない場合、受領を拒めますか？", "revenue-security-refusal",
          {inScope:"satisfied", requiredFact:"satisfied"}, /証券の受領を拒絶できます/u,
          {requiredFact:"unknown"}, /対象または要件を確認/u],
        ["自治体の歳入の納付に使われた小切手が不渡りになった場合、何を書面で通知しますか？", "revenue-security-nonpayment-notice",
          {inScope:"satisfied", writtenNotice:"satisfied", nonpayment:"satisfied", return:"unsatisfied"},
          /証券を還付する旨を記載した — 条件を満たしていません/u,
          {return:"satisfied"}, /証券を還付する旨を記載した — 確認済み/u],
        ["地方交付税や地方債を歳入として収入するとき、納入通知は必要ですか？", "revenue-payment-notice-obligation",
          {trigger:"satisfied", exception:"satisfied"}, /納入通知が不要な歳入に該当します/u,
          {exception:"unsatisfied"}, /納入義務者に対して納入通知が必要です/u],
        ["納入通知書にはどんな項目を記載し、口頭や掲示で通知できるのはどんなときですか？", "revenue-payment-notice-method",
          {trigger:"satisfied", exception:"unsatisfied", fiscalYear:"satisfied", revenueAccount:"satisfied", amount:"satisfied", dueDate:"unsatisfied", paymentPlace:"unknown", grounds:"satisfied"},
          /納期限 — 未記載.*納入場所 — 要確認.*納入の請求の事由 — 記載を確認済み/u,
          {exception:"satisfied"}, /口頭、掲示その他の方法で通知できます/u],
        ["予算執行計画を定め、歳出予算を定期か臨時に配当する根拠は何ですか？", "budget-execution-planning-and-allocation",
          {inScope:"satisfied", plan:"satisfied", allocation:"unknown"}, /歳出予算を配当することを規定している — 要確認/u,
          {allocation:"satisfied"}, /歳出予算を配当することを規定している — 確認済み/u],
        ["同じ事業に共同施設税を課すとき、分担金も徴収できますか？", "contribution-duplicate-tax-prohibition",
          {inScope:"satisfied", requiredFact:"satisfied"}, /同一の事件に関し分担金を徴収できません/u,
          {requiredFact:"unsatisfied"}, /課税による徴収禁止の条件に該当しません/u],
        ["歳出予算の款や項をまたいで流用できますか？", "budget-appropriation-transfer",
          {kind:"between-minor", necessary:"satisfied", authorized:"satisfied"}, /項間流用の条件に該当します/u,
          {kind:"between-major"}, /異なる款の間で流用できません/u],
        ["新たに予算を伴う規則を改正するとき、必要な予算措置はいつまでに確保しますか？", "new-cost-rule-enactment",
          {inScope:"satisfied", requiredFact:"unsatisfied"}, /制定・改正できません/u,
          {requiredFact:"satisfied"}, /予算措置の条件を満たしています/u],
        ["長は委員会に予算の執行状況を実地調査し、必要な措置を求められますか？", "budget-execution-internal-oversight",
          {inScope:"satisfied", report:"satisfied", inspection:"satisfied", measure:"unknown"}, /必要な措置を求める — 要確認/u,
          {measure:"unsatisfied"}, /必要な措置を求める — 条件を満たしていません/u],
        ["予算の執行を確認するため、長は補助金の最終受領者に報告を求められますか？", "budget-execution-external-oversight",
          {inScope:"satisfied", requiredFact:"satisfied"}, /調査・報告徴収の条件に該当します/u,
          {inScope:"unsatisfied"}, /第221条第2項の対象者に該当しません/u],
        ["自治体が受益権を持つ不動産信託の受託者は長の調査対象ですか？", "real-estate-trust-oversight",
          {inScope:"satisfied", requiredFact:"satisfied"}, /調査等の対象に該当します/u,
          {inScope:"unsatisfied"}, /条項の対象には該当しません/u],
        ["自治体が受益権を持つ不動産信託は、計算期ごとにどの書類を議会に提出しますか？", "real-estate-trust-operating-documents",
          {inScope:"satisfied", plan:"satisfied", performance:"unknown", submitted:"unsatisfied"}, /事業実績に関する書類を作成した — 要確認.*次の議会に書類を提出した — 条件を満たしていません/u,
          {performance:"satisfied", submitted:"satisfied"}, /次の議会に書類を提出した — 確認済み/u],
        ["自治体の対象法人の経営状況について、何の書類を議会に提出しますか？", "corporation-operating-documents",
          {inScope:"satisfied", plan:"satisfied", accounts:"unknown", submitted:"satisfied"}, /決算に関する書類を作成した — 要確認/u,
          {inScope:"unsatisfied"}, /次の議会に書類を提出した — 対象外/u],
        ["自治体が出資した法人に長が調査を行う場合、どのような出資割合が条件ですか？", "corporation-oversight-by-investment",
          {founded:"unsatisfied", eligibleType:"satisfied", capital:"1000", amount:"250", ordinance:"satisfied"}, /対象法人に該当します/u,
          {ordinance:"unknown"}, /条例による指定を確認/u],
        ["自治体が法人の債務を負担している場合、長の調査の対象になる基準は何ですか？", "corporation-oversight-by-debt-assumption",
          {eligibleType:"satisfied", capital:"1000", amount:"500", ordinance:"unknown"}, /対象法人に該当します/u,
          {amount:"249"}, /対象法人の条件に該当しません/u],
        ["監査委員は指定金融機関の検査結果を会計管理者に報告させることができますか？", "bank-inspection-report-request",
          {inScope:"satisfied", requiredFact:"satisfied"}, /第168条の4第3項に基づき報告を求められます/u,
          {requiredFact:"unsatisfied"}, /第168条の4第1項の検査結果に該当しません/u],
        ["指定金融機関等の検査で不備が見つかった後、会計管理者が措置を求める根拠はありますか？", "bank-correction",
          {inScope:"satisfied", requiredFact:"satisfied"}, /措置を求められる条件/u,
          {inScope:"unsatisfied"}, /条項の対象には該当しません/u],
        ["監査結果の報告を受けて既に改善措置を講じた場合、誰に通知し誰が公表しますか？", "audit-report-measures-notice",
          {inScope:"satisfied", notified:"satisfied", published:"unknown"}, /通知した — 確認済み.*公表した — 要確認/u,
          {inScope:"unsatisfied"}, /通知した — 対象外.*公表した — 対象外/u],
        ["監査委員から勧告を受けたら、自治体は措置を取って監査委員へ通知する義務がありますか？", "audit-recommendation-response",
          {inScope:"satisfied", measures:"unsatisfied", notified:"unknown", published:"unknown"}, /措置を講じた — 条件を満たしていません.*通知した — 要確認/u,
          {measures:"satisfied", notified:"satisfied", published:"satisfied"}, /措置を講じた — 確認済み.*公表した — 確認済み/u],
        ["自治体の歳入を証券で納付するとき、納付額を超える証券は使えますか？", "revenue-payment-securities-value",
          {estimate:"1000", limit:"1000"}, /納付金額を超えていません/u,
          {estimate:"1001"}, /納付金額を超えています/u],
        ["歳入の徴収や収納を委託した手数料は、集めた収入金から繰替払できますか？", "revenue-collection-fee-offset",
          {inScope:"satisfied", requiredFact:"satisfied"}, /費目と収入金の組合せ/u,
          {requiredFact:"unknown"}, /対象または要件を確認/u],
        ["納入義務者が指定金融機関に口座を持つ場合、歳入を口座振替で納付できますか？", "bank-transfer-revenue",
          {inScope:"satisfied", requiredFact:"satisfied"}, /口座振替納付の条件に該当/u,
          {inScope:"unsatisfied"}, /条項の対象には該当しません/u],
        ["予算を伴う議案で必要な予算上の措置が見込めない段階の提出制限を知りたい。", "new-cost-ordinance-introduction",
          {inScope:"satisfied", requiredFact:"unsatisfied"}, /見込みが得られるまで議会に提出できません/u,
          {requiredFact:"unknown"}, /対象または要件を確認/u],
        ["予算が成立したときや予備費を充当したとき、会計管理者への通知はいつ必要ですか？", "approved-budget-accounting-notice",
          {inScope:"satisfied", requiredFact:"satisfied"}, /会計管理者への通知要件を満たしています/u,
          {inScope:"unsatisfied"}, /条項の対象には該当しません/u],
        ["確定前の旅費は概算払の対象になりますか？", "travel-estimated-payment",
          {inScope:"satisfied", requiredFact:"satisfied"}, /旅費として概算払の対象経費に該当/u,
          {requiredFact:"unsatisfied"}, /旅費には該当しません/u],
        ["特に必要があるとき、他の自治体の職員にも資金前渡できますか？", "other-municipality-advance",
          {inScope:"satisfied", requiredFact:"satisfied"}, /前渡できる条件に該当/u,
          {requiredFact:"unknown"}, /対象または要件を確認/u],
        ["自治体から団体へ補助金を出せるのはどんな場合？", "public-subsidy",
          {inScope:"satisfied", requiredFact:"satisfied"}, /公益上の必要性の条件に該当します/u,
          {requiredFact:"unknown"}, /対象または要件を確認/u],
        ["普通財産を売却するとき、代金は引き渡す前に納付させるのが原則ですか？", "ordinary-property-before-delivery",
          {trigger:"satisfied", exception:"unsatisfied"}, /引渡し前に納付させる必要/u,
          {exception:"satisfied"}, /延納の特約があります/u],
        ["出納閉鎖後に収入を受けたり支出したりしたら、どの年度の歳入と歳出にする？", "after-close",
          {fiscalYear:"2025", activityDate:"2026-06-01", direction:"receipt"}, /現年度（2026年度）の歳入/u,
          {activityDate:"2026-05-31"}, /出納閉鎖日当日以前/u],
        ["出納は何月何日に閉鎖して、出納閉鎖後に払った分はどの年度の歳出になる？", "after-close",
          {fiscalYear:"2025", activityDate:"2027-03-31", direction:"payment"}, /現年度（2026年度）の歳出/u,
          {activityDate:"2027-04-01"}, /現年度（2027年度）の歳出/u],
        ["歳出を過払いした場合や資金前渡の精算残金は、どの経費に戻入しますか？", "expense-refund",
          {trigger:"satisfied", exception:"unsatisfied"}, /元の支出経費に戻入/u,
          {exception:"satisfied"}, /現年度の歳入として処理/u],
        ["歳入の過納金を払い戻すとき、どの歳入から戻出しますか？", "revenue-refund",
          {trigger:"satisfied", exception:"unsatisfied"}, /元の歳入から戻出/u,
          {exception:"satisfied"}, /現年度の歳出として処理/u],
        ["予備費を議会で否決された費途に使えますか？", "reserve-rejected",
          {inScope:"satisfied", requiredFact:"satisfied"}, /その費途に予備費を充てることはできません/u,
          {requiredFact:"unknown"}, /対象または要件を確認/u],
        ["公有財産の取得や管理について、自治体の長は委員会に報告や改善措置を求められますか？", "property-chief-oversight",
          {inScope:"satisfied", requiredFact:"satisfied"}, /調整権を行使できる条件/u,
          {requiredFact:"unsatisfied"}, /必要と認めるという条件に該当しません/u],
        ["自治体が特定目的の基金を作る場合、条例が必要？", "fund",
          {inScope:"satisfied", requiredFact:"satisfied"}, /設置目的と条例の条件に該当/u,
          {requiredFact:"unsatisfied"}, /基金を条例で定めるという条件に該当しません/u],
        ["破産手続開始後まだ復権していない者は一般競争入札に参加できますか？", "unrestored-bankrupt-bidder",
          {trigger:"satisfied", exception:"unsatisfied"}, /一般競争入札に参加させることができません/u,
          {exception:"satisfied"}, /特別の理由に該当します/u],
        ["落札となる価格で同額の入札が複数あるとき、誰を落札者としますか？", "tie-breaking-bid",
          {inScope:"satisfied", requiredFact:"unsatisfied"}, /入札者にくじを引かせて落札者/u,
          {requiredFact:"satisfied"}, /その入札事務に関係のない職員がくじ/u],
        ["一般競争入札を公告する場合、参加資格や無効となる条件を示す必要がありますか？", "public-bid-notice",
          {inScope:"satisfied", requiredDetails:"satisfied", invalidBids:"unsatisfied"}, /公告した — 確認済み.*明記した — 条件を満たしていません/u,
          {invalidBids:"unknown"}, /明記した — 要確認/u],
        ["指名競争入札で選んだ事業者には、入札の日時や場所を通知しますか？", "nominated-bid-notice",
          {inScope:"satisfied", requiredDetails:"satisfied", invalidBids:"satisfied"}, /通知した — 確認済み.*明記した — 確認済み/u,
          {inScope:"unsatisfied"}, /通知した — 対象外/u],
        ["総合評価一般競争入札の落札者決定基準は、事前に定めて公告しますか？", "bid-award-criteria",
          {inScope:"satisfied", criteriaSet:"satisfied", criteriaPublished:"unsatisfied"}, /定めた — 確認済み.*公告した — 条件を満たしていません/u,
          {criteriaPublished:"satisfied"}, /公告した — 確認済み/u],
        ["一般競争入札の開札で入札者が立ち会わない場合、誰が立ち会いますか？", "physical-bid-opening",
          {inScope:"satisfied", requiredFact:"satisfied"}, /入札事務に関係のない職員を立ち会わせる必要/u,
          {requiredFact:"unsatisfied"}, /入札者を立ち会わせて開札/u],
        ["電子入札の開札では、入札者と職員の立会いを省略できますか？", "electronic-bid-opening",
          {inScope:"satisfied", requiredFact:"satisfied"}, /立ち会わせないことができます/u,
          {requiredFact:"unknown"}, /対象または要件を確認/u],
        ["予定価格の範囲内の入札がないとき、開札後すぐに再度入札できますか？", "second-bid-price-limit",
          {inScope:"satisfied", requiredFact:"satisfied"}, /直ちに再度の入札/u,
          {requiredFact:"unsatisfied"}, /再度入札の条件に該当しません/u],
        ["請負の一般競争入札で最低制限価格を設ける条件は何ですか？", "minimum-price",
          {inScope:"satisfied", requiredFact:"satisfied"}, /あらかじめ設けられる条件/u,
          {requiredFact:"unknown"}, /対象または要件を確認/u],
        ["事業の収支を分けるため、自治体は何を根拠に特別会計を設置できますか？", "special-account-creation",
          {inScope:"satisfied", requiredFact:"satisfied"}, /区分経理と条例の条件に該当/u,
          {requiredFact:"unknown"}, /対象または要件を確認/u],
        ["総計予算主義では、自治体の収入と支出を全額予算に計上しますか？", "gross-budget",
          {inScope:"satisfied", requiredFact:"satisfied"}, /予算への編入を確認/u,
          {requiredFact:"unsatisfied"}, /全額の予算への編入を満たしていません/u],
        ["行政監査では、労働委員会や収用委員会の事務はどこまで対象ですか？", "administrative-audit-scope",
          {trigger:"satisfied", exception:"unknown"}, /除外の有無を確認/u,
          {exception:"satisfied"}, /政令の除外が適用されます/u],
        ["財務監査で、最少の経費で最大の効果を挙げたか確認する根拠は何ですか？", "audit-administration-principles",
          {inScope:"satisfied", benefits:"satisfied", organisation:"unknown"}, /規模の適正化の趣旨に照らして確認した — 要確認/u,
          {organisation:"satisfied"}, /規模の適正化の趣旨に照らして確認した — 確認済み/u],
        ["行政監査で事務が法令どおりかを適時に監査する根拠はどこですか？", "administrative-audit-timeliness",
          {inScope:"satisfied", timelyAudit:"unknown"}, /適時に監査した — 要確認/u,
          {timelyAudit:"satisfied"}, /適時に監査した — 確認済み/u],
        ["監査結果に基づいて監査委員が議会や長に勧告を出せる条件は何ですか？", "audit-recommendation-eligibility",
          {inScope:"satisfied", requiredFact:"satisfied"}, /必要な措置を勧告できる条件に該当/u,
          {requiredFact:"unknown"}, /相手・必要性を確認/u],
        ["監査委員が監査結果をもとに勧告を決定するには合議が必要ですか？", "audit-recommendation-decision",
          {inScope:"satisfied", decision:"unknown"}, /勧告を決定した — 要確認/u,
          {decision:"satisfied"}, /勧告を決定した — 確認済み/u],
        ["毎年度の定期監査以外に、必要に応じて財務監査を行えますか？", "discretionary-financial-audit",
          {inScope:"satisfied", requiredFact:"satisfied"}, /いつでも監査を行うことができます/u,
          {requiredFact:"unknown"}, /対象または要件を確認/u],
        ["監査委員はどういう場合に監査結果報告に意見を添えて提出できますか？", "audit-opinion-submission",
          {inScope:"satisfied", requiredFact:"satisfied"}, /意見を提出できる条件に該当/u,
          {requiredFact:"unknown"}, /必要性、提出の目的を確認/u],
        ["監査結果の報告に添えた監査委員の意見は公表しますか？", "audit-opinion-publication",
          {inScope:"satisfied", decision:"satisfied", publication:"unknown"}, /意見の内容を公表した — 要確認/u,
          {publication:"satisfied"}, /意見の内容を公表した — 確認済み/u],
        ["監査結果報告を決めるときに合議が成立しない場合、各委員の意見は提出・公表しますか？", "audit-result-no-consensus",
          {inScope:"satisfied", filing:"unknown", publication:"satisfied"}, /提出した — 要確認/u,
          {filing:"satisfied"}, /提出した — 確認済み/u],
        ["財務監査の結果報告書は、誰に提出して公表する必要がありますか？", "audit-result-report",
          {inScope:"satisfied", decision:"satisfied", filing:"unknown", publication:"satisfied"}, /報告を提出した — 要確認/u,
          {filing:"unsatisfied"}, /報告を提出した — 条件を満たしていません/u],
        ["市長が市の事務の執行について監査を要求した場合、監査委員は監査を行う義務がありますか？", "audit-request-by-executive",
          {inScope:"satisfied", requiredFact:"satisfied"}, /要求事項の監査の実施を確認/u,
          {requiredFact:"unknown"}, /対象または要件を確認/u],
        ["公の施設を設置し管理するには、どのような場合に条例が必要ですか？", "public-facility-ordinance",
          {trigger:"satisfied", exception:"unsatisfied"}, /条例で定める必要があります/u,
          {exception:"satisfied"}, /特別の定めが適用されます/u],
        ["指定管理者が公の施設の利用を認めなかったとき、審査請求は誰に提出しますか？", "public-facility-use-appeal",
          {filingScope:"satisfied", filing:"satisfied", decisionScope:"satisfied", decision:"satisfied", opinionScope:"satisfied", opinion:"unknown", reportScope:"unsatisfied"},
          /長に審査請求をした — 確認済み.*20日以内に意見を述べた — 要確認/u,
          {opinion:"satisfied"}, /20日以内に意見を述べた — 確認済み/u],
        ["指定管理者が住民の公の施設の利用を断る場合、正当な理由が必要ですか？", "public-facility-access",
          {trigger:"satisfied", exception:"unsatisfied", inScope:"satisfied", requiredFact:"unknown"},
          /利用を拒否できません.*個別に適用した記録を確認/u,
          {exception:"satisfied", requiredFact:"satisfied"}, /正当な理由がある場合.*禁止される不当な差別的取扱い/u],
        ["自治体が区域外に公の施設を設置するとき、関係する自治体の協議や議会の議決は必要ですか？", "cross-boundary-public-facility",
          {inScope:"satisfied", resolution:"unknown", agreement:"satisfied"}, /議会の議決を経た — 要確認/u,
          {resolution:"satisfied"}, /議会の議決を経た — 確認済み/u],
        ["条例で定める特に重要な公の施設を廃止するとき、出席議員の何人の同意が必要ですか？", "important-facility-consent",
          {inScope:"satisfied", present:"20", consenting:"13"}, /3分の2以上の同意に達していません/u,
          {consenting:"14"}, /3分の2以上の同意があります/u],
        ["指定管理者の経理について、自治体は報告を求めたり実地調査をしたりできますか？", "facility-manager-supervision",
          {inScope:"satisfied", requiredFact:"unknown"}, /調査等の目的と内容を確認/u,
          {requiredFact:"satisfied"}, /監督の条件を満たしています/u],
        ["指定管理者が自治体の指示に従わないとき、指定を取り消すか業務を停止できますか？", "facility-manager-revocation",
          {inScope:"satisfied", requiredFact:"unsatisfied"}, /取消し・停止の事由に該当しません/u,
          {requiredFact:"satisfied"}, /取消し・停止の事由に該当します/u],
        ["指定管理者を指定する前に議会の議決を経る必要がありますか。指定期間は定めますか？", "facility-manager-designation",
          {inScope:"satisfied", ordinance:"satisfied", period:"satisfied", resolution:"unknown"}, /議会の議決を経た — 要確認/u,
          {resolution:"satisfied"}, /議会の議決を経た — 確認済み/u],
        ["指定管理者の事業報告書は、毎年度終了後にどこへ提出しますか？", "facility-manager-report",
          {inScope:"satisfied", prepared:"satisfied", submitted:"unsatisfied"}, /自治体に提出した — 条件を満たしていません/u,
          {submitted:"satisfied"}, /自治体に提出した — 確認済み/u],
        ["指定管理者が利用料金を自らの収入として受け取る場合、料金の設定に自治体の承認は必要ですか？", "facility-manager-fees",
          {inScope:"satisfied", scheme:"satisfied", approved:"unknown"}, /自治体の承認を受けた — 要確認/u,
          {approved:"satisfied"}, /自治体の承認を受けた — 確認済み/u],
        ["包括外部監査で財政的援助を受けた団体を監査するには、条例が必要ですか？", "external-audit-supported-entities",
          {inScope:"satisfied", requiredFact:"unknown"}, /条例と監査人の判断を確認/u,
          {requiredFact:"satisfied"}, /監査対象とする条件を満たしています/u],
        ["包括外部監査人が関係人に帳簿の提出を求めるとき、監査委員との協議は必要ですか？", "external-audit-inquiry",
          {inScope:"satisfied", consulted:"satisfied", certificate:"unsatisfied"}, /書面を監査委員が包括外部監査人に交付した — 条件を満たしていません/u,
          {certificate:"satisfied"}, /書面を監査委員が包括外部監査人に交付した — 確認済み/u],
        ["包括外部監査を何回行い、結果の報告はいつまでに誰に提出しますか？", "comprehensive-external-audit-report",
          {inScope:"satisfied", conducted:"satisfied", decided:"satisfied", submitted:"unknown"},
          /報告を提出した — 要確認/u, {submitted:"satisfied"}, /報告を提出した — 確認済み/u],
        ["包括外部監査の結果は誰が公表し、監査を受けて措置を講じた場合は誰に通知しますか？", "comprehensive-external-audit-publication",
          {reportScope:"satisfied", report:"satisfied", notificationScope:"unsatisfied", publicationScope:"unsatisfied"},
          /結果報告を公表した — 確認済み.*監査委員に通知した — 対象外/u,
          {notificationScope:"satisfied", notification:"satisfied", publicationScope:"satisfied", publication:"unsatisfied"},
          /監査委員に通知した — 確認済み.*通知に係る事項を公表した — 条件を満たしていません/u],
        ["包括外部監査の契約書には、期間の始期や監査費用の支払方法を記載しますか。終期はいつですか？", "comprehensive-external-audit-document",
          {inScope:"satisfied", start:"satisfied", fee:"satisfied", payment:"unknown", end:"satisfied"},
          /支払方法を定めた — 要確認/u, {payment:"satisfied"}, /支払方法を定めた — 確認済み/u],
        ["包括外部監査契約を締結した場合、いつ何を告示しなければなりませんか？", "comprehensive-external-audit-notice",
          {inScope:"satisfied", timing:"satisfied", period:"satisfied", fee:"satisfied", name:"satisfied", address:"unsatisfied"},
          /住所を告示した — 対象外/u, {date:"2025-04-01"}, /住所を告示した — 条件を満たしていません/u],
        ["包括外部監査契約を締結する前に監査委員の意見と議会の議決は必要ですか。同じ人と連続で締結できますか？", "comprehensive-external-audit-contract",
          {inScope:"satisfied", opinion:"satisfied", resolution:"unknown", party:"satisfied", renewal:"unsatisfied"},
          /議会の議決を経た — 要確認.*連続4回目以降に当たらない — 条件を満たしていません/u,
          {resolution:"satisfied", renewal:"satisfied"}, /議会の議決を経た — 確認済み.*連続4回目以降に当たらない — 確認済み/u],
        ["随意契約で事務用の机を買う場合、見積書は何社必要ですか？", "quote-local",
          {confirmed:"unknown", exemption:"unknown", minimum:"", recorded:""}, /自治体の規則・要領と、見積徴取の省略条件を確認/u,
          {confirmed:"satisfied", exemption:"unsatisfied", minimum:"2", recorded:"2"}, /確認した最低数を満たしています/u],
        ["備品を随意契約で買います。見積書は何社から取ればよいのでしょうか。", "quote-local",
          {confirmed:"satisfied", exemption:"unsatisfied", minimum:"3", recorded:"2"}, /確認した最低数に達していません/u,
          {exemption:"satisfied"}, /確認した自治体の省略条件に該当します/u],
        ["特定歳入等の収納で、地方税の延滞金や督促手数料も対象に含まれますか？", "specific-revenue-local-tax",
          {inScope:"unsatisfied", requiredFact:"unknown"}, /特定収納事務の対象外です/u,
          {date:"2025-04-01"}, /特定歳入等の収納に関する規定がありません/u],
        ["住民監査請求の期限と出納閉鎖日をそれぞれ教えてください。", "audit-deadline",
          {trigger:"satisfied", exception:"unsatisfied"}, /第242条第2項の期間制限にかかります/u,
          {exception:"satisfied"}, /期間制限のただし書に該当します/u],
        ["自治体の金銭債権は、特別な法律の定めがなければ何年で消滅時効になりますか？", "public-debt-limitation-period",
          {inScope:"satisfied", requiredFact:"unknown"}, /完成猶予・更新の記録を確認/u,
          {requiredFact:"satisfied"}, /時効消滅の条件を満たしています/u],
        ["地方自治法の財産には、公有財産以外に何が含まれますか？", "municipal-property",
          {kind:"public", publicPurpose:"satisfied"}, /公有財産のうち行政財産/u,
          {publicPurpose:"unsatisfied"}, /公有財産のうち普通財産/u],
        ["行政財産を貸し付けるときの原則と例外は？", "public-property",
          {trigger:"satisfied", exception:"unsatisfied"}, /当該行為はできません.*無効/u,
          {exception:"satisfied"}, /第238条の4第1項の制限の例外に該当/u],
        ["自治体の公金の徴収や支出は、原則として私人に任せられますか？", "funds-private-restriction",
          {trigger:"satisfied", exception:"unsatisfied", localTaxAgency:"satisfied"}, /例外の根拠を確認できています/u,
          {date:"2025-04-01"}, /私人に行わせることはできません.*地方税共同機構に関する例外の規定がありません/u],
        ["都道府県の監査委員に事務局を置くことは法令で決まっていますか？", "prefectural-audit-secretariat",
          {inScope:"satisfied", established:"unknown", staffed:"satisfied"}, /事務局を置いている — 要確認/u,
          {established:"satisfied"}, /事務局を置いている — 確認済み/u],
        ["総合評価の落札者決定基準を定める際の意見聴取と、落札時の再聴取の条件は何ですか？", "bid-criterion-expert-opinion",
          {criteriaScope:"satisfied", criteria:"satisfied", requestScope:"satisfied", request:"satisfied", awardScope:"satisfied", award:"unknown"},
          /改めて学識経験者の意見を聴いた — 要確認/u,
          {award:"satisfied"}, /改めて学識経験者の意見を聴いた — 確認済み/u],
        ["予算案の説明書として、事項別明細書と給与費明細書が必要ですか？", "budget-detail-attachments",
          {inScope:"satisfied", details:"satisfied", payroll:"unsatisfied"}, /給与費明細書を添えた — 条件を満たしていません/u,
          {payroll:"satisfied"}, /給与費明細書を添えた — 確認済み/u],
        ["分担金・使用料・手数料の違い", "contribution-benefit-limit",
          {benefit:"satisfied", charge:"100", benefitLimit:"100", ordinance:"satisfied", noTaxConflict:"satisfied"}, /分担金の徴収条件を満たしています/u,
          {charge:"101"}, /分担金の徴収条件を満たしていません/u],
        ["分担金・使用料・手数料の違い", "facility-fee",
          {inScope:"satisfied", requiredFact:"unknown"}, /適用される条例を確認してください/u,
          {requiredFact:"satisfied"}, /使用料の対象と条例の根拠を確認/u],
        ["分担金・使用料・手数料の違い", "service-fee",
          {inScope:"satisfied", requiredFact:"unknown"}, /標準事務への該当を確認してください/u,
          {requiredFact:"satisfied"}, /手数料の対象と条例の条件を確認/u],
        ["自治体の会計年度は何月に始まり、いつ終わりますか？", "fiscal-year-calendar",
          {recordedDate:"2026-03-31"}, /2025 年度に属します/u,
          {recordedDate:"2026-04-01"}, /2026 年度に属します/u],
        ["旅行期間が二年度にまたがる場合、旅費の概算支出と精算差額はどの年度ですか？", "two-year-travel-expenses",
          {startDate:"2026-03-31", endDate:"2026-04-01", settlementDate:""}, /2025年度.*精算日を入力してください/u,
          {settlementDate:"2026-04-02"}, /返納金は 2026年度の歳入、追給金は同年度の歳出/u],
        ["先払いでなければ契約しがたい買入れは、前金払の対象ですか？", "advance-contract-payment",
          {inScope:"satisfied", requiredFact:"unknown"}, /前金でなければ契約しがたい事情を確認してください/u,
          {requiredFact:"satisfied"}, /前金払の条件を満たしています/u],
        ["特別会計で予備費の計上は必要？", "reserve-special",
          {trigger:"satisfied", exception:"unknown"}, /特別会計に該当するかを確認してください/u,
          {exception:"satisfied"}, /予備費を計上しないことができます/u],
        ["当初予算の調製後に事業費が増える事情が生じました。補正予算を議会に提出できる根拠は何ですか？", "supplementary-budget",
          {inScope:"satisfied", requiredFact:"satisfied"}, /議会へ提出できる条件を満たしています/u,
          {inScope:"unsatisfied"}, /対象会計年度が経過していないことのいずれかを満たしていません/u],
        ["特別会計の業務量が増えた場合、増加した収入を直接必要な経費に充てる条件は何ですか？", "special-account-flexible-expense",
          {account:"satisfied", growth:"satisfied", expense:"unsatisfied", amount:"satisfied", used:"satisfied", reported:"unknown"},
          /第218条第4項の要件を満たしていません.*次の会議での議会報告 — 要確認/u,
          {expense:"satisfied", reported:"satisfied"}, /第218条第4項の要件を満たしています.*次の会議での議会報告 — 確認済み/u],
        ["指定金融機関を選ぶのに議会の議決が必要ですか。都道府県と市町村で義務は同じですか？", "designated-bank-resolution",
          {authority:"prefecture", designated:"unsatisfied", designationScope:"satisfied", resolution:"unknown"}, /指定義務 — 条件を満たしていません.*議会の議決 — 要確認/u,
          {authority:"municipality", resolution:"satisfied"}, /指定義務 — 対象外.*議会の議決 — 確認済み/u],
        ["指定代理金融機関を新たに指定する前に、指定金融機関の意見を聴く必要はありますか？", "agent-bank-prior-opinion",
          {inScope:"satisfied", requiredFact:"unsatisfied"}, /事前の意見聴取の条件を満たしていません/u,
          {requiredFact:"satisfied"}, /事前の意見聴取を確認できています/u],
        ["指定公金事務取扱者には公金を扱った帳簿を記載・保存する義務がありますか？", "public-agent-ledger",
          {inScope:"satisfied", kept:"satisfied", recorded:"satisfied", stored:"unknown"}, /帳簿を保存した — 要確認/u,
          {stored:"satisfied"}, /帳簿を保存した — 確認済み/u],
        ["指定公金事務取扱者が収納した公金は、計算書を添えてどこに払い込む？", "funds-remittance",
          {inScope:"satisfied", statement:"satisfied", destination:"unknown", localRules:"satisfied"}, /金融機関に払い込んだ — 要確認/u,
          {destination:"satisfied"}, /金融機関に払い込んだ — 確認済み/u],
        ["収納を委託した場合、指定公金事務取扱者は納入通知がない歳入を何に基づいて受け取りますか？", "funds-collection-notice",
          {inScope:"satisfied", method:"alternative", notice:"unknown", alternative:"unsatisfied"}, /収納の根拠を満たしていません/u,
          {alternative:"satisfied"}, /収納の根拠を確認できています/u],
        ["指定公金事務取扱者が委託された支出をした後、結果は誰に報告しますか？", "funds-advance-to-agent",
          {inScope:"satisfied", funded:"satisfied", reported:"unknown"}, /支出結果を会計管理者に報告した — 要確認/u,
          {reported:"satisfied"}, /支出結果を会計管理者に報告した — 確認済み/u],
        ["自治体が公金の支出事務を委託できる経費は、どの条文で確認しますか？", "funds-outsourced-payments",
          {inScope:"satisfied", requiredFact:"unknown"}, /該当する号または払戻金の条件を確認してください/u,
          {requiredFact:"satisfied"}, /委託対象の経費区分に該当します/u],
        ["将来の支払いを約束するとき、予算で債務負担行為を定めるのはどんな場合？", "debt-authorization",
          {trigger:"satisfied", exception:"unsatisfied", authorized:"unknown"}, /あらかじめ定める必要があります.*予算に定められた時点/u,
          {authorized:"satisfied"}, /予算への事前設定を確認できています/u],
        ["年度が終わった後に歳入が歳出に不足したら、翌年度歳入の繰上充用はできますか？", "shortfall",
          {fiscalYear:"2025", activityDate:"2026-04-01", revenue:"10000", expense:"12000", budgeted:"1999"}, /不足額 2,000円.*不足額と一致していません/u,
          {budgeted:"2000"}, /予算編入額は不足額と一致しています/u],
        ["自治体が契約書を作成する場合、記名押印や電子的な措置の前に契約は確定しますか？", "contract-instrument-effect",
          {medium:"paper", paper:"unsatisfied", electronic:"unknown"}, /選択した形式で第234条第5項の措置が確認できず/u,
          {medium:"electronic", electronic:"satisfied"}, /確定のための措置を確認できています/u],
        ["契約相手方に不履行があったとき、契約保証金は自治体に帰属しますか？", "contract-guarantee-nonperformance",
          {trigger:"satisfied", exception:"unsatisfied"}, /契約保証金または代替担保は自治体に帰属します/u,
          {exception:"satisfied"}, /契約で別段の定めがあるため、その定めによります/u],
        ["契約の履行の確保", "contract-inspection",
          {inScope:"satisfied", supervised:"satisfied", inspected:"unknown"}, /基づき行った — 要確認/u,
          {inspected:"satisfied"}, /基づき行った — 確認済み/u],
        ["物品の購入契約で、破損時に取替えをする特約がある場合、検査の一部を省略できますか？", "partial-inspection-omission",
          {inScope:"satisfied", requiredFact:"unsatisfied"}, /一部省略の要件を満たしていません/u,
          {requiredFact:"satisfied"}, /一部省略の要件を満たしています/u],
        ["専門知識が必要な契約の検査を職員以外に委託するには、何を確認しますか？", "contract-inspection-outsourcing",
          {inScope:"satisfied", requiredFact:"unknown"}, /必要な専門性、職員での対応の可否/u,
          {requiredFact:"satisfied"}, /職員以外への委託の条件を満たしています/u],
        ["複数年の物品賃借を長期継続契約にするとき、予算や条例で何を確認する？", "long-contract",
          {across:"satisfied", statutory:"unsatisfied", leasedService:"satisfied", disruption:"satisfied", ordinance:"satisfied", budget:"unknown"},
          /対象となる条件を満たしています.*対象年度の予算を確認してください/u,
          {budget:"satisfied"}, /当該年度の予算の範囲内です/u],
        ["自治体の債権で徴収停止を検討できるのはどんな場合ですか？", "debt-stop",
          {inScope:"satisfied", first:"unsatisfied", second:"unsatisfied", third:"unknown"}, /対象債権と各号の事由を記録で確認/u,
          {third:"satisfied"}, /以後の保全と取立てをしないことができる条件/u],
        ["自治体の債権で履行期限を延ばしたり分割したりできますか？", "debt-extension",
          {inScope:"satisfied", first:"unsatisfied", second:"unsatisfied", third:"unsatisfied", fourth:"unsatisfied", fifth:"unsatisfied"},
          /各号の履行延期事由に該当しません/u, {fifth:"satisfied"}, /履行延期の特約または処分を行える事由/u],
        ["徴収停止をした債権は消えますか。取立ての停止と、履行延期後の債権免除の根拠を比較したい。", "debt-waiver",
          {inScope:"satisfied", elapsed:"unsatisfied", solvency:"satisfied", prospects:"satisfied"}, /10年が経過した — 条件を満たしていません/u,
          {elapsed:"satisfied"}, /10年が経過した — 確認済み/u],
        ["第三者に転貸した貸付金を免除するときには、債務者による転貸金の免除も条件ですか？", "relent-debt-waiver",
          {inScope:"satisfied", elapsed:"satisfied", prospects:"satisfied", conditional:"unknown"}, /免除の条件とした — 要確認/u,
          {conditional:"satisfied"}, /免除の条件とした — 確認済み/u],
        ["自治体の財産を適正な対価より安く譲渡するとき、議会の議決は関係しますか？", "discount-property",
          {inScope:"satisfied", requiredFact:"unsatisfied"}, /第237条第2項によりこの取扱いはできません/u,
          {requiredFact:"satisfied"}, /条例または議決の条件を満たしています/u],
        ["自治体の会計管理者は歳計現金をどこに預けて保管しますか？", "cash-keeping",
          {inScope:"satisfied", requiredFact:"unknown"}, /確実性と有利性を裏付ける資料を確認してください/u,
          {requiredFact:"satisfied"}, /保管方法の条件を確認できています/u],
        ["普通財産の売払代金を一括で納められない相手に延納を認める条件は何ですか？", "ordinary-property-deferred-payment",
          {inScope:"satisfied", category:"general", duration:"60", difficulty:"satisfied", secured:"satisfied", waiver:"unsatisfied", interest:"satisfied"},
          /上限 5年.*特約を設ける条件を満たしています/u, {duration:"61"}, /特約を設ける条件を満たしていません/u],
        ["普通財産の有価証券を信託するとき、対象となる証券と担保の条件は何ですか？", "ordinary-property-securities-trust",
          {inScope:"satisfied", security:"satisfied", beneficiary:"satisfied", purpose:"satisfied", collateral:"unknown"},
          /担保の提供を受ける — 要確認/u, {collateral:"satisfied"}, /担保の提供を受ける — 確認済み/u],
        ["継続費の継続年度が終わったら、どの精算報告を議会に出しますか？", "continuing-expense-settlement",
          {inScope:"satisfied", prepared:"satisfied", reported:"unknown"}, /議会に報告した — 要確認/u,
          {reported:"satisfied"}, /議会に報告した — 確認済み/u],
        ["定額の資金を運用する基金では、毎年度の運用状況を誰が審査し、誰に提出しますか？", "fund-operation-report",
          {inScope:"satisfied", prepared:"satisfied", reviewed:"satisfied", submitted:"unsatisfied"}, /議会へ提出した — 条件を満たしていません/u,
          {submitted:"satisfied"}, /議会へ提出した — 確認済み/u],
        ["自治体の決算で出た剰余金を翌年度に繰り越さず基金に編入できる条件は何ですか。", "surplus",
          {inScope:"satisfied", requiredFact:"unsatisfied"}, /原則どおり剰余金を翌年度の歳入/u,
          {requiredFact:"satisfied"}, /基金に編入しない残額は翌年度の歳入/u],
        ["当初予算案の提出期限を確認したい。指定都市の期限と、それ以外の市町村の期限を比べたい。", "annual-budget-submission-deadline",
          {fiscalYear:"2027", authority:"prefecture-or-designated", submittedDate:"2027-03-02"}, /2027-03-02.*期限内に提出/u,
          {submittedDate:"2027-03-03"}, /提出日は期限を過ぎています/u],
        ["会計年度が終わった後に、その年度の予算を補正できますか？", "post-year-budget-amendment",
          {fiscalYear:"2026", activityDate:"2027-04-01"}, /その年度の予算は補正できません/u,
          {activityDate:"2027-03-31"}, /会計年度経過後の補正禁止には該当しません/u],
        ["事業の履行に数年度かかる場合、継続費では何を予算で定めますか？", "continuing-expenses",
          {inScope:"satisfied", totalSet:"satisfied", annualSet:"unknown"}, /総額を予算で定めた — 確認済み.*年割額を予算で定めた — 要確認/u,
          {annualSet:"satisfied"}, /年割額を予算で定めた — 確認済み/u],
        ["地方債を起こす場合、目的や利率など何を予算に定めますか？", "debt-budget-terms",
          {inScope:"satisfied", purpose:"satisfied", limit:"satisfied", method:"satisfied", interest:"unsatisfied", repayment:"unknown"}, /利率を予算で定めた — 条件を満たしていません.*償還の方法を予算で定めた — 要確認/u,
          {interest:"satisfied", repayment:"satisfied"}, /利率を予算で定めた — 確認済み.*償還の方法を予算で定めた — 確認済み/u],
        ["年度の一部の期間に対応する暫定予算を議会に提出できますか？", "interim-budget-preparation",
          {inScope:"satisfied", requiredFact:"satisfied"}, /暫定予算を調製し議会へ提出できる条件/u,
          {requiredFact:"unknown"}, /対象または要件を確認/u],
        ["予算を議決した後、議長はいつまでに長に送り、長はいつ住民に公表しますか？", "budget-publication",
          {sendScope:"satisfied", send:"satisfied", publishScope:"unknown", publish:"satisfied"}, /送付した — 確認済み.*公表した — 要確認/u,
          {publishScope:"satisfied", publish:"unsatisfied"}, /公表した — 条件を満たしていません/u],
      ]) {
        await until(() => evaluate(`(() => {
          const input = document.querySelector("#query");
          const button = document.querySelector(".search-row button");
          if (document.readyState !== "complete" || !input || !button) return false;
          if (new URL(location.href).searchParams.get("q") === ${JSON.stringify(question)} &&
              document.getElementById(${JSON.stringify(id)})) return true;
          input.value = ${JSON.stringify(question)};
          button.click();
          return true;
        })()`));
        await until(() => evaluate(`document.readyState === "complete"
          && new URL(location.href).searchParams.get("q") === ${JSON.stringify(question)}
          && Boolean(document.getElementById(${JSON.stringify(id)}))`));
        if (checklistIds.has(id)) {
          const info = await readChecklist(id);
          assert.ok(info.visible && info.kind, id);
          assert.equal(info.inputs, 0, id);
          assert.ok(info.items.length && info.items.every((text)=>text.trim()), id);
          assert.ok(info.links.length && info.links.every(({url})=>url.includes("laws.e-gov.go.jp")), id);
          assert.match(info.text, /確認資料.*参照版の施行日/u);
          assert.ok(info.scroll <= width, id);
          if (id === "service-fee") {
            assert.deepEqual(info.items.map((text)=>text.split("：")[0]), ["対象","条例","標準事務"]);
            assert.match(info.items[2], /政令.*標準額/u);
            assert.deepEqual(info.links.map(({label})=>label), ["地方自治法 第227条","地方自治法 第228条第1項"]);
          }
          if (id === "audit-result-report") {
            assert.equal(info.items.length, 3);
            assert.match(info.items.join("／"), /合議.*提出.*公表/u);
            assert.equal(info.coverage, "#audit-result-report");
          }
          continue;
        }
        const check = await submitFinanceCheck(id, { ...fields, date:"2026-12-12", provenance:"検証用案件資料" });
        if (id === "account-closing") {
          assert.ok(await evaluate(`(() => {
            const link = document.querySelector("#decision-coverage a");
            return link?.getAttribute("href") === "#account-closing" &&
              document.querySelector("#decision-coverage").textContent.includes("歳入簿・歳出簿");
          })()`));
        }
        assert.match(check.text, accepted);
        assert.ok(check.links.length && check.links.every((url) => url.includes("laws.e-gov.go.jp")));
        assert.ok(check.scroll <= width);
        assert.match((await submitFinanceCheck(id, changes)).text, other);
        if (id === "administrative-land-superficies") {
          assert.match(check.text, /認定鉄塔等提供事業者は列挙されています/u);
          const old = await submitFinanceCheck(id, { date:"2025-04-01" });
          assert.match(old.text, /認定鉄塔等提供事業者は列挙されていません/u);
          assert.ok(old.links.some((url) => url.includes("20250401_507CO0000000153")));
        }
        if (id === "estimated-payment-expense-eligibility") {
          assert.match(check.text, /医療情報基盤・診療報酬審査支払機構/u);
          const old = await submitFinanceCheck(id, { date:"2025-04-01" });
          assert.match(old.text, /社会保険診療報酬支払基金/u);
          assert.ok(old.links.some((url) => url.includes("20250401_507CO0000000153")));
        }
        if (id === "discretionary-contract-welfare-goods") {
          assert.match(check.text, /就労選択支援が列挙されています/u);
          const old = await submitFinanceCheck(id, { date:"2025-04-01" });
          assert.match(old.text, /就労選択支援は列挙されていません/u);
          assert.ok(old.links.some((url) => url.includes("20250401_507CO0000000153")));
        }
        if (["real-estate-trust-operating-documents", "corporation-operating-documents"].includes(id)) {
          const paragraph = id === "corporation-operating-documents" ? "1" : "2";
          assert.ok(check.text.includes(`第173条の6第${paragraph}項`));
          const oldEdition = await submitFinanceCheck(id, { date:"2025-04-01" });
          assert.ok(oldEdition.text.includes(`第173条の5第${paragraph}項`));
          assert.ok(oldEdition.links.some((url) => url.includes("20250401_507CO0000000153")));
        }
      }
      await evaluate(`document.querySelector("#query").value="特定の人のために行う自治体の事務で手数料を徴収できる？";
        document.querySelector(".search-row button").click();true`);
      await until(() => evaluate(`document.readyState === "complete" && document.querySelector("#query").value.includes("特定の人")
        && Boolean(document.getElementById("service-fee"))`));
      assert.equal((await readChecklist("service-fee")).coverage, "#service-fee");
      assert.ok(await evaluate(`(() => {
        const link = document.querySelector("#decision-coverage a");
        if (!link?.textContent.startsWith("確認事項")) return false;
        link.click();
        return location.hash === "#service-fee";
      })()`));
      console.log(width+"×"+height, "確認事項・判定フォーム・質問からのリンク OK");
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
