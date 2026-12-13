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
for (const [present, consenting, status] of [
  ["21", "14", "satisfied"], ["21", "13", "unsatisfied"],
  ["20", "14", "satisfied"], ["20", "13", "unsatisfied"],
  ["20", "21", "invalid-count"], ["0", "0", "invalid-count"], ["", "14", "unknown"],
]) assert.equal(evaluator.assessFacilityConsent({ inScope: "satisfied", present, consenting }).status, status);
assert.equal(evaluator.assessFacilityConsent({ inScope: "unsatisfied", present: "20", consenting: "14" }).status, "outside-scope");
assert.equal(evaluator.findRulesForDate(versions, "comprehensive-external-audit-notice", "2025-04-01").requiresNoticeAddress, true);
assert.equal(evaluator.findRulesForDate(versions, "comprehensive-external-audit-notice", "2026-12-12").requiresNoticeAddress, false);
const oldCollection = evaluator.findRulesForDate(versions, "specific-revenue-local-tax", "2025-04-01");
const newCollection = evaluator.findRulesForDate(versions, "specific-revenue-local-tax", "2026-12-12");
assert.equal(oldCollection.hasSpecialCollection, false);
assert.deepEqual(oldCollection.sources.map(({ reference }) => reference), ["322AC0000000067:243:1"]);
assert.equal(newCollection.hasSpecialCollection, true);
assert.ok(newCollection.sources.some(({ reference }) => reference === "322CO0000000016:173_4:1"));
assert.equal(evaluator.findRulesForDate(versions, "administrative-land-superficies", "2025-04-01").includesRecognizedTowerProvider, false);
assert.equal(evaluator.findRulesForDate(versions, "administrative-land-superficies", "2026-12-12").includesRecognizedTowerProvider, true);

assert.equal(evaluator.assessAdministrativePermitRevocation({ inScope: "satisfied", publicNeed: "unsatisfied", violation: "satisfied" }).status, "satisfied");
assert.deepEqual(evaluator.assessAdministrativePermitRevocation({ inScope: "satisfied", publicNeed: "unsatisfied", violation: "unknown" }), { status: "unknown", missing: ["violation"] });
assert.equal(evaluator.assessAdministrativePermitRevocation({ inScope: "unsatisfied", publicNeed: "satisfied" }).status, "outside-scope");

const landLease = { land: "satisfied", purpose: "satisfied", structure: "satisfied", party: "satisfied" };
assert.equal(evaluator.assessAdministrativeLandUse(landLease).status, "satisfied");
assert.equal(evaluator.assessAdministrativeLandUse({ ...landLease, purpose: "unsatisfied" }).status, "unsatisfied");
assert.deepEqual(evaluator.assessAdministrativeLandUse({ ...landLease, party: "unknown" }), { status: "unknown", missing: ["party"] });

const goodsTransfer = { trigger: "satisfied", fixedPrice: "unsatisfied", saleOrSurplus: "satisfied" };
assert.equal(evaluator.assessGoodsTransferException({ ...goodsTransfer, designated: "satisfied" }).status, "exception-applies");
assert.equal(evaluator.assessGoodsTransferException({ ...goodsTransfer, designated: "unsatisfied" }).status, "satisfied");
assert.deepEqual(evaluator.assessGoodsTransferException(goodsTransfer), { status: "unknown", missing: ["designated"] });
assert.equal(evaluator.assessGoodsTransferException({ trigger: "satisfied", fixedPrice: "satisfied" }).status, "exception-applies");

for (const [listed, disruption, regulated, status] of [
  ["satisfied", "unknown", "unknown", "satisfied"],
  ["unsatisfied", "satisfied", "satisfied", "satisfied"],
  ["unsatisfied", "satisfied", "unknown", "unknown"],
  ["unsatisfied", "unsatisfied", "satisfied", "unsatisfied"],
]) assert.equal(evaluator.assessAuthorizedPaymentExpense({ listed, disruption, regulated }).status, status);

const orderBeforeDebt = { fixed: "unsatisfied", utilities: "unsatisfied", telecom: "unsatisfied",
  kind: "satisfied", term: "satisfied", price: "satisfied", regulation: "satisfied" };
assert.equal(evaluator.assessPaymentOrderTiming(orderBeforeDebt).status, "satisfied");
assert.equal(evaluator.assessPaymentOrderTiming({ ...orderBeforeDebt, term: "unsatisfied" }).status, "unsatisfied");
assert.equal(evaluator.assessPaymentOrderTiming({ ...orderBeforeDebt, regulation: "unknown" }).status, "unknown");
assert.equal(evaluator.assessPaymentOrderTiming({ fixed: "satisfied" }).status, "satisfied");
assert.equal(evaluator.assessPaymentOrderTiming({ utilities: "satisfied" }).status, "satisfied");

for (const [submittedDate, byMeeting, status] of [
  ["2026-12-10", "unknown", "satisfied"], ["2026-12-11", "unknown", "unknown"],
  ["2026-12-11", "satisfied", "satisfied"], ["2026-12-11", "unsatisfied", "unsatisfied"],
  ["2026-12-12", "satisfied", "unsatisfied"], ["", "satisfied", "unknown"],
]) assert.equal(evaluator.assessSettlementMeeting({
  inScope: "satisfied", meetingDate: "2026-12-11", submittedDate, byMeeting,
}).status, status);

assert.equal(evaluator.assessRecognizedProcurement({ supplier: "satisfied", subject: "satisfied", procedure: "unknown" }).status, "unknown");
assert.equal(evaluator.assessRecognizedProcurement({ supplier: "unsatisfied", subject: "satisfied", procedure: "unknown" }).status, "unsatisfied");
assert.equal(evaluator.assessRecognizedProcurement({ supplier: "satisfied", subject: "satisfied", procedure: "satisfied" }).status, "satisfied");
for (const rule of ["discretionary-contract-welfare-goods", "discretionary-contract-welfare-services"]) {
  assert.equal(evaluator.findRulesForDate(versions, rule, "2025-04-01").includesEmploymentSelection, false);
  assert.equal(evaluator.findRulesForDate(versions, rule, "2026-12-12").includesEmploymentSelection, true);
}

assert.equal(evaluator.assessNoBidContract({
  noBidder: "unsatisfied", noWinnerOnRebid: "satisfied", originalPrice: "satisfied", otherTerms: "satisfied",
}).status, "satisfied");
assert.equal(evaluator.assessNoBidContract({
  noBidder: "satisfied", noWinnerOnRebid: "unknown", originalPrice: "unsatisfied", otherTerms: "satisfied",
}).status, "unsatisfied");
for (const [estimate, direction, status] of [
  ["1000", "maximum", "satisfied"], ["1001", "maximum", "unsatisfied"],
  ["1000", "minimum", "satisfied"], ["999", "minimum", "unsatisfied"],
  ["1000", "unknown", "unknown"],
]) assert.equal(evaluator.assessDeclinedAwardContract({
  declined: "satisfied", estimate, limit: "1000", direction, otherTerms: "satisfied",
}).status, status);

for (const [eligibility, report, records, inspection, expected] of [
  ["unsatisfied", "unsatisfied", "unsatisfied", "unsatisfied", "unsatisfied"],
  ["unsatisfied", "unsatisfied", "unknown", "unsatisfied", "unknown"],
  ["unknown", "unsatisfied", "satisfied", "unknown", "satisfied"],
]) assert.equal(evaluator.assessCancellationGround({ eligibility, report, records, inspection }).status, expected);

for (const [settledDate, status, deemedDate] of [
  ["2026-12-05", "satisfied", "2026-12-04"],
  ["2026-12-06", "satisfied", "2026-12-04"],
  ["2026-12-07", "unsatisfied", null],
  ["", "unknown", null],
]) {
  assert.deepEqual(evaluator.assessDesignatedRemittance({
    inScope: "satisfied", entrustedDate: "2026-12-04", dueDate: "2026-12-06", settledDate,
  }), { status, deemedDate });
}
assert.equal(evaluator.assessDesignatedRemittance({
  inScope: "satisfied", entrustedDate: "2026-12-04", dueDate: "2026-12-06", settledDate: "2026-12-03",
}).status, "invalid-date");

for (const [capital, experience, credit, status] of [
  ["satisfied", "satisfied", "satisfied", "satisfied"],
  ["satisfied", "satisfied", "unknown", "unknown"],
  ["satisfied", "unsatisfied", "unknown", "unsatisfied"],
]) assert.equal(evaluator.assessPaymentProvider({ capital, experience, credit }).status, status);

for (const [kind, necessary, authorized, status] of [
  ["between-major", "satisfied", "satisfied", "unsatisfied"],
  ["between-minor", "satisfied", "satisfied", "satisfied"],
  ["between-minor", "satisfied", "unknown", "unknown"],
  ["between-minor", "unsatisfied", "unknown", "unsatisfied"],
  ["within-minor", "unknown", "unknown", "outside-scope"],
  ["unknown", "satisfied", "satisfied", "unknown"],
]) assert.equal(evaluator.assessBudgetTransfer({ kind, necessary, authorized }).status, status);

for (const byInvestment of [true, false]) {
  for (const [amount, ordinance, expected] of [
    ["249", "satisfied", "unsatisfied"],
    ["250", "satisfied", "satisfied"],
    ["250", "unknown", "unknown"],
    ["499", "unsatisfied", "unsatisfied"],
    ["500", "unknown", "satisfied"],
    ["501", "unsatisfied", "satisfied"],
    ["", "satisfied", "unknown"],
  ]) {
    const actual = evaluator.assessCorporation({
      founded: "unsatisfied", eligibleType: "satisfied", capital: "1000", amount, ordinance,
    }, byInvestment);
    assert.equal(actual.status, expected, `${byInvestment}, ${amount}, ${ordinance}`);
  }
}
assert.equal(evaluator.assessCorporation({ founded: "satisfied", capital: "", amount: "" }, true).status, "satisfied");
assert.equal(evaluator.assessCorporation({ capital: "1000", amount: "1000", eligibleType: "unsatisfied" }, false).status, "unsatisfied");
assert.equal(evaluator.assessCorporation({ capital: "0", amount: "0", eligibleType: "satisfied" }, false).status, "unknown");
assert.equal(evaluator.assessCorporation({ capital: "100", amount: "101", eligibleType: "satisfied" }, true).status, "invalid-amount");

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
for (const [activityDate, status] of [["2027-03-31", no], ["2027-04-01", yes], ["2027-02-30", unknown], ["", unknown]]) {
  assert.equal(evaluator.assessBudgetAmendment({ fiscalYear: "2026", activityDate }).status, status);
}
assert.equal(evaluator.assessBudgetAmendment({ fiscalYear: "", activityDate: "2027-04-01" }).status, unknown);
assert.equal(evaluator.assessFiscalYear("2026-03-31"), 2025);
assert.equal(evaluator.assessFiscalYear("2026-04-01"), 2026);
assert.equal(evaluator.assessFiscalYear("2026-02-29"), null);
const travel = { startDate: "2026-03-31", endDate: "2026-04-01", settlementDate: "2026-04-01" };
assert.deepEqual(evaluator.assessTravelFiscalYears(travel),
  { status: "satisfied", advanceYear: 2025, settlementYear: 2026, settlementBeforeEnd: false });
assert.equal(evaluator.assessTravelFiscalYears({ ...travel, settlementDate: "2027-04-01" }).settlementYear, 2027);
assert.equal(evaluator.assessTravelFiscalYears({ ...travel, settlementDate: "" }).settlementYear, null);
assert.equal(evaluator.assessTravelFiscalYears({ ...travel, settlementDate: "2026-03-31" }).settlementBeforeEnd, true);
for (const [endDate, status] of [["2026-03-31", "unsatisfied"], ["2027-04-01", "unsatisfied"],
  ["2026-03-30", "invalid-dates"], ["", "unknown"]]) {
  assert.equal(evaluator.assessTravelFiscalYears({ ...travel, endDate }).status, status);
}
const advance = { fiscalYear: "2026", activityDate: "2027-04-01", revenue: "100", expense: "125", budgeted: "25" };
for (const [changes, eligibility, budget, shortfall] of [
  [{}, "satisfied", "satisfied", "25"],
  [{ activityDate: "2027-03-31" }, "unsatisfied", "outside-scope", "25"],
  [{ expense: "100" }, "unsatisfied", "outside-scope", null],
  [{ revenue: "" }, "unknown", "unknown", null],
  [{ budgeted: "24" }, "satisfied", "unsatisfied", "25"],
  [{ budgeted: "26" }, "satisfied", "unsatisfied", "25"],
  [{ budgeted: "" }, "satisfied", "unknown", "25"],
  [{ revenue: "999999999999999990", expense: "999999999999999999", budgeted: "9" }, "satisfied", "satisfied", "9"],
]) assert.deepEqual(evaluator.assessRevenueAdvance({ ...advance, ...changes }), { eligibility, budget, shortfall });
for (const [trigger, exception, expected] of [
  [yes, no, yes], [yes, yes, "exception-applies"], [yes, unknown, unknown],
  [unknown, yes, unknown], [no, unknown, "outside-scope"],
]) assert.equal(evaluator.assessDutyUnlessExcepted({ trigger, exception }).status, expected);
const enforcement = { ordinary: yes, overdue: yes, hasTitle: yes, exception: no };
assert.equal(evaluator.assessReceivableEnforcement(enforcement).status, yes);
assert.equal(evaluator.assessReceivableEnforcement({ ...enforcement, exception: yes }).status, "exception-applies");
assert.equal(evaluator.assessReceivableEnforcement({ ...enforcement, hasTitle: no, exception: unknown }).status, "outside-scope");
assert.equal(evaluator.assessReceivableEnforcement({ ...enforcement, exception: unknown }).status, unknown);
for (const [estimate, revenue, amountStatus, status] of [
  ["999", yes, yes, yes], ["1000", yes, yes, yes],
  ["1001", yes, no, no], ["1000", no, yes, no],
  ["1000", unknown, yes, unknown], ["", yes, unknown, unknown],
]) {
  const result = evaluator.assessTemporaryLoan({ estimate, limit: "1000", currentYearRevenue: revenue });
  assert.equal(result.amountStatus, amountStatus);
  assert.equal(result.status, status);
}
for (const [rule, minimum] of [["financialDisclosure", 2], ["regularFinancialAudit", 1]]) {
  const assess = (count, periodConfirmed = yes) => evaluator.assessMinimumCount(rule, { count, periodConfirmed });
  assert.equal(assess(String(minimum)).minimum, minimum);
  assert.equal(assess(String(minimum)).status, yes);
  assert.equal(assess(String(minimum + 1)).status, yes);
  assert.equal(assess(String(minimum - 1)).status, no);
  assert.equal(assess(String(minimum - 1), unknown).status, unknown);
  assert.equal(assess("").status, unknown);
  assert.equal(assess("-1").status, unknown);
}
for (const [scope, fact, status] of [
  [unknown, no, unknown], [no, unknown, "outside-scope"], [yes, no, no], [yes, unknown, unknown], [yes, yes, yes],
]) {
  assert.equal(evaluator.assessScopedRequirement({ inScope: scope, requiredFact: fact }).status, status);
}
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
const overlap = [...versions, { ...versions.at(-1), from: "2026-12-11" }];
for (const periods of [overlap, [...overlap].reverse()]) {
  assert.equal(evaluator.findRulesForDate(periods, contractRule, "2026-12-11"), null);
  assert.ok(evaluator.findRulesForDate(periods, contractRule, "2026-12-10"));
}
for (const [activityDate, status] of [["2026-05-30", yes], ["2026-05-31", yes], ["2026-06-01", no], ["2026-02-30", unknown]]) {
  const result = evaluator.assessAccountClosing({ fiscalYear: "２０２５", activityDate });
  assert.equal(result.deadline, "2026-05-31");
  assert.equal(result.status, status);
}
for (const [authority, dueDay] of [["prefecture-or-designated", 2], ["other-city-town-village", 12]]) {
  for (const [offset, status] of [[-1, "satisfied"], [0, "satisfied"], [1, "unsatisfied"]]) {
    const submittedDate = `2028-03-${String(dueDay + offset).padStart(2, "0")}`;
    const check = evaluator.assessAnnualBudgetSubmission({ fiscalYear: "２０２８", authority, submittedDate });
    assert.equal(check.deadline, `2028-03-${String(dueDay).padStart(2, "0")}`);
    assert.equal(check.status, status);
  }
}
for (const missing of [{ fiscalYear: "" }, { authority: "" }, { submittedDate: "" }]) {
  assert.equal(evaluator.assessAnnualBudgetSubmission({
    fiscalYear: "2027", authority: "prefecture-or-designated", submittedDate: "2027-03-02", ...missing,
  }).status, "unknown");
}
const contribution = { benefit: "satisfied", charge: "100", benefitLimit: "100", ordinance: "satisfied", noTaxConflict: "satisfied" };
assert.equal(evaluator.assessContributionCharge(contribution).status, "satisfied");
assert.equal(evaluator.assessContributionCharge({ ...contribution, charge: "101" }).status, "unsatisfied");
assert.equal(evaluator.assessContributionCharge({ ...contribution, noTaxConflict: "unsatisfied" }).status, "unsatisfied");
assert.deepEqual(evaluator.assessContributionCharge({ ...contribution, benefitLimit: "" }), { status: "unknown", missing: ["amount"] });
const flexibleExpense = { account: "satisfied", growth: "satisfied", expense: "satisfied", amount: "satisfied" };
assert.equal(evaluator.assessSpecialAccountExpense(flexibleExpense).status, "satisfied");
for (const name of Object.keys(flexibleExpense)) {
  assert.equal(evaluator.assessSpecialAccountExpense({ ...flexibleExpense, [name]: "unsatisfied" }).status, "unsatisfied");
  assert.deepEqual(evaluator.assessSpecialAccountExpense({ ...flexibleExpense, [name]: "unknown" }), { status: "unknown", missing: [name] });
}
const ordinanceContract = { across: "satisfied", statutory: "unsatisfied", leasedService: "satisfied",
  disruption: "satisfied", ordinance: "satisfied", budget: "satisfied" };
for (const [changes, eligibility, budget] of [
  [{}, "satisfied", "satisfied"],
  [{ ordinance: "unsatisfied" }, "unsatisfied", "outside-scope"],
  [{ ordinance: "unknown" }, "unknown", "unknown"],
  [{ statutory: "satisfied", ordinance: "unknown" }, "satisfied", "satisfied"],
  [{ across: "unsatisfied", statutory: "satisfied" }, "unsatisfied", "outside-scope"],
  [{ budget: "unsatisfied" }, "satisfied", "unsatisfied"],
  [{ budget: "unknown" }, "satisfied", "unknown"],
]) assert.deepEqual(evaluator.assessLongTermContract({ ...ordinanceContract, ...changes }), { eligibility, budget });
const noDebtGround = { inScope: "satisfied", first: "unsatisfied", second: "unsatisfied", third: "unsatisfied", fourth: "unsatisfied", fifth: "unsatisfied" };
for (const field of ["first", "second", "third", "fourth", "fifth"]) {
  assert.equal(evaluator.assessDebtGrounds({ ...noDebtGround, [field]: "satisfied" }).status, "satisfied");
  assert.deepEqual(evaluator.assessDebtGrounds({ ...noDebtGround, [field]: "unknown" }), { status: "unknown", missing: [field] });
}
assert.equal(evaluator.assessDebtGrounds(noDebtGround).status, "unsatisfied");
assert.equal(evaluator.assessDebtGrounds({ ...noDebtGround, inScope: "unsatisfied", first: "satisfied" }).status, "outside-scope");
const deferred = { inScope: "satisfied", difficulty: "satisfied", secured: "satisfied", waiver: "unsatisfied", interest: "satisfied" };
for (const [category, months] of [["general", 60], ["public-body", 120], ["current-user", 120], ["subdivision", 240], ["public-housing", 360]]) {
  assert.deepEqual(evaluator.assessDeferredPropertyPayment({ ...deferred, category, duration: String(months) }), { status: "satisfied", months });
  assert.equal(evaluator.assessDeferredPropertyPayment({ ...deferred, category, duration: String(months + 1) }).status, "unsatisfied");
}
for (const [changes, status] of [
  [{ secured: "unsatisfied", waiver: "satisfied" }, "satisfied"],
  [{ secured: "unsatisfied", waiver: "unknown" }, "unknown"],
  [{ secured: "unsatisfied" }, "unsatisfied"],
  [{ interest: "unsatisfied" }, "unsatisfied"],
  [{ duration: "" }, "unknown"],
  [{ inScope: "unsatisfied" }, "outside-scope"],
]) assert.equal(evaluator.assessDeferredPropertyPayment({ ...deferred, category: "general", duration: "60", ...changes }).status, status);
assert.deepEqual(evaluator.assessAccountClosing({ fiscalYear: "", activityDate: "2026-05-31" }),
  { deadline: null, status: unknown, order: "unknown", missing: ["fiscalYear"] });
for (const [activityDate, status, postingYear] of [
  ["2026-05-30", no, null], ["2026-05-31", no, null], ["2026-06-01", yes, 2026],
  ["2027-03-31", yes, 2026], ["2027-04-01", yes, 2027], ["2026-02-30", unknown, null],
]) {
  const result = evaluator.assessAfterClosing({ fiscalYear: "2025", activityDate });
  assert.equal(result.status, status);
  assert.equal(result.postingYear, postingYear);
}
for (const [a, b, sale, inspection] of [
  [yes, unknown, yes, unknown], [no, yes, yes, no], [no, no, no, no], [unknown, no, unknown, no], [yes, yes, yes, yes],
]) {
  assert.equal(evaluator.assessGoodsSale({ intendedForSale: a, declaredSurplus: b }).status, sale);
  assert.equal(evaluator.assessCashInspection({ regularDaySet: a, inspectorsChecked: b }).status, inspection);
  assert.equal(evaluator.assessLimitationRenewal({ noticeOrDemand: a, madeByMunicipalityUnderLaw: b }).status, inspection);
  assert.equal(evaluator.assessStaffPropertyRestriction({ handlesProperty: a, takesOrExchanges: b }).status, inspection);
  assert.equal(evaluator.assessAuditRecommendationDisclosure({ statesReasons: a, published: b }).status, inspection);
}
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
