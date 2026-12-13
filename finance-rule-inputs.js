function createFinanceRuleEvaluator(tables) {
  function readNonnegativeInteger(value) {
    const digits = value.trim().normalize("NFKC");
    return /^\d{1,18}$/u.test(digits) ? BigInt(digits) : null;
  }

  function compareAmounts({ estimate, limit }) {
    const estimatedYen = readNonnegativeInteger(estimate);
    const limitYen = readNonnegativeInteger(limit);
    const missing = [];
    if (estimatedYen === null) missing.push("estimate");
    if (limitYen === null) missing.push("limit");
    const order = missing.length ? "unknown"
      : estimatedYen < limitYen ? "lt" : estimatedYen === limitYen ? "eq" : "gt";
    return { status: tables.threshold[order], order, missing };
  }

  function carryResult(rule, facts, fields) {
    const values = fields.map((field) => facts[field] || "unknown");
    const key = values.join(",");
    if (!Object.hasOwn(tables[rule], key)) throw new TypeError("不正な確認状況");
    return { status: tables[rule][key], missing: fields.filter((_, index) => values[index] === "unknown") };
  }

  function assessCorporation(data, byInvestment) {
    const amount = readNonnegativeInteger(data.amount);
    const capital = readNonnegativeInteger(data.capital);
    if (byInvestment && amount !== null && capital !== null && amount > capital) {
      return { status: "invalid-amount", missing: [] };
    }
    const compare = (divisor) => {
      if (amount === null || capital === null || capital === 0n) return "unknown";
      const scaled = amount * BigInt(divisor);
      return scaled < capital ? "lt" : scaled === capital ? "eq" : "gt";
    };
    const [quarter, half] = tables.corporationDivisors.map(compare);
    const ratio = tables.corporationRatio[[quarter, half, data.ordinance || "unknown"].join(",")];
    if (!ratio) throw new TypeError("不正な条例の確認状況");
    return carryResult("corporationQualification", {
      founded: byInvestment ? data.founded : "unsatisfied",
      eligibleType: data.eligibleType,
      ratio,
    }, ["founded", "eligibleType", "ratio"]);
  }

  function assessCarryover(facts) {
    return {
      carryAuthorization: carryResult("carryAuthorization", facts, ["expectedUnspent", "budgetAuthorization"]),
      accidentCarry: carryResult("accidentCarry", facts, ["commitment", "unavoidable", "unfinishedBecauseOfAccident"]),
    };
  }

  function validDate(date) {
    if (!/^\d{4}-\d{2}-\d{2}$/u.test(date)) return false;
    const parsed = new Date(`${date}T00:00:00Z`);
    return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === date;
  }

  function assessDesignatedRemittance({ inScope, entrustedDate, dueDate, settledDate }) {
    const complete = [entrustedDate, dueDate, settledDate].every(validDate);
    if (inScope === "satisfied" && complete && (dueDate < entrustedDate || settledDate < entrustedDate)) {
      return { status: "invalid-date" };
    }
    const order = !complete ? "unknown" : settledDate < dueDate ? "lt" : settledDate === dueDate ? "eq" : "gt";
    const check = carryResult("scopedRequirement", { inScope, requiredFact: tables.threshold[order] }, ["inScope", "requiredFact"]);
    return { status: check.status, deemedDate: check.status === "satisfied" ? entrustedDate : null };
  }

  function assessSettlementMeeting({ inScope, meetingDate, submittedDate, byMeeting }) {
    const order = !validDate(meetingDate) || !validDate(submittedDate) ? "unknown"
      : submittedDate < meetingDate ? "lt" : submittedDate === meetingDate ? "eq" : "gt";
    const deadline = carryResult("settlementMeetingDeadline", { order, byMeeting }, ["order", "byMeeting"]);
    return carryResult("scopedRequirement", { inScope, requiredFact: deadline.status }, ["inScope", "requiredFact"]);
  }

  function findRulesForDate(versions, rule, date) {
    if (!validDate(date)) return null;
    const matching = versions.filter(({ from, through }) => from <= date && date <= through);
    return matching.length === 1 ? matching[0].rules[rule] ?? null : null;
  }

  function assessContract({ estimate, limit, category, authority }, legalRules) {
    const ceiling = legalRules.ceilings[category]?.[authority];
    if (typeof ceiling !== "string") return { ceiling: null, error: "classification" };
    const comparison = compareAmounts({ estimate, limit });
    const ceilingComparison = compareAmounts({ estimate: limit, limit: ceiling });
    const result = tables.contractAmount[`${comparison.order},${ceilingComparison.order}`];
    if (result === "ceiling-conflict") return { ceiling, error: result };
    return { ceiling, ...comparison, status: result };
  }

  function assessAccountClosing({ fiscalYear, activityDate }) {
    const year = fiscalYear.trim().normalize("NFKC");
    const hasYear = /^\d{4}$/u.test(year) && Number(year) > 0 && Number(year) < 9999;
    const { yearOffset, month, day } = tables.accountClosing;
    const pad = (value, length) => String(value).padStart(length, "0");
    const deadline = hasYear ? `${pad(Number(year) + yearOffset, 4)}-${pad(month, 2)}-${pad(day, 2)}` : null;
    const missing = [];
    if (!deadline) missing.push("fiscalYear");
    if (!validDate(activityDate)) missing.push("activityDate");
    const order = missing.length ? "unknown"
      : activityDate < deadline ? "lt" : activityDate === deadline ? "eq" : "gt";
    return { deadline, status: tables.threshold[order], order, missing };
  }

  function fiscalYearOf(date) {
    const [year, month, day] = date.split("-").map(Number);
    const start = tables.fiscalYearStart;
    return year - Number(month * 100 + day < start.month * 100 + start.day);
  }

  function assessTravelFiscalYears({ startDate, endDate, settlementDate }) {
    if (!validDate(startDate) || !validDate(endDate)) return { status: "unknown" };
    if (endDate < startDate) return { status: "invalid-dates" };
    const advanceYear = fiscalYearOf(startDate);
    const { order } = compareAmounts({ estimate: String(fiscalYearOf(endDate)), limit: String(advanceYear + 1) });
    const status = tables.equalAmount[order];
    if (status !== "satisfied") return { status };
    const settlementYear = validDate(settlementDate) && settlementDate >= endDate ? fiscalYearOf(settlementDate) : null;
    return { status, advanceYear, settlementYear, settlementBeforeEnd: validDate(settlementDate) && settlementDate < endDate };
  }

  function assessAfterClosing(data) {
    const { deadline, order, missing } = assessAccountClosing(data);
    const status = tables.afterClosing[order];
    if (status !== "satisfied") return { status, deadline, missing, postingYear: null };
    return { status, deadline, missing, postingYear: fiscalYearOf(data.activityDate) };
  }

  function assessBudgetAmendment({ fiscalYear, activityDate }) {
    const year = fiscalYear.trim().normalize("NFKC");
    const validYear = /^\d{4}$/u.test(year) && Number(year) > 0;
    if (!validYear || !validDate(activityDate)) return { status: tables.afterClosing.unknown, order: "unknown" };
    const targetYear = Number(year);
    const amendmentYear = fiscalYearOf(activityDate);
    const order = amendmentYear > targetYear ? "gt" : amendmentYear < targetYear ? "lt" : "eq";
    return { status: tables.afterClosing[order], amendmentYear, order };
  }

  function assessRevenueAdvance({ fiscalYear, activityDate, revenue, expense, budgeted }) {
    const { order: yearOrder } = assessBudgetAmendment({ fiscalYear, activityDate });
    const { order: expenseOrder } = compareAmounts({ estimate: expense, limit: revenue });
    const eligibility = tables.revenueAdvance[[yearOrder, expenseOrder].join(",")];
    const shortfall = expenseOrder === "gt" ? (readNonnegativeInteger(expense) - readNonnegativeInteger(revenue)).toString() : null;
    const { order: budgetOrder } = compareAmounts({ estimate: budgeted, limit: shortfall ?? "" });
    const budget = carryResult("scopedRequirement", {
      inScope: eligibility, requiredFact: tables.equalAmount[budgetOrder],
    }, ["inScope", "requiredFact"]);
    return { eligibility, budget: budget.status, shortfall };
  }

  const assessGoodsSale = (facts) => carryResult("goodsSale", facts, ["intendedForSale", "declaredSurplus"]);
  function assessAnnualBudgetSubmission({ fiscalYear, authority, submittedDate }) {
    const year = fiscalYear.trim().normalize("NFKC");
    const validYear = /^\d{4}$/u.test(year) && Number(year) > 0;
    const index = ["prefecture-or-designated", "other-city-town-village"].indexOf(authority);
    const leadDays = tables.annualBudgetSubmissionLeadDays[index];
    const { month, day } = tables.fiscalYearStart;
    const start = validYear ? new Date(`${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}T00:00:00Z`) : null;
    if (start && leadDays) start.setUTCDate(start.getUTCDate() - leadDays);
    const deadline = start && leadDays ? start.toISOString().slice(0, 10) : null;
    const order = !deadline || !validDate(submittedDate) ? "unknown"
      : submittedDate < deadline ? "lt" : submittedDate === deadline ? "eq" : "gt";
    return { deadline, leadDays, status: tables.threshold[order] };
  }
  const assessCashInspection = (facts) => carryResult("cashInspection", facts, ["regularDaySet", "inspectorsChecked"]);
  const assessLimitationRenewal = (facts) => carryResult("limitationRenewal", facts, ["noticeOrDemand", "madeByMunicipalityUnderLaw"]);
  function assessMinimumCount(rule, { count, periodConfirmed }) {
    const minimum = tables.minimumCounts[rule];
    const actual = readNonnegativeInteger(count);
    const requiredFact = compareAmounts({ estimate: String(minimum), limit: count }).status;
    const check = carryResult("scopedRequirement", { inScope: periodConfirmed, requiredFact }, ["inScope", "requiredFact"]);
    return { ...check, minimum, recorded: actual?.toString() ?? null };
  }
  function assessTemporaryLoan({ estimate, limit, currentYearRevenue }) {
    const comparison = compareAmounts({ estimate, limit });
    const result = carryResult("temporaryLoan", { withinLimit: comparison.status, currentYearRevenue },
      ["withinLimit", "currentYearRevenue"]);
    return { ...result, amountStatus: comparison.status };
  }
  function assessDeferredPropertyPayment(data) {
    const category = ["general", "public-body", "current-user", "subdivision", "public-housing"].indexOf(data.category);
    const months = tables.deferredPropertyMonths[category];
    const duration = readNonnegativeInteger(data.duration);
    const term = compareAmounts({ estimate: duration ? String(duration) : "", limit: months === undefined ? "" : String(months) }).status;
    const requirement = carryResult("deferredPropertyPayment", { ...data, term },
      ["difficulty", "secured", "waiver", "interest", "term"]);
    const scope = carryResult("scopedRequirement", { inScope: data.inScope, requiredFact: requirement.status },
      ["inScope", "requiredFact"]);
    return { status: scope.status, months };
  }
  return { compareAmounts, assessContract, assessCarryover, assessAccountClosing, assessAfterClosing, assessBudgetAmendment, assessGoodsSale,
    assessCashInspection, assessLimitationRenewal, findRulesForDate, assessMinimumCount, assessTemporaryLoan, assessAnnualBudgetSubmission,
    assessDeferredPropertyPayment, assessRevenueAdvance, assessTravelFiscalYears,
    assessFacilityConsent: ({ inScope, present, consenting }) => {
      const total = readNonnegativeInteger(present);
      const votes = readNonnegativeInteger(consenting);
      if (inScope === "satisfied" && (total === 0n || (total !== null && votes !== null && votes > total))) {
        return { status: "invalid-count" };
      }
      const [numerator, denominator] = tables.facilityConsentRatio.map(BigInt);
      const required = total === null ? null : total * numerator;
      const recorded = votes === null ? null : votes * denominator;
      const order = required === null || recorded === null ? "unknown"
        : required < recorded ? "lt" : required === recorded ? "eq" : "gt";
      return carryResult("scopedRequirement", { inScope, requiredFact: tables.threshold[order] },
        ["inScope", "requiredFact"]);
    },
    assessFiscalYear: (date) => validDate(date) ? fiscalYearOf(date) : null,
    assessStaffPropertyRestriction: (facts) => carryResult("staffPropertyRestriction", facts, ["handlesProperty", "takesOrExchanges"]),
    assessAuditRecommendationDisclosure: (facts) => carryResult("auditRecommendationDisclosure", facts, ["statesReasons", "published"]),
    assessCorporation,
    assessDesignatedRemittance,
    assessSettlementMeeting,
    assessAdministrativeLandUse: (data) =>
      carryResult("administrativeLandUse", data, ["land", "purpose", "structure", "party"]),
    assessAdministrativePermitRevocation: (data) => {
      const grounds = carryResult("administrativePermitRevocation", data, ["publicNeed", "violation"]);
      const check = carryResult("scopedRequirement", { inScope: data.inScope, requiredFact: grounds.status }, ["inScope", "requiredFact"]);
      return { status: check.status, missing: check.missing.flatMap((field) => field === "requiredFact" ? grounds.missing : [field]) };
    },
    assessAuthorizedPaymentExpense: (data) =>
      carryResult("authorizedPaymentExpense", data, ["listed", "disruption", "regulated"]),
    assessGoodsTransferException: (data) => {
      const exception = carryResult("goodsTransferException", data, ["fixedPrice", "saleOrSurplus", "designated"]);
      const check = carryResult("dutyUnlessExcepted", { trigger: data.trigger, exception: exception.status }, ["trigger", "exception"]);
      return { status: check.status, missing: check.missing.flatMap((field) => field === "exception" ? exception.missing : [field]) };
    },
    assessPaymentOrderTiming: (data) => {
      const recurring = carryResult("recurringExpense", data, ["kind", "term", "price", "regulation"]);
      return carryResult("paymentOrderTiming", { ...data, recurring: recurring.status }, ["fixed", "utilities", "telecom", "recurring"]);
    },
    assessCancellationGround: (data) => carryResult("cancellationGround", data, ["eligibility", "report", "records", "inspection"]),
    assessNoBidContract: (data) => carryResult("noBidContract", data, ["noBidder", "noWinnerOnRebid", "originalPrice", "otherTerms"]),
    assessDeclinedAwardContract: ({ declined, estimate, limit, direction, otherTerms }) => {
      const comparable = direction === "maximum" || direction === "minimum";
      const amounts = direction === "minimum" ? { estimate: limit, limit: estimate } : { estimate, limit };
      const amountInLimit = comparable ? compareAmounts(amounts).status : "unknown";
      return carryResult("declinedAwardContract", { declined, amountInLimit, otherTerms }, ["declined", "amountInLimit", "otherTerms"]);
    },
    assessPaymentProvider: (data) => carryResult("paymentProviderQualification", data, ["capital", "experience", "credit"]),
    assessRecognizedProcurement: (data) =>
      carryResult("recognizedProcurement", data, ["supplier", "subject", "procedure"]),
    assessBudgetTransfer: (data) => carryResult("budgetTransfer", data, ["kind", "necessary", "authorized"]),
    assessContributionCharge: (facts) => {
      const amount = compareAmounts({ estimate: facts.charge, limit: facts.benefitLimit }).status;
      return carryResult("contributionCharge", { ...facts, amount }, ["benefit", "amount", "ordinance", "noTaxConflict"]);
    },
    assessSpecialAccountExpense: (facts) =>
      carryResult("specialAccountExpense", facts, ["account", "growth", "expense", "amount"]),
    assessLongTermContract: (facts) => {
      const eligibility = carryResult("longTermContract", facts, ["across", "statutory", "leasedService", "disruption", "ordinance"]);
      const budget = carryResult("scopedRequirement", { inScope: eligibility.status, requiredFact: facts.budget },
        ["inScope", "requiredFact"]);
      return { eligibility: eligibility.status, budget: budget.status };
    },
    assessDebtGrounds: ({ inScope, fourth = "unsatisfied", fifth = "unsatisfied", ...facts }) => {
      const grounds = carryResult("debtGrounds", { ...facts, fourth, fifth }, ["first", "second", "third", "fourth", "fifth"]);
      const scope = carryResult("scopedRequirement", { inScope, requiredFact: grounds.status }, ["inScope", "requiredFact"]);
      return { status: scope.status, missing: scope.status === "unknown"
        ? [...(inScope === "unknown" ? ["inScope"] : []), ...(grounds.status === "unknown" ? grounds.missing : [])] : [] };
    },
    assessScopedRequirement: (facts) => carryResult("scopedRequirement", facts, ["inScope", "requiredFact"]),
    assessDutyUnlessExcepted: (facts) => carryResult("dutyUnlessExcepted", facts, ["trigger", "exception"]),
    assessReceivableEnforcement: (facts) => carryResult("receivableEnforcement", facts, ["ordinary", "overdue", "hasTitle", "exception"]),
  };
}

if (typeof module !== "undefined") module.exports = { createFinanceRuleEvaluator };
