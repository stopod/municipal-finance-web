const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const { readFileSync, writeFileSync } = require("node:fs");
const { resolve } = require("node:path");

const act = "322AC0000000067";
const order = "322CO0000000016";
const reviewedPeriods = [
  ["2025-03-31", "2025-03-31", "20250301_505AC0000000084", "20250328_507CO0000000094"],
  ["2025-04-01", "2025-04-01", "20250401_507AC0000000014", "20250401_507CO0000000153"],
  ["2026-12-03", "2026-12-12", "20261203_508AC0000000027", "20261001_508CO0000000274"],
];
function operatingDocumentsReference(paragraph) {
  const historical = ["20250328_507CO0000000094", "20250401_507CO0000000153"];
  const historicalReferences = Object.fromEntries(historical.map((revision) => [
    `${order}_${revision}`, ["173_5", `第173条の5第${paragraph}項`],
  ]));
  return [order, "173_6", paragraph, null, `第173条の6第${paragraph}項`, false, historicalReferences];
}

const dependencies = {
  "public-facility-ordinance": [[act, "244", "1", null, "第244条第1項"], [act, "244_2", "1", null, "第244条の2第1項"]],
  "public-facility-use-appeal": ["1", "2", "3", "4"].map((p) => [act, "244_4", p, null, `第244条の4第${p}項`]),
  "public-facility-access": ["2", "3"].map((p) => [act, "244", p, null, `第244条第${p}項`]),
  "cross-boundary-public-facility": ["1", "2", "3"].map((p) => [act, "244_3", p, null, `第244条の3第${p}項`]),
  "important-facility-consent": [[act, "244_2", "2", null, "第244条の2第2項"]],
  "facility-manager-supervision": [[act, "244_2", "10", null, "第244条の2第10項"]],
  "facility-manager-revocation": [
    [act, "244_2", "10", null, "第244条の2第10項"], [act, "244_2", "11", null, "第244条の2第11項"],
  ],
  "facility-manager-designation": ["3", "4", "5", "6"].map((p) => [act, "244_2", p, null, `第244条の2第${p}項`]),
  "facility-manager-report": [[act, "244_2", "7", null, "第244条の2第7項"]],
  "facility-manager-fees": ["8", "9"].map((p) => [act, "244_2", p, null, `第244条の2第${p}項`]),
  "external-audit-supported-entities": [
    [act, "252_37", "4", null, "第252条の37第4項"], [act, "199", "7", null, "第199条第7項"],
    ...["1", "2", "3"].map((p) => [order, "140_7", p, null, `第140条の7第${p}項`]),
  ],
  "external-audit-inquiry": [
    [act, "252_38", "1", null, "第252条の38第1項"], [act, "252_38", "5", null, "第252条の38第5項"],
    [order, "174_49_29", "1", null, "第174条の49の29"],
  ],
  "comprehensive-external-audit-report": [
    [act, "252_37", "1", null, "第252条の37第1項"], [act, "252_37", "3", null, "第252条の37第3項"],
    [act, "252_37", "5", null, "第252条の37第5項"], [act, "252_36", "7", null, "第252条の36第7項"],
  ],
  "comprehensive-external-audit-publication": [
    [act, "252_37", "5", null, "第252条の37第5項"], [act, "252_38", "3", null, "第252条の38第3項"],
    [act, "252_38", "6", null, "第252条の38第6項"],
  ],
  "comprehensive-external-audit-document": [
    [act, "252_36", "5", null, "第252条の36第5項・各号", true],
    [act, "252_36", "7", null, "第252条の36第7項"],
    [order, "174_49_24", "1", null, "第174条の49の24"], [order, "174_49_27", "1", null, "第174条の49の27"],
  ],
  "comprehensive-external-audit-notice": [
    [act, "252_36", "6", null, "第252条の36第6項"],
    [act, "252_36", "5", "1", "第252条の36第5項第1号"], [act, "252_36", "5", "2", "第252条の36第5項第2号"],
    [order, "174_49_28", "1", null, "第174条の49の28・各号", true],
  ],
  "comprehensive-external-audit-contract": [
    [act, "252_36", "1", null, "第252条の36第1項・各号", true],
    ...["2", "3", "4"].map((p) => [act, "252_36", p, null, `第252条の36第${p}項`]),
    [order, "174_49_26", "1", null, "第174条の49の26"],
  ],
  "quote-local": [
    [act, "234", "2", null, "第234条第2項（随意契約の参考）"],
    [order, "167_2", "1", "1", "第167条の2第1項第1号（少額随意契約の参考）"],
  ],
  "specific-revenue-local-tax": [
    [act, "243", "1", null, "第243条"],
    [act, "243_2_7", "1", null, "第243条の2の7第1項"],
    [act, "243_2_7", "2", null, "第243条の2の7第2項・各号", true],
    [order, "173_4", "1", null, "第173条の4第1項・各号", true],
  ],
  "audit-deadline": [[act, "242", "2", null, "第242条第2項"]],
  "public-debt-limitation-period": ["1", "2", "3", "4"].map((p) => [act, "236", p, null, `第236条第${p}項`]),
  "municipal-property": [
    [act, "237", "1", null, "第237条第1項"], [act, "238", "1", null, "第238条第1項・各号", true],
    [act, "238", "3", null, "第238条第3項"], [act, "238", "4", null, "第238条第4項"],
  ],
  "public-property": [
    [act, "238_4", "1", null, "第238条の4第1項"], [act, "238_4", "2", null, "第238条の4第2項・各号", true],
    [act, "238_4", "3", null, "第238条の4第3項"], [act, "238_4", "4", null, "第238条の4第4項"],
    [act, "238_4", "6", null, "第238条の4第6項"],
  ],
  "funds-private-restriction": [[act, "243", "1", null, "第243条"], [act, "243_2", "1", null, "第243条の2第1項"]],
  "prefectural-audit-secretariat": ["1", "2", "3", "4"].map((p) => [act, "200", p, null, `第200条第${p}項`]),
  "bid-criterion-expert-opinion": [
    [order, "167_10_2", "4", null, "第167条の10の2第4項"],
    [order, "167_10_2", "5", null, "第167条の10の2第5項"],
  ],
  "budget-detail-attachments": [
    [act, "211", "2", null, "第211条第2項"],
    [order, "144", "1", "1", "第144条第1項第1号"],
    [order, "144", "2", null, "第144条第2項"],
  ],
  "contribution-benefit-limit": [
    [act, "224", "1", null, "第224条"], [act, "228", "1", null, "第228条第1項"],
    [order, "153", "1", null, "第153条"],
  ],
  "facility-fee": [
    [act, "225", "1", null, "第225条"], [act, "228", "1", null, "第228条第1項"],
    [act, "238_4", "7", null, "第238条の4第7項"],
  ],
  "service-fee": [[act, "227", "1", null, "第227条"], [act, "228", "1", null, "第228条第1項"]],
  "fiscal-year-calendar": [[act, "208", "1", null, "第208条第1項"]],
  "two-year-travel-expenses": [[order, "143", "2", null, "第143条第2項"], [act, "208", "1", null, "第208条第1項"]],
  "advance-contract-payment": [
    [act, "232_5", "2", null, "第232条の5第2項"],
    [order, "163", "1", null, "第163条本文"],
    [order, "163", "1", "3", "第163条第3号"],
  ],
  "reserve-special": [[act, "217", "1", null, "第217条第1項"], [act, "217", "2", null, "第217条第2項"]],
  "supplementary-budget": [[act, "218", "1", null, "第218条第1項"], [order, "148", "1", null, "第148条"]],
  "special-account-flexible-expense": [[act, "218", "4", null, "第218条第4項"], [order, "149", "1", null, "第149条"]],
  "designated-bank-resolution": [
    [act, "235", "1", null, "第235条第1項"], [act, "235", "2", null, "第235条第2項"],
    [order, "168", "1", null, "第168条第1項"], [order, "168", "2", null, "第168条第2項"],
  ],
  "agent-bank-prior-opinion": [
    [order, "168", "3", null, "第168条第3項"], [order, "168", "4", null, "第168条第4項"],
    [order, "168", "7", null, "第168条第7項"],
  ],
  "public-agent-ledger": [[act, "243_2_2", "1", null, "第243条の2の2第1項"]],
  "funds-remittance": [
    [act, "243_2_4", "4", null, "第243条の2の4第4項"],
    [act, "243_2_5", "3", null, "第243条の2の5第3項"],
    [order, "173_2", "2", null, "第173条の2第2項"],
  ],
  "funds-collection-notice": [
    [act, "243_2_5", "2", null, "第243条の2の5第2項"],
    [act, "231", "1", null, "第231条"],
  ],
  "funds-advance-to-agent": [
    [act, "243_2_6", "2", null, "第243条の2の6第2項"],
    [act, "243_2_6", "3", null, "第243条の2の6第3項"],
  ],
  "funds-outsourced-payments": [
    [act, "243_2_6", "1", null, "第243条の2の6第1項"],
    [order, "173_3", "1", null, "第173条の3第1項"],
    ...Array.from({ length: 15 }, (_, index) => [order, "161", "1", String(index + 1), `第161条第1項第${index + 1}号`]),
    [order, "161", "2", null, "第161条第2項"],
  ],
  "debt-authorization": [[act, "214", "1", null, "第214条"], [act, "234_3", "1", null, "第234条の3"]],
  shortfall: [[order, "166_2", "1", null, "第166条の2"], [act, "208", "1", null, "第208条第1項"]],
  "contract-instrument-effect": [[act, "234", "5", null, "第234条第5項"]],
  "contract-guarantee-nonperformance": [
    [act, "234_2", "2", null, "第234条の2第2項"],
    [order, "167_16", "2", null, "第167条の16第2項"],
    [order, "167_7", "2", null, "第167条の7第2項（準用）"],
  ],
  "contract-inspection": [
    [act, "234_2", "1", null, "第234条の2第1項"],
    [order, "167_15", "1", null, "第167条の15第1項"],
    [order, "167_15", "2", null, "第167条の15第2項"],
  ],
  "partial-inspection-omission": [
    [act, "234_2", "1", null, "第234条の2第1項"],
    [order, "167_15", "3", null, "第167条の15第3項"],
  ],
  "contract-inspection-outsourcing": [
    [act, "234_2", "1", null, "第234条の2第1項"],
    [order, "167_15", "4", null, "第167条の15第4項"],
  ],
  "long-contract": [
    [act, "214", "1", null, "第214条"],
    [act, "234_3", "1", null, "第234条の3"],
    [order, "167_17", "1", null, "第167条の17"],
  ],
  "debt-stop": [[order, "171_5", "1", null, "第171条の5・各号", true]],
  "debt-extension": [
    [order, "171_6", "1", null, "第171条の6第1項・各号", true],
    [order, "171_6", "2", null, "第171条の6第2項"],
  ],
  "debt-waiver": [
    [order, "171_7", "1", null, "第171条の7第1項"], [order, "171_7", "3", null, "第171条の7第3項"],
    [order, "171_6", "1", "1", "第171条の6第1項第1号"],
  ],
  "relent-debt-waiver": [
    [order, "171_7", "1", null, "第171条の7第1項（準用）"], [order, "171_7", "2", null, "第171条の7第2項"],
    [order, "171_7", "3", null, "第171条の7第3項"], [order, "171_6", "1", "5", "第171条の6第1項第5号"],
  ],
  "discount-property": [
    [act, "237", "2", null, "第237条第2項"],
    [act, "238_4", "1", null, "第238条の4第1項"],
    [act, "96", "1", "6", "第96条第1項第6号"],
  ],
  "cash-keeping": [[order, "168_6", "1", null, "第168条の6"]],
  "ordinary-property-deferred-payment": [
    [order, "169_7", "1", null, "第169条の7第1項"],
    [order, "169_7", "2", null, "第169条の7第2項・各号", true],
    [order, "169_7", "3", null, "第169条の7第3項"],
  ],
  "ordinary-property-securities-trust": [
    [act, "238_5", "3", null, "第238条の5第3項"],
    [order, "169_6", "2", null, "第169条の6第2項"],
    [act, "238", "1", "6", "第238条第1項第6号"],
  ],
  "continuing-expense-settlement": [
    [order, "145", "2", null, "第145条第2項"],
    [act, "220", "3", null, "第220条第3項"],
    [act, "233", "5", null, "第233条第5項"],
  ],
  "fund-operation-report": [
    [act, "241", "1", null, "第241条第1項"],
    [act, "241", "5", null, "第241条第5項"],
    [act, "233", "5", null, "第233条第5項"],
  ],
  surplus: [[act, "233_2", "1", null, "第233条の2"]],
  "revenue-appeal-authority": ["1", "2", "3", "4", "5"].map((paragraph) =>
    [act, "229", paragraph, null, `第229条第${paragraph}項`]),
  "annual-budget-submission-deadline": [
    [act, "211", "1", null, "第211条第1項"],
    [act, "208", "1", null, "第208条第1項"],
  ],
  "nominated-bid-guarantee": [
    [order, "167_13", "1", null, "第167条の13"],
    [order, "167_7", "1", null, "第167条の7第1項（準用）"],
    [order, "167_7", "2", null, "第167条の7第2項（準用）"],
  ],
  "winning-bid-guarantee-forfeiture": [
    [act, "234", "4", null, "第234条第4項"],
    [order, "167_7", "2", null, "第167条の7第2項"],
  ],
  "open-bid-guarantee": [[order, "167_7", "1", null, "第167条の7第1項"], [order, "167_7", "2", null, "第167条の7第2項"]],
  "contract-guarantee": [
    [order, "167_16", "1", null, "第167条の16第1項"], [order, "167_16", "2", null, "第167条の16第2項"],
    [order, "167_7", "2", null, "第167条の7第2項（準用）"],
  ],
  "remote-creditor-notice": [[order, "165", "1", null, "第165条第1項"]],
  "late-remote-payment": [
    [order, "165", "1", null, "第165条第1項"],
    [order, "165", "2", null, "第165条第2項"],
  ],
  "bank-transfer-expenditure": [[order, "165_2", "1", null, "第165条の2"]],
  "administrative-property-use-appeal": [
    [act, "238_7", "1", null, "第238条の7第1項"],
    [act, "238_7", "2", null, "第238条の7第2項"],
    [act, "238_7", "3", null, "第238条の7第3項"],
    [act, "238_7", "4", null, "第238条の7第4項"],
  ],
  "ordinary-property-designated-use-termination": [[act, "238_5", "6", null, "第238条の5第6項"], [act, "238_5", "7", null, "第238条の5第7項"], [act, "238_5", "8", null, "第238条の5第8項"]],
  "customary-property-use-council-resolution": [[act, "238_6", "1", null, "第238条の6第1項"], [act, "238_6", "2", null, "第238条の6第2項"]],
  "public-property-prior-consultation": [[act, "238_2", "2", null, "第238条の2第2項"]],
  "administrative-property-discontinued-use-handover": [[act, "238_2", "3", null, "第238条の2第3項"]],
  "property-lease-public-need-and-compensation": [
    [act, "238_5", "4", null, "第238条の5第4項"],
    [act, "238_5", "5", null, "第238条の5第5項"],
    [act, "238_4", "5", null, "第238条の4第5項"],
  ],
  "administrative-land-superficies": [
    [act, "238_4", "2", null, "第238条の4第2項本文"],
    [act, "238_4", "2", "5", "第238条の4第2項第5号"],
    [order, "169_4", "1", null, "第169条の4第1項・各号", true],
    [order, "169_4", "2", null, "第169条の4第2項・各号", true],
  ],
  "administrative-land-easement": [
    [act, "238_4", "2", null, "第238条の4第2項本文"],
    [act, "238_4", "2", "6", "第238条の4第2項第6号"],
    [order, "169_5", "1", null, "第169条の5第1項"],
    [order, "169_5", "2", null, "第169条の5第2項"],
  ],
  "administrative-land-transfer-of-facility": [
    [act, "238_4", "2", "2", "第238条の4第2項第2号"],
    [act, "238_4", "3", null, "第238条の4第3項"],
    [act, "238_4", "4", null, "第238条の4第4項"],
  ],
  "administrative-property-permit-revocation": [
    [act, "238_4", "7", null, "第238条の4第7項"],
    [act, "238_4", "9", null, "第238条の4第9項"],
  ],
  "administrative-land-permanent-structure-lease": [
    [act, "238_4", "2", null, "第238条の4第2項本文"],
    [act, "238_4", "2", "1", "第238条の4第2項第1号"],
    [order, "169", "1", null, "第169条"],
  ],
  "administrative-land-shared-building-lease": [
    [act, "238_4", "2", null, "第238条の4第2項本文"],
    [act, "238_4", "2", "2", "第238条の4第2項第2号"],
    [order, "169_2", "1", null, "第169条の2・各号", true],
  ],
  "administrative-land-adjacent-shared-building-lease": [
    [act, "238_4", "2", null, "第238条の4第2項本文"],
    [act, "238_4", "2", "3", "第238条の4第2項第3号"],
  ],
  "administrative-building-surplus-space-lease": [
    [act, "238_4", "2", null, "第238条の4第2項本文"],
    [act, "238_4", "2", "4", "第238条の4第2項第4号"],
    [order, "169_3", "1", null, "第169条の3"],
  ],
  "goods-officer-transfer-exception": [
    [act, "239", "2", null, "第239条第2項"],
    [order, "170_2", "1", null, "第170条の2・各号", true],
  ],
  "goods-issue-chief-notice": [
    [order, "170_3", "1", null, "第170条の3"],
    [order, "168_7", "2", null, "第168条の7第2項"],
  ],
  "cash-advance-expense-eligibility": [
    [act, "232_5", "2", null, "第232条の5第2項"],
    [order, "161", "1", null, "第161条第1項・各号", true],
  ],
  "cash-advance-for-revenue-refund": [
    [order, "161", "1", null, "第161条第1項"],
    [order, "161", "2", null, "第161条第2項"],
  ],
  "offset-payment-expenses-and-receipts": [
    [act, "232_5", "2", null, "第232条の5第2項"],
    [order, "164", "1", null, "第164条・各号", true],
  ],
  "designated-bank-payment-instruments": [
    [act, "232_6", "1", null, "第232条の6第1項"],
    [order, "165_3", "5", null, "第165条の3第5項"],
  ],
  "check-issue-details-and-notice": [
    [act, "232_6", "1", null, "第232条の6第1項"],
    [order, "165_3", "1", null, "第165条の3第1項"],
    [order, "165_3", "2", null, "第165条の3第2項"],
    [order, "165_3", "4", null, "第165条の3第4項"],
  ],
  "staff-payroll-check-restriction": [
    [act, "232_6", "1", null, "第232条の6第1項"],
    [order, "165_3", "3", null, "第165条の3第3項"],
  ],
  "designated-bank-check-presentation": [
    [act, "232_6", "1", null, "第232条の6第1項"],
    [act, "232_6", "2", null, "第232条の6第2項"],
  ],
  "issued-check-carry-and-revenue": [
    [order, "165_5", "1", null, "第165条の5第1項"],
    [order, "165_5", "2", null, "第165条の5第2項"],
  ],
  "remote-payment-cancellation": [
    [order, "165", "1", null, "第165条第1項"],
    [order, "165_5", "3", null, "第165条の5第3項"],
  ],
  "check-redemption-request": [[order, "165_4", "1", null, "第165条の4"]],
  "estimated-payment-expense-eligibility": [
    [act, "232_5", "2", null, "第232条の5第2項"],
    [order, "162", "1", null, "第162条・各号", true],
  ],
  "advance-payment-expense-eligibility": [
    [act, "232_5", "2", null, "第232条の5第2項"],
    [order, "163", "1", null, "第163条・各号", true],
  ],
  "expenditure-commitment-compliance": [[act, "232_3", "1", null, "第232条の3"]],
  "expenditure-before-payment-review": [
    [act, "232_4", "1", null, "第232条の4第1項"],
    [act, "232_4", "2", null, "第232条の4第2項"],
  ],
  "expenditure-order-debt-timing": [
    [act, "232_4", "1", null, "第232条の4第1項"],
    [order, "160_2", "1", null, "第160条の2・各号", true],
  ],
  "settlement-auditor-review-and-opinion": [
    [act, "233", "1", null, "第233条第1項"],
    [act, "233", "2", null, "第233条第2項"],
    [act, "233", "3", null, "第233条第3項"],
    [act, "233", "4", null, "第233条第4項"],
    [order, "166", "2", null, "第166条第2項"],
  ],
  "settlement-recognition-timing": [
    [act, "233", "2", null, "第233条第2項"],
    [act, "233", "3", null, "第233条第3項"],
  ],
  "settlement-submission-to-chief": [
    [act, "233", "1", null, "第233条第1項"],
    [order, "166", "1", null, "第166条第1項"],
    [order, "166", "2", null, "第166条第2項"],
    [order, "166", "3", null, "第166条第3項"],
  ],
  "settlement-submission-to-assembly": [
    [act, "233", "3", null, "第233条第3項"],
    [act, "233", "5", null, "第233条第5項"],
    [order, "166", "2", null, "第166条第2項"],
  ],
  "settlement-rejection-measures-disclosure": [[act, "233", "7", null, "第233条第7項"]],
  "discretionary-contract-welfare-goods": [
    [act, "234", "2", null, "第234条第2項"],
    [order, "167_2", "1", "3", "第167条の2第1項第3号"],
  ],
  "discretionary-contract-welfare-services": [
    [act, "234", "2", null, "第234条第2項"],
    [order, "167_2", "1", "3", "第167条の2第1項第3号"],
  ],
  "discretionary-contract-family-or-training-services": [
    [act, "234", "2", null, "第234条第2項"],
    [order, "167_2", "1", "3", "第167条の2第1項第3号"],
  ],
  "discretionary-contract-innovative-offerings": [
    [act, "234", "2", null, "第234条第2項"],
    [order, "167_2", "1", "4", "第167条の2第1項第4号"],
  ],
  "discretionary-contract-unsuitable-competition": [
    [act, "234", "2", null, "第234条第2項"],
    [order, "167_2", "1", "2", "第167条の2第1項第2号"],
  ],
  "discretionary-contract-urgency": [
    [act, "234", "2", null, "第234条第2項"],
    [order, "167_2", "1", "5", "第167条の2第1項第5号"],
  ],
  "discretionary-contract-disadvantage": [
    [act, "234", "2", null, "第234条第2項"],
    [order, "167_2", "1", "6", "第167条の2第1項第6号"],
  ],
  "discretionary-contract-favorable-price": [
    [act, "234", "2", null, "第234条第2項"],
    [order, "167_2", "1", "7", "第167条の2第1項第7号"],
  ],
  "discretionary-contract-bid-procedure-split": [
    [order, "167_2", "2", null, "第167条の2第2項"],
    [order, "167_2", "3", null, "第167条の2第3項"],
    [order, "167_2", "4", null, "第167条の2第4項"],
  ],
  "discretionary-contract-no-bid-terms": [
    [act, "234", "2", null, "第234条第2項"],
    [order, "167_2", "1", "8", "第167条の2第1項第8号"],
    [order, "167_2", "2", null, "第167条の2第2項"],
  ],
  "discretionary-contract-award-declined-terms": [
    [act, "234", "2", null, "第234条第2項"],
    [order, "167_2", "1", "9", "第167条の2第1項第9号"],
    [order, "167_2", "3", null, "第167条の2第3項"],
  ],
  "contract-amount": [
    [act, "234", "2", null, "第234条第2項"],
    [order, "167_2", "1", "1", "第167条の2第1項第1号"],
    [order, null, null, null, "別表第五"],
  ],
  "budget-carryover": [
    [act, "213", "1", null, "第213条第1項"],
    [act, "220", "3", null, "第220条第3項"],
    [order, "150", "3", null, "第150条第3項"],
    [order, "146", "2", null, "第146条第2項"],
  ],
  "account-closing": [
    [act, "208", "1", null, "第208条第1項"],
    [act, "235_5", "1", null, "第235条の5第1項"],
  ],
  "after-close": [
    [act, "208", "1", null, "第208条第1項"],
    [act, "235_5", "1", null, "第235条の5"],
    [order, "160", "1", null, "第160条"],
    [order, "165_7", "1", null, "第165条の7"],
  ],
  "expense-refund": [
    [order, "159", "1", null, "第159条"],
    [order, "160", "1", null, "第160条"],
  ],
  "revenue-refund": [
    [order, "165_6", "1", null, "第165条の6"],
    [order, "165_7", "1", null, "第165条の7"],
  ],
  "goods-sale": [[order, "170_4", "1", null, "第170条の4第1項"]],
  "special-account-creation": [[act, "209", "2", null, "第209条第2項"]],
  "gross-budget": [[act, "210", "1", null, "第210条"]],
  "continuing-expenses": [[act, "212", "1", null, "第212条第1項"]],
  "debt-budget-terms": [
    [act, "230", "1", null, "第230条第1項"],
    [act, "230", "2", null, "第230条第2項"],
  ],
  "post-year-budget-amendment": [
    [act, "208", "1", null, "第208条第1項"],
    [order, "148", "1", null, "第148条"],
  ],
  "reserve-rejected": [[act, "217", "2", null, "第217条第2項"]],
  "property-chief-oversight": [[act, "238_2", "1", null, "第238条の2第1項"]],
  "fund": [[act, "241", "1", null, "第241条第1項"]],
  "public-subsidy": [[act, "232_2", "1", null, "第232条の2"]],
  "ordinary-property-before-delivery": [
    [order, "169_7", "1", null, "第169条の7第1項"],
    [order, "169_7", "2", null, "第169条の7第2項・各号", true],
    [order, "169_7", "3", null, "第169条の7第3項"],
  ],
  "new-cost-ordinance-introduction": [[act, "222", "1", null, "第222条第1項"]],
  "approved-budget-accounting-notice": [
    [order, "151", "1", null, "第151条"],
    [act, "220", "2", null, "第220条第2項"],
  ],
  "revenue-payment-securities-value": [
    [order, "156", "1", null, "第156条第1項・各号", true],
    [order, "156", "2", null, "第156条第2項"],
  ],
  "revenue-collection-fee-offset": [
    [order, "164", "1", null, "第164条第1項"],
    [order, "164", "1", "4", "第164条第1項第4号"],
  ],
  "bank-transfer-revenue": [[order, "155", "1", null, "第155条第1項"]],
  "travel-estimated-payment": [
    [order, "162", "1", null, "第162条第1項"],
    [order, "162", "1", "1", "第162条第1項第1号"],
  ],
  "other-municipality-advance": [
    [order, "161", "3", null, "第161条第3項"],
    [order, "161", "1", null, "第161条第1項・各号", true],
    [order, "161", "2", null, "第161条第2項"],
  ],
  "cash-inspection": [[act, "235_2", "1", null, "第235条の2第1項"]],
  "limitation-renewal": [[act, "236", "4", null, "第236条第4項"]],
  "debt-demand": [
    [act, "240", "2", null, "第240条第2項"],
    [act, "231_3", "1", null, "第231条の3第1項"],
    [order, "171", "1", null, "第171条"],
  ],
  "receivable-bankruptcy-filing": [[order, "171_4", "1", null, "第171条の4第1項"]],
  "audit-request-by-executive": [[act, "199", "6", null, "第199条第6項"]],
  "audit-result-report": [[act, "199", "9", null, "第199条第9項"], [act, "199", "12", null, "第199条第12項"]],
  "audit-opinion-submission": [[act, "199", "10", null, "第199条第10項"]],
  "audit-opinion-publication": [[act, "199", "10", null, "第199条第10項"], [act, "199", "12", null, "第199条第12項"]],
  "audit-result-no-consensus": [[act, "199", "13", null, "第199条第13項"], [act, "199", "12", null, "第199条第12項"], [act, "199", "9", null, "第199条第9項"]],
  "audit-recommendation-eligibility": [[act, "199", "11", null, "第199条第11項"]],
  "audit-recommendation-decision": [[act, "199", "11", null, "第199条第11項"], [act, "199", "12", null, "第199条第12項"]],
  "discretionary-financial-audit": [[act, "199", "5", null, "第199条第5項"], [act, "199", "1", null, "第199条第1項"]],
  "administrative-audit-scope": [[act, "199", "2", null, "第199条第2項"],
    [order, "140_5", "1", null, "第140条の5第1項"], [order, "140_5", "2", null, "第140条の5第2項"],
    [order, "121_4", "1", null, "第121条の4第1項"], [order, "121_4", "2", null, "第121条の4第2項"]],
  "audit-administration-principles": [[act, "199", "3", null, "第199条第3項"],
    [act, "2", "14", null, "第2条第14項"], [act, "2", "15", null, "第2条第15項"]],
  "administrative-audit-timeliness": [[order, "140_6", "1", null, "第140条の6"], [act, "199", "3", null, "第199条第3項"]],
  "audit-request-for-records": [[act, "199", "8", null, "第199条第8項"]],
  "bank-inspection": [[order, "168_4", "1", null, "第168条の4第1項"]],
  "bank-inspection-report-request": [
    [order, "168_4", "1", null, "第168条の4第1項"],
    [order, "168_4", "3", null, "第168条の4第3項"],
  ],
  "corporation-oversight-by-investment": [
    [act, "221", "3", null, "第221条第3項"],
    [order, "152", "1", null, "第152条第1項・各号", true],
    [order, "152", "2", null, "第152条第2項"],
    [order, "152", "3", null, "第152条第3項"],
  ],
  "corporation-oversight-by-debt-assumption": [
    [act, "221", "3", null, "第221条第3項"],
    [order, "152", "4", null, "第152条第4項・各号", true],
  ],
  "real-estate-trust-oversight": [
    [act, "221", "2", null, "第221条第2項"],
    [act, "221", "3", null, "第221条第3項"],
    [order, "152", "5", null, "第152条第5項"],
  ],
  "budget-execution-internal-oversight": [[act, "221", "1", null, "第221条第1項"]],
  "budget-execution-external-oversight": [[act, "221", "2", null, "第221条第2項"]],
  "budget-appropriation-transfer": [
    [act, "220", "2", null, "第220条第2項"],
    [order, "151", "1", null, "第151条"],
  ],
  "new-cost-rule-enactment": [[act, "222", "2", null, "第222条第2項"]],
  "budget-execution-planning-and-allocation": [
    [act, "220", "1", null, "第220条第1項"],
    [order, "150", "1", null, "第150条第1項"],
    [order, "150", "1", "1", "第150条第1項第1号"],
    [order, "150", "1", "2", "第150条第1項第2号"],
    [order, "151", "1", null, "第151条"],
  ],
  "contribution-duplicate-tax-prohibition": [
    [act, "224", "1", null, "第224条"],
    [order, "153", "1", null, "第153条"],
  ],
  "revenue-payment-notice-obligation": [
    [act, "231", "1", null, "第231条"],
    [order, "154", "2", null, "第154条第2項"],
  ],
  "revenue-payment-notice-method": [
    [order, "154", "2", null, "第154条第2項"],
    [order, "154", "3", null, "第154条第3項"],
  ],
  "revenue-assessment-review": [
    [act, "231", "1", null, "第231条"],
    [order, "154", "1", null, "第154条第1項"],
  ],
  "revenue-security-refusal": [
    [order, "156", "1", "1", "第156条第1項第1号"],
    [order, "156", "2", null, "第156条第2項"],
  ],
  "revenue-security-nonpayment-notice": [
    [act, "231_2", "4", null, "第231条の2第4項"],
    [order, "156", "3", null, "第156条第3項"],
  ],
  "revenue-security-collection-entrustment": [
    [act, "231_2", "5", null, "第231条の2第5項"],
    [order, "156", "1", null, "第156条第1項・各号", true],
    [order, "157", "1", null, "第157条第1項"],
    [order, "157", "2", null, "第157条第2項"],
  ],
  "revenue-security-collection-reentrustment": [
    [act, "231_2", "5", null, "第231条の2第5項"],
    [order, "157", "3", null, "第157条第3項"],
  ],
  "designated-payment-provider-qualifications": [
    [act, "231_2_3", "1", null, "第231条の2の3第1項"],
    [act, "231_2_4", "1", null, "第231条の2の4"],
    [order, "158", "1", null, "第158条・各号", true],
  ],
  "designated-payment-provider-publication": [[act, "231_2_3", "2", null, "第231条の2の3第2項"]],
  "designated-payment-provider-change": [
    [act, "231_2_3", "3", null, "第231条の2の3第3項"],
    [act, "231_2_3", "4", null, "第231条の2の3第4項"],
  ],
  "designated-payment-remittance-and-deemed-date": [
    [act, "231_2_5", "1", null, "第231条の2の5第1項"],
    [act, "231_2_5", "3", null, "第231条の2の5第3項"],
  ],
  "designated-payment-receipt-report": [[act, "231_2_5", "2", null, "第231条の2の5第2項"]],
  "designated-payment-recordkeeping": [[act, "231_2_6", "1", null, "第231条の2の6第1項"]],
  "designated-payment-oversight-powers": [
    [act, "231_2_6", "2", null, "第231条の2の6第2項"],
    [act, "231_2_6", "3", null, "第231条の2の6第3項"],
    [act, "231_2_6", "5", null, "第231条の2の6第5項"],
  ],
  "designated-payment-inspector-identification": [
    [act, "231_2_6", "3", null, "第231条の2の6第3項"],
    [act, "231_2_6", "4", null, "第231条の2の6第4項"],
  ],
  "designated-payment-designation-cancellation": [
    [act, "231_2_7", "1", null, "第231条の2の7第1項・各号", true],
    [act, "231_2_7", "2", null, "第231条の2の7第2項"],
    [order, "158", "1", null, "第158条・各号", true],
  ],
  "real-estate-trust-operating-documents": [
    [act, "221", "3", null, "第221条第3項"],
    [order, "152", "5", null, "第152条第5項"],
    [act, "243_3", "3", null, "第243条の3第3項"],
    operatingDocumentsReference("2"),
  ],
  "corporation-operating-documents": [
    [act, "221", "3", null, "第221条第3項"],
    [order, "152", "1", null, "第152条第1項・各号", true],
    [order, "152", "2", null, "第152条第2項"],
    [order, "152", "3", null, "第152条第3項"],
    [order, "152", "4", null, "第152条第4項・各号", true],
    [act, "243_3", "2", null, "第243条の3第2項"],
    operatingDocumentsReference("1"),
  ],
  "bank-correction": [
    [order, "168_4", "1", null, "第168条の4第1項"],
    [order, "168_4", "2", null, "第168条の4第2項"],
  ],
  "debt-acceleration-notice": [
    [order, "171_3", "1", null, "第171条の3"],
    [order, "171_6", "1", null, "第171条の6第1項・各号", true],
  ],
  "receivable-enforcement-title": [
    [order, "171_2", "1", null, "第171条の2第1項"],
    [order, "171_2", "1", "2", "第171条の2第1項第2号"],
    [order, "171_5", "1", null, "第171条の5"],
    [order, "171_6", "1", null, "第171条の6第1項"],
  ],
  "staff-property-restriction": [
    [act, "238_3", "1", null, "第238条の3第1項"],
    [act, "238_3", "2", null, "第238条の3第2項"],
  ],
  "audit-recommendation-disclosure": [[act, "199", "11", null, "第199条第11項"]],
  "audit-report-measures-notice": [
    [act, "199", "14", null, "第199条第14項"],
    [act, "75", "3", null, "第75条第3項"],
    [act, "199", "9", null, "第199条第9項"],
  ],
  "audit-recommendation-response": [
    [act, "199", "15", null, "第199条第15項"],
    [act, "199", "11", null, "第199条第11項"],
  ],
  "fund-disposal-purpose": [[act, "241", "3", null, "第241条第3項"]],
  "appointed-bank-announcement": [[order, "168", "8", null, "第168条第8項"]],
  "settlement-public-summary": [[act, "233", "6", null, "第233条第6項"]],
  "withdraw-submitted-bid": [[order, "167_8", "3", null, "第167条の8第3項"]],
  "unrestored-bankrupt-bidder": [
    [order, "167_4", "1", null, "第167条の4第1項"],
    [order, "167_4", "1", "2", "第167条の4第1項第2号"],
  ],
  "tie-breaking-bid": [[order, "167_9", "1", null, "第167条の9"]],
  "second-bid-price-limit": [
    [order, "167_8", "1", null, "第167条の8第1項"],
    [order, "167_8", "4", null, "第167条の8第4項"],
    [order, "167_10", "2", null, "第167条の10第2項"],
  ],
  "minimum-price": [[order, "167_10", "2", null, "第167条の10第2項"]],
  "physical-bid-opening": [
    [order, "167_8", "1", null, "第167条の8第1項"],
    [order, "167_8", "2", null, "第167条の8第2項"],
  ],
  "electronic-bid-opening": [
    [order, "167_8", "1", null, "第167条の8第1項"],
    [order, "167_8", "2", null, "第167条の8第2項"],
  ],
  "public-bid-notice": [
    [order, "167_6", "1", null, "第167条の6第1項"],
    [order, "167_6", "2", null, "第167条の6第2項"],
  ],
  "nominated-bid-notice": [
    [order, "167_12", "1", null, "第167条の12第1項"],
    [order, "167_12", "2", null, "第167条の12第2項"],
    [order, "167_12", "3", null, "第167条の12第3項"],
    [order, "167_6", "2", null, "第167条の6第2項"],
  ],
  "bid-award-criteria": [
    [order, "167_10_2", "3", null, "第167条の10の2第3項"],
    [order, "167_10_2", "6", null, "第167条の10の2第6項"],
    [order, "167_6", "1", null, "第167条の6第1項"],
    [order, "167_6", "2", null, "第167条の6第2項"],
  ],
  "interim-budget-expiration": [[act, "218", "3", null, "第218条第3項"]],
  "interim-budget-preparation": [[act, "218", "2", null, "第218条第2項"]],
  "budget-publication": [
    [act, "219", "1", null, "第219条第1項"],
    [act, "219", "2", null, "第219条第2項"],
  ],
  "temporary-loan-terms": [
    [act, "235_3", "2", null, "第235条の3第2項"],
    [act, "235_3", "3", null, "第235条の3第3項"],
  ],
  "financial-status-publication": [[act, "243_3", "1", null, "第243条の3第1項"]],
  "regular-financial-audit": [
    [act, "199", "1", null, "第199条第1項"],
    [act, "199", "4", null, "第199条第4項"],
  ],
};

function loadCorpus(path) {
  const script = readFileSync(path, "utf8").trim();
  const prefix = "const lawCorpus = ";
  assert.ok(script.startsWith(prefix) && script.endsWith(";"), path);
  return JSON.parse(script.slice(prefix.length, -1));
}

function sourcesOf(corpus, references, strict) {
  return references.map(([id, currentArticle, paragraph, item, currentLabel, children, historicalReferences]) => {
    const law = corpus.laws.find((entry) => entry.id === id);
    assert.ok(law, id);
    const [article, label] = historicalReferences?.[law.revision] ?? [currentArticle, currentLabel];
    const units = law.units.filter((unit) => article
      ? unit.article === article && unit.paragraph === paragraph &&
        (children || ((unit.item ?? null) === item && !unit.subitem))
      : unit.table === label);
    assert.ok(!strict || (units.length && (!article || children || units.length === 1)), `参照条項を確認できません: ${label}`);
    return {
      reference: (article ? [id, article, paragraph, item].filter(Boolean) : [id, label]).join(":"),
      label: `${law.title} ${label}`,
      effective: law.effective, revision: law.revision, url: law.url,
      units: units.map(({ item, subitem, category, row, text }) => ({ item, subitem, category, row, text })),
    };
  });
}

function nationalCeilings(source) {
  const digits = "〇一二三四五六七八九";
  const categories = new Map();
  for (const { category, text } of source.units) {
    const number = /([一二三四五六七八九百十]+)万円$/u.exec(text)?.[1];
    assert.ok(number && category, text);
    let tenThousands = 0;
    let digit = 0;
    for (const character of number) {
      if (character === "百" || character === "十") {
        tenThousands += (digit || 1) * (character === "百" ? 100 : 10);
        digit = 0;
      } else digit = digits.indexOf(character);
    }
    const limits = categories.get(category) ?? {};
    const types = /都道府県及び指定都市/u.test(text) ? ["prefecture-or-designated"]
      : /^市町村/u.test(text) ? ["municipality"]
        : ["prefecture-or-designated", "municipality"];
    for (const type of types) {
      assert.ok(!Object.hasOwn(limits, type), category);
      limits[type] = String((tenThousands + digit) * 10000);
    }
    categories.set(category, limits);
  }
  assert.equal(categories.size, 6);
  assert.ok([...categories.values()].every((limits) => Object.keys(limits).length === 2));
  return Object.fromEntries(categories);
}

function rulesFrom(corpus, strict = true) {
  return Object.fromEntries(Object.entries(dependencies).map(([id, references]) => {
    const sources = sourcesOf(corpus, references, strict);
    if (id === "comprehensive-external-audit-notice") {
      return [id, { sources, requiresNoticeAddress: sources.at(-1).units.some(({ item, text }) =>
        item === "1" && text.includes("住所")) }];
    }
    if (id === "funds-private-restriction") {
      return [id, { sources, allowsLocalTaxAgency: sources[0].units.some(({ text }) => text.includes("地方税共同機構")) }];
    }
    if (id === "specific-revenue-local-tax") {
      return [id, { sources, hasSpecialCollection: sources[1].units.some(({ text }) =>
        text.includes("地方税共同機構") && text.includes("特定収納事務")) }];
    }
    if (id === "administrative-land-superficies") {
      return [id, { sources, includesRecognizedTowerProvider: sources[2].units.some(({ item, text }) =>
        item === "6" && text.includes("認定鉄塔等提供事業者")) }];
    }
    if (id === "estimated-payment-expense-eligibility" || id === "advance-payment-expense-eligibility") {
      const lastListedItem = id === "estimated-payment-expense-eligibility" ? 5 : 7;
      return [id, { sources, listedExpenses: sources[1].units.filter(({ item }) =>
        item && Number(item) <= lastListedItem).map(({ item, text }) => ({ item, text })) }];
    }
    if (["discretionary-contract-welfare-goods", "discretionary-contract-welfare-services"].includes(id)) {
      const source = sources.find(({ reference }) => reference === `${order}:167_2:1:3`);
      return [id, { sources, includesEmploymentSelection: source.units.some(({ text }) => text.includes("就労選択支援")) }];
    }
    if (id !== "contract-amount") return [id, { sources }];
    try {
      return [id, { sources, ceilings: nationalCeilings(sources.at(-1)) }];
    } catch (error) {
      if (strict) throw error;
      return [id, { sources, ceilings: null, ceilingParseError: error.message }];
    }
  }));
}

function fingerprints(rules) {
  return Object.fromEntries(Object.entries(rules).map(([id, { sources }]) => [
    id,
    createHash("sha256").update(JSON.stringify(sources.map(({ reference, units }) => [reference, units]))).digest("hex"),
  ]));
}

const [command, ...files] = process.argv.slice(2);
if (command === "compare") {
  assert.equal(files.length, 2, "compare <旧版コーパス> <新版コーパス>");
  const [oldCorpus, newCorpus] = files.map(loadCorpus);
  const oldRules = rulesFrom(oldCorpus, false);
  const newRules = rulesFrom(newCorpus, false);
  const benchmarks = ["benchmarks", "breadth-benchmarks", "comparison-benchmarks", "discovery-benchmarks",
    "coverage-benchmarks", "roadmap-benchmarks"].flatMap((name) => require(`../evaluation/${name}.cjs`));
  const changes = Object.entries(newRules).map(([rule, { sources }]) => ({
    rule,
    changedSources: sources.flatMap((source, i) => {
      const before = oldRules[rule].sources[i];
      const sameUnits = JSON.stringify(before.units) === JSON.stringify(source.units);
      const sameReference = before.reference === source.reference;
      return sameUnits && sameReference ? [] : [
        { label: source.label, before: before.revision, after: source.revision,
          ...(!sameReference && { beforeReference: before.reference, afterReference: source.reference }),
          status: !source.units.length ? "removed-or-moved" : !before.units.length ? "added" :
            sameUnits ? "renumbered" : "changed",
          searchTopics: [...new Set(benchmarks.filter(({ required }) => required?.some((reference) =>
            reference === source.reference || reference.startsWith(`${source.reference}:`))).map(({ id }) => id))].sort() },
      ];
    }),
  }));
  console.log(JSON.stringify({ before: oldCorpus.asOf, after: newCorpus.asOf, changes,
    ceilingBefore: oldRules["contract-amount"].ceilings,
    ceilingAfter: newRules["contract-amount"].ceilings,
    ceilingParseErrorBefore: oldRules["contract-amount"].ceilingParseError,
    ceilingParseErrorAfter: newRules["contract-amount"].ceilingParseError }, null, 2));
} else {
  assert.ok(["build", "check", "fingerprints"].includes(command), "build/check/fingerprints <改正前> <改正後> <現行> または compare");
  assert.equal(files.length, reviewedPeriods.length);
  function isCalendarDate(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/u.test(value)) return false;
    const date = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
  }
  const approved = command === "fingerprints" ? null : require("../evaluation/reviewed-rule-fingerprints.json");
  const actual = {};
  const versions = files.map((file, index) => {
    const corpus = loadCorpus(file);
    const [from, through, actSuffix, orderSuffix] = reviewedPeriods[index];
    assert.ok(isCalendarDate(from) && isCalendarDate(through) && from <= through, `不正な適用期間: ${from}〜${through}`);
    assert.ok(index === 0 || reviewedPeriods[index - 1][1] < from, `適用期間が重複または逆順です: ${from}〜${through}`);
    assert.equal(corpus.asOf, through);
    const revisions = { [act]: `${act}_${actSuffix}`, [order]: `${order}_${orderSuffix}` };
    for (const [id, revision] of Object.entries(revisions)) {
      const law = corpus.laws.find((entry) => entry.id === id);
      assert.equal(law?.revision, revision);
      assert.ok(isCalendarDate(law.effective) && law.effective <= from, `施行日前を含む適用期間: ${revision} / ${from}`);
    }
    const rules = rulesFrom(corpus);
    const hashes = fingerprints(rules);
    actual[through] = hashes;
    if (approved) {
      assert.ok(Object.hasOwn(approved, through), `根拠を確認していない適用版: ${through}`);
      for (const [id, hash] of Object.entries(hashes)) {
        assert.equal(hash, approved[through][id], `根拠本文の再確認が必要: ${through} / ${id}`);
      }
      assert.deepEqual(Object.keys(approved[through]).sort(), Object.keys(hashes).sort(), through);
    }
    for (const rule of Object.values(rules)) {
      if (rule.hasSpecialCollection === false) rule.sources = rule.sources.slice(0, 1);
      rule.sources = rule.sources.map(({ units, ...source }) => source);
    }
    return { from, through, rules };
  });
  if (!approved) {
    console.log(JSON.stringify(actual, null, 2));
    process.exit(0);
  }
  assert.deepEqual(Object.keys(approved).sort(), Object.keys(actual).sort(), "確認済み適用版の一覧が一致しません");
  const output = `// Generated from approved e-Gov snapshots by scripts/finance-rule-sources.cjs.\nconst financeRuleSources = ${JSON.stringify(versions, null, 2)};\n`;
  const destination = resolve(__dirname, "../content/finance-rule-sources.js");
  if (command === "build") writeFileSync(destination, output);
  else assert.equal(readFileSync(destination, "utf8").replaceAll("\r\n", "\n"), output);
  console.log(`Reviewed source periods: ${versions.length}.`);
}
