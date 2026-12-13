const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const { readFileSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");
const { parseArgs } = require("node:util");

const { values } = parseArgs({
  options: { lean: { type: "string", default: "lean" }, check: { type: "boolean" } },
});
const root = join(__dirname, "..");
const execution = spawnSync(values.lean, ["--run", "lean/FinanceRules.lean"], { cwd: root, encoding: "utf8" });
if (execution.error) throw execution.error;
if (execution.status !== 0) {
  process.stderr.write(execution.stdout);
  process.stderr.write(execution.stderr);
  process.exit(execution.status ?? 1);
}
const rowsByRule = JSON.parse(execution.stdout);
const { accountClosing, fiscalYearStart, annualBudgetSubmissionLeadDays, deferredPropertyMonths, minimumCounts, corporationDivisors, facilityConsentRatio, ...tablesByRule } = rowsByRule;
assert.equal(facilityConsentRatio.length, 2);
assert.ok(facilityConsentRatio.every((n) => Number.isSafeInteger(n) && n > 0));
assert.equal(deferredPropertyMonths.length, 5);
assert.ok(deferredPropertyMonths.every((months) => Number.isSafeInteger(months) && months > 0));
assert.equal(annualBudgetSubmissionLeadDays.length, 2);
assert.ok(annualBudgetSubmissionLeadDays.every((days) => Number.isSafeInteger(days) && days > 0));
assert.equal(corporationDivisors.length, 2);
assert.ok(corporationDivisors.every((value) => Number.isSafeInteger(value) && value > 0));
assert.deepEqual(Object.keys(fiscalYearStart).sort(), ["day", "month", "yearOffset"]);
assert.equal(fiscalYearStart.yearOffset, 0);
assert.ok([fiscalYearStart.month, fiscalYearStart.day].every((value) => Number.isSafeInteger(value) && value > 0));
assert.deepEqual(Object.keys(minimumCounts).sort(), ["financialDisclosure", "regularFinancialAudit"]);
assert.ok(Object.values(minimumCounts).every((value) => Number.isSafeInteger(value) && value > 0));
assert.deepEqual(Object.keys(accountClosing).sort(), ["day", "month", "yearOffset"]);
assert.ok(Object.values(accountClosing).every((value) => Number.isSafeInteger(value) && value > 0));
const statuses = ["satisfied", "unsatisfied", "unknown"];
const orderings = ["lt", "eq", "gt", "unknown"];
const domains = {
  threshold: [orderings],
  revenueAdvance: [orderings, orderings],
  equalAmount: [orderings],
  administrativeLandUse: [statuses, statuses, statuses, statuses],
  deferredPropertyPayment: [statuses, statuses, statuses, statuses, statuses],
  debtGrounds: [statuses, statuses, statuses, statuses, statuses],
  longTermContract: [statuses, statuses, statuses, statuses, statuses],
  specialAccountExpense: [statuses, statuses, statuses, statuses],
  contributionCharge: [statuses, statuses, statuses, statuses],
  administrativePermitRevocation: [statuses, statuses],
  authorizedPaymentExpense: [statuses, statuses, statuses],
  goodsTransferException: [statuses, statuses, statuses],
  recurringExpense: [statuses, statuses, statuses, statuses],
  paymentOrderTiming: [statuses, statuses, statuses, statuses],
  settlementMeetingDeadline: [orderings, statuses],
  cancellationGround: [statuses, statuses, statuses, statuses],
  noBidContract: [statuses, statuses, statuses, statuses],
  declinedAwardContract: [statuses, statuses, statuses],
  paymentProviderQualification: [statuses, statuses, statuses],
  recognizedProcurement: [statuses, statuses, statuses],
  budgetTransfer: [["between-major", "between-minor", "within-minor", "unknown"], statuses, statuses],
  corporationRatio: [orderings, orderings, statuses],
  corporationQualification: [statuses, statuses, statuses],
  afterClosing: [orderings],
  contractAmount: [orderings, orderings],
  carryAuthorization: [statuses, statuses],
  accidentCarry: [statuses, statuses, statuses],
  goodsSale: [statuses, statuses],
  cashInspection: [statuses, statuses],
  limitationRenewal: [statuses, statuses],
  staffPropertyRestriction: [statuses, statuses],
  auditRecommendationDisclosure: [statuses, statuses],
  scopedRequirement: [statuses, statuses],
  temporaryLoan: [statuses, statuses],
  dutyUnlessExcepted: [statuses, statuses],
  receivableEnforcement: [statuses, statuses, statuses, statuses],
};
assert.deepEqual(Object.keys(tablesByRule).sort(), Object.keys(domains).sort());

const rules = Object.fromEntries(Object.entries(domains).map(([rule, axes]) => {
  const rows = tablesByRule[rule];
  const table = new Map();
  for (const row of rows) {
    assert.equal(row.length, axes.length + 1, rule);
    const inputs = row.slice(0, -1);
    assert.ok(inputs.every((input, index) => axes[index].includes(input)), rule);
    assert.ok(statuses.includes(row.at(-1)) || (rule === "contractAmount" && row.at(-1) === "ceiling-conflict") ||
      (["scopedRequirement", "budgetTransfer"].includes(rule) && row.at(-1) === "outside-scope") ||
      (["dutyUnlessExcepted", "receivableEnforcement"].includes(rule) &&
        ["outside-scope", "exception-applies"].includes(row.at(-1))), rule);
    const key = inputs.join(",");
    assert.ok(!table.has(key), `${rule}:${key}`);
    table.set(key, row.at(-1));
  }
  assert.equal(table.size, axes.reduce((size, axis) => size * axis.length, 1), rule);
  return [rule, Object.fromEntries(table)];
}));

const destination = join(root, "content", "finance-rule-tables.js");
rules.accountClosing = accountClosing;
rules.fiscalYearStart = fiscalYearStart;
rules.deferredPropertyMonths = deferredPropertyMonths;
rules.annualBudgetSubmissionLeadDays = annualBudgetSubmissionLeadDays;
rules.minimumCounts = minimumCounts;
rules.corporationDivisors = corporationDivisors;
rules.facilityConsentRatio = facilityConsentRatio;
const output = `// Generated by scripts/build-finance-rule-tables.cjs from Lean.\nconst financeRuleTables = ${JSON.stringify(rules, null, 2)};\n`;
if (values.check) assert.equal(readFileSync(destination, "utf8").replaceAll("\r\n", "\n"), output);
else writeFileSync(destination, output);
console.log(`Verified Lean tables: ${Object.keys(domains).map((id) => Object.keys(rules[id]).length).join(" + ")} cases. Deadline specification checked.`);
