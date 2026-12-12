const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { createFinanceRuleEvaluator } = require("../finance-rule-inputs.js");

function generatedConstant(file, name) {
  const artifact = readFileSync(join(__dirname, "../content", file), "utf8").trim();
  const prefix = `const ${name} = `;
  assert.ok(artifact.includes(prefix) && artifact.endsWith(";"));
  return JSON.parse(artifact.slice(artifact.indexOf(prefix) + prefix.length, -1));
}
const tables = generatedConstant("finance-rule-tables.js", "financeRuleTables");
const versions = generatedConstant("finance-rule-sources.js", "financeRuleSources");
const evaluator = createFinanceRuleEvaluator(tables);

const amounts = [
  ["999999", "1000000", "lt", "satisfied"],
  ["１００００００", "1000000", "eq", "satisfied"],
  ["1000001", "1000000", "gt", "unsatisfied"],
  ["9007199254740993", "9007199254740992", "gt", "unsatisfied"],
  ["", "1000000", "unknown", "unknown"],
  ["5.5", "1000000", "unknown", "unknown"],
  ["1000000", "-1", "unknown", "unknown"],
];
for (const [estimate, limit, order, status] of amounts) {
  const result = evaluator.compareAmounts({ estimate, limit });
  assert.equal(result.status, status);
  assert.equal(result.order, order);
  assert.equal(result.missing.length, Number(order === "unknown"));
}
const yes = "satisfied";
const no = "unsatisfied";
const unknown = "unknown";
assert.deepEqual(evaluator.assessCarryover({
  expectedUnspent: yes, budgetAuthorization: yes, commitment: yes, unavoidable: no, unfinishedBecauseOfAccident: unknown,
}), {
  carryAuthorization: { status: yes, missing: [] },
  accidentCarry: { status: no, missing: ["unfinishedBecauseOfAccident"] },
});
assert.deepEqual(evaluator.assessCarryover({}).carryAuthorization,
  { status: unknown, missing: ["expectedUnspent", "budgetAuthorization"] });
assert.equal(evaluator.assessCarryover({
  commitment: yes, unavoidable: yes, unfinishedBecauseOfAccident: yes,
}).accidentCarry.status, yes);
assert.throws(() => evaluator.assessCarryover({ commitment: "maybe" }), /不正な確認状況/u);
const contractRule = "contract-amount";
const before = evaluator.findRulesForDate(versions, contractRule, "2025-03-31");
const after = evaluator.findRulesForDate(versions, contractRule, "2025-04-01");
const contract = { estimate: "1000000", limit: "1000000", category: "二　財産の買入れ", authority: "municipality" };
assert.deepEqual(evaluator.assessContract(contract, before), { ceiling: "800000", error: "ceiling-conflict" });
assert.deepEqual(evaluator.assessContract(contract, after), { ceiling: "1500000", status: yes, order: "eq", missing: [] });
assert.equal(before.ceilings["五　物件の貸付け"]["prefecture-or-designated"], "300000");
assert.equal(before.ceilings["五　物件の貸付け"].municipality, "300000");
assert.equal(after.ceilings["五　物件の貸付け"]["prefecture-or-designated"], "500000");
assert.equal(after.ceilings["五　物件の貸付け"].municipality, "300000");
assert.equal(evaluator.assessContract({ ...contract, category: "" }, after).error, "classification");
for (const date of ["2025-04-02", "2026-12-02", "2026-12-13", "2026-02-30", ""]) {
  assert.equal(evaluator.findRulesForDate(versions, contractRule, date), null, date);
}
assert.ok(evaluator.findRulesForDate(versions, contractRule, "2026-12-03"));
assert.ok(evaluator.findRulesForDate(versions, "budget-carryover", "2026-12-12"));
for (const version of versions) {
  const legalRules = evaluator.findRulesForDate(versions, contractRule, version.from);
  for (const [category, ceilings] of Object.entries(legalRules.ceilings)) {
    for (const [authority, ceiling] of Object.entries(ceilings)) {
      assert.equal(evaluator.assessContract({
        estimate: ceiling, limit: ceiling, category, authority,
      }, legalRules).status, yes);
      assert.equal(evaluator.assessContract({
        estimate: String(BigInt(ceiling) + 1n), limit: ceiling, category, authority,
      }, legalRules).status, no);
    }
  }
}
console.log("Finance inputs, Lean table lookups and real law amendment boundary passed.");
