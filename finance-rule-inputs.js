function createFinanceRuleEvaluator(tables) {
  function readYen(value) {
    const digits = value.trim().normalize("NFKC");
    return /^\d{1,18}$/u.test(digits) ? BigInt(digits) : null;
  }

  function compareAmounts({ estimate, limit }) {
    const estimatedYen = readYen(estimate);
    const limitYen = readYen(limit);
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

  function assessCarryover(facts) {
    return {
      carryAuthorization: carryResult("carryAuthorization", facts, ["expectedUnspent", "budgetAuthorization"]),
      accidentCarry: carryResult("accidentCarry", facts, ["commitment", "unavoidable", "unfinishedBecauseOfAccident"]),
    };
  }

  function findRulesForDate(versions, rule, date) {
    if (!/^\d{4}-\d{2}-\d{2}$/u.test(date)) return null;
    const parsed = new Date(`${date}T00:00:00Z`);
    if (Number.isNaN(parsed.valueOf()) || parsed.toISOString().slice(0, 10) !== date) return null;
    return versions.find(({ from, through }) => from <= date && date <= through)?.rules[rule] ?? null;
  }

  function assessContract({ estimate, limit, category, authority }, legalRules) {
    const ceiling = legalRules.ceilings[category]?.[authority];
    if (typeof ceiling !== "string") return { ceiling: null, error: "classification" };
    const comparison = compareAmounts({ estimate, limit });
    if (comparison.missing.length) return { ceiling, ...comparison };
    if (compareAmounts({ estimate: limit, limit: ceiling }).order === "gt") {
      return { ceiling, error: "ceiling-conflict" };
    }
    return { ceiling, ...comparison };
  }

  return { compareAmounts, assessContract, assessCarryover, findRulesForDate };
}

if (typeof module !== "undefined") module.exports = { createFinanceRuleEvaluator };
