// Generated from the existing Subject/Financial calculation authority. No upload, account, Provider or separate formula authority.
// Source pins: [{"path":"functions/customer-projection/navigation-customer-projection.js","sha256":"93923db5807913a2746435a7f6af7b77b459b370dc176f94dfdfc826abbc7653"},{"path":"functions/customer-projection/projection-common.js","sha256":"368ffa2350f674388015733063a4f6097926e612231ae82d9786a4b946677aab"},{"path":"functions/financial/calculation-runtime/customer-finance-tools.js","sha256":"ed9a27fa166010475184aea7d2eefd3916195e0e95591664a5b5f37a4f16d8d4"},{"path":"functions/financial/calculation-runtime/rental-fact-metadata.js","sha256":"0434e264ea0bc3290c8e26dc3c01e1f7cd7b34ce9512e699283dc201cfc125c7"},{"path":"functions/financial/calculation-runtime/rental-metric-semantics-v2.js","sha256":"a74d6a5542c29abf00d459c95ed439673230e7b4c6dbf103fece9944c363a876"},{"path":"functions/financial/product-activation/business-manual-review-r5.js","sha256":"ca8ac99c25a711f6f5d50ea29743a3bcbb96546d2bb60011c89769446b82fbdd"},{"path":"functions/profile/subject-context-r1.js","sha256":"c2cd93d7d52805613c39555d360f4df3b7773d93b0c9f2c39738c28bfbee20e1"},{"path":"scripts/entries/business-local-calculation-r1.js","sha256":"26cd60f24d997baf98e6e92672788af7c971f646745b651f22134f69f034cca6"}]
// functions/profile/subject-context-r1.js
var SUBJECT_TYPES = Object.freeze(["PERSONAL", "FAMILY", "TEAM", "BUSINESS", "INSTITUTION", "COUNTRY"]);
var DIMENSIONS = Object.freeze(["identity", "expression", "relationships", "environment", "growth", "potential"]);
var SUBJECT_RELATIONSHIPS = Object.freeze(["BELONGS_TO_FAMILY", "PARTICIPATES_IN_TEAM", "WORKS_WITH_BUSINESS", "MANAGES_BUSINESS", "INTERACTS_WITH_INSTITUTION", "OPERATES_IN_COUNTRY", "OBSERVED_IN_WORLD_CONTEXT"]);
var DIMENSION_NAMES = Object.freeze({ identity: ["Identity", "\u8EAB\u4EFD"], expression: ["Expression", "\u8868\u8FBE"], relationships: ["Relationships", "\u5173\u7CFB"], environment: ["Environment", "\u73AF\u5883"], growth: ["Growth", "\u6210\u957F"], potential: ["Possibilities", "\u53EF\u80FD\u6027"] });
var issue = (code, status = 403) => Object.assign(new Error(code), { code, status });
var need = (v, c, s) => {
  if (!v) throw issue(c, s);
};
var safeText = (v) => typeof v === "string" ? v.slice(0, 2e3) : "";
var scopes = { PERSONAL: ["PERSONAL"], FAMILY: ["HOUSEHOLD"], TEAM: ["PROJECT"], BUSINESS: ["BUSINESS_OPERATIONS"], INSTITUTION: ["INSTITUTION_BUDGET"], COUNTRY: ["PUBLIC_FISCAL", "MACROECONOMIC"] };
function analyzeSubjectFinancial(type, input) {
  need(SUBJECT_TYPES.includes(type), "SUBJECT_TYPE_INVALID", 422);
  need(scopes[type].includes(input.scope), "FINANCIAL_SCOPE_MISMATCH", 422);
  need(Object.keys(input.metrics || {}).every((id) => FINANCIAL_SCOPE_METRICS[input.scope].includes(id)), "FINANCIAL_METRIC_SCOPE_MISMATCH", 422);
  need(/^[A-Z]{3}$/.test(input.currency || "") && input.period && input.accountingBasis && input.consolidationBoundary, "FINANCIAL_CONTEXT_REQUIRED", 422);
  const get = (id) => {
    const m = input.metrics?.[id];
    return m && Number.isSafeInteger(m.value) && Math.abs(m.value) <= 1e13 && m.sourceRef && m.unit === "CURRENCY_MINOR" && m.period === input.period && m.currency === input.currency ? m.value : null;
  };
  const derived = [];
  const difference = (id, a, b) => {
    const x = get(a), y = get(b);
    derived.push({ id, value: x === null || y === null ? null : x - y, unit: "CURRENCY_MINOR", state: x === null || y === null ? "MISSING_INPUT" : "CALCULATED", formulaVersion: "SUBJECT-FINANCIAL-R1", formula: a + " \u2212 " + b, inputRefs: [input.metrics?.[a]?.sourceRef, input.metrics?.[b]?.sourceRef].filter(Boolean) });
    return x === null || y === null ? null : x - y;
  };
  if (type === "BUSINESS") {
    const profit = difference("grossProfit", "revenue", "costOfSales"), revenue = get("revenue");
    derived.push({ id: "grossMargin", value: profit !== null && revenue > 0 ? profit / revenue : null, unit: "RATIO", state: profit !== null && revenue > 0 ? "CALCULATED" : "MISSING_OR_ZERO_DENOMINATOR", formulaVersion: "SUBJECT-FINANCIAL-R1", formula: "grossProfit / revenue", inputRefs: ["grossProfit", input.metrics?.revenue?.sourceRef].filter(Boolean) });
    difference("workingCapital", "currentAssets", "currentLiabilities");
  }
  if (type === "BUSINESS" && input.extensionVersion === "BUSINESS_EVIDENCE_R5") {
    const gp = derived.find((r) => r.id === "grossProfit").value, opex = get("operatingExpenses"), receivables = get("receivables"), inventory = get("inventory"), payables = get("payables");
    derived.push({ id: "calculatedOperatingResult", value: gp === null || opex === null ? null : gp - opex, unit: "CURRENCY_MINOR", state: gp === null || opex === null ? "MISSING_INPUT" : "CALCULATED", formulaVersion: "SUBJECT-FINANCIAL-R5", formula: "(revenue \u2212 costOfSales) \u2212 operatingExpenses", inputRefs: ["revenue", "costOfSales", "operatingExpenses"].map((k) => input.metrics?.[k]?.sourceRef).filter(Boolean) });
    derived.push({ id: "tradeWorkingCapital", value: [receivables, inventory, payables].some((v) => v === null) ? null : receivables + inventory - payables, unit: "CURRENCY_MINOR", state: [receivables, inventory, payables].some((v) => v === null) ? "MISSING_INPUT" : "CALCULATED", formulaVersion: "SUBJECT-FINANCIAL-R5", formula: "receivables + inventory \u2212 payables", inputRefs: ["receivables", "inventory", "payables"].map((k) => input.metrics?.[k]?.sourceRef).filter(Boolean) });
    difference("netAssets", "totalAssets", "totalLiabilities");
    difference("operatingCashProfitGap", "cashFlow", "netProfit");
  }
  if (type === "COUNTRY" && input.scope === "PUBLIC_FISCAL") difference("budgetBalance", "governmentRevenue", "governmentExpenditure");
  if (type === "TEAM" || type === "INSTITUTION") difference("budgetRemaining", "budget", "actualSpending");
  return { state: ["PERSONAL", "FAMILY"].includes(type) ? "EXISTING_FINANCIAL_AUTHORITY_REQUIRED" : "SCOPE_BOUND_OVERVIEW", scope: input.scope, currency: input.currency, period: input.period, accountingBasis: input.accountingBasis, consolidationBoundary: input.consolidationBoundary, metrics: Object.entries(input.metrics || {}).map(([id, m]) => ({ id, value: get(id), unit: m.unit, sourceRef: safeText(m.sourceRef), state: get(id) === null ? "MISSING_OR_INCOMPATIBLE" : "SOURCE_VALUE" })), derived, profitIsNotCash: true, governmentRevenueIsNotGDP: true, modelGeneratedFacts: false };
}
var FINANCIAL_SCOPE_METRICS = Object.freeze({
  PERSONAL: ["income", "expenses", "assets", "liabilities", "netWorth", "cashFlow", "emergencyReserve", "debtObligations", "insuranceCoverage", "investmentAllocation"],
  HOUSEHOLD: ["householdIncome", "sharedExpenses", "householdBudget", "sharedAssets", "sharedLiabilities", "educationBudget", "dependantCosts"],
  PROJECT: ["budget", "actualSpending", "costAllocation", "resourceBudget"],
  BUSINESS_OPERATIONS: ["revenue", "costOfSales", "grossProfit", "operatingExpenses", "operatingProfit", "netProfit", "receivables", "payables", "cashPosition", "currentAssets", "currentLiabilities", "cashFlow", "budget", "actualSpending", "inventory", "totalAssets", "totalLiabilities"],
  INSTITUTION_BUDGET: ["budget", "actualSpending", "funding", "grants", "restrictedFunds", "projectExpenditure"],
  PUBLIC_FISCAL: ["governmentRevenue", "governmentExpenditure", "publicDebt", "debtService", "budgetBalance"],
  MACROECONOMIC: ["GDP", "gdpGrowth", "inflation", "employment", "trade", "investment", "productivity", "currencyIndex"]
});

// functions/financial/calculation-runtime/rental-fact-metadata.js
var RENTAL_COST_FIELDS = Object.freeze(["id", "kind", "amount", "rentalUseRatio", "cashShareRatio", "label", "propertyRef", "category", "amountState", "currency", "period", "cashTiming", "actualForecast", "evidenceRef", "cashAllocationBasis", "taxAllocationBasis", "loanRef", "ownershipRef"]);
var RENTAL_CATEGORIES = Object.freeze(["OPERATING_OTHER", "FINANCING_INTEREST", "QUIT_RENT", "ASSESSMENT", "FIRE_INSURANCE", "MANAGEMENT", "SINKING_FUND", "REPAIR", "RENEWAL", "ADVERTISING", "CAPITAL"]);

// functions/financial/calculation-runtime/customer-finance-tools.js
var fail = (code) => {
  throw Object.assign(new Error(code), { code, status: 422 });
};
function decimal(v, name) {
  if (!["string", "number"].includes(typeof v) || String(v).length > 40 || !/^\d+(\.\d{1,8})?$/.test(String(v))) fail(`INVALID_${name}`);
  const [a, b = ""] = String(v).split(".");
  return { n: BigInt(a + b), d: 10n ** BigInt(b.length) };
}
var round = (n, d) => (n + d / 2n) / d;
function minor(v) {
  const { n, d } = decimal(v, "MONEY");
  return round(n * 100n, d);
}

// functions/financial/product-activation/business-manual-review-r5.js
var issue2 = (code) => {
  throw Object.assign(Error(code), { code, status: 422 });
};
var BUSINESS_MANUAL_METRICS = Object.freeze(["revenue", "costOfSales", "operatingExpenses", "netProfit", "cashFlow", "cashPosition", "receivables", "payables", "inventory", "totalAssets", "totalLiabilities"]);
var profileFields = ["registeredRegion", "operatingRegions", "stage", "industry", "businessModel", "riskSelfAssessment", "knownConstraints"];
var validDate = (v) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && Number.isFinite(Date.parse(v)) && new Date(v).toISOString().slice(0, 10) === v;
function reviewBusinessManualInput(body) {
  if (!body || Array.isArray(body) || Object.keys(body).some((k) => !["scope", "consent", "locale", "companyLabel", "currency", "periodStart", "periodEnd", "consolidationBoundary", "accountingBasis", "amountScale", "values", "businessProfile"].includes(k)) || body.scope !== "BUSINESS_OPERATIONS" || body.consent !== true) issue2("BUSINESS_MANUAL_FIELDS_INVALID");
  if (typeof body.companyLabel !== "string" || !body.companyLabel.trim() || body.companyLabel.length > 160 || !["MYR", "USD", "SGD", "GBP", "EUR", "AUD", "CNY", "HKD", "JPY"].includes(body.currency) || !validDate(body.periodStart) || !validDate(body.periodEnd) || body.periodStart > body.periodEnd || !["STANDALONE", "GROUP"].includes(body.consolidationBoundary) || typeof body.accountingBasis !== "string" || !body.accountingBasis.trim() || body.accountingBasis.length > 100 || ![1, 1e3, 1e6].includes(body.amountScale) || !body.values || Array.isArray(body.values) || Object.keys(body.values).some((k) => !BUSINESS_MANUAL_METRICS.includes(k))) issue2("BUSINESS_MANUAL_CONTEXT_REQUIRED");
  const period = body.periodStart + "/" + body.periodEnd, metrics = {};
  for (const key of BUSINESS_MANUAL_METRICS) {
    const raw = body.values[key];
    if (raw === "" || raw === void 0 || raw === null) continue;
    const text = String(raw);
    if (!/^-?\d{1,12}(?:\.\d{1,2})?$/.test(text) || text.startsWith("-") && !["netProfit", "cashFlow"].includes(key)) issue2("BUSINESS_MANUAL_AMOUNT_INVALID");
    const signed = text.startsWith("-"), absolute = signed ? text.slice(1) : text;
    let value = minor(absolute);
    if (body.currency === "JPY") {
      if (value % 100n !== 0n) issue2("BUSINESS_MANUAL_AMOUNT_INVALID");
      value /= 100n;
    }
    value *= BigInt(body.amountScale);
    if (signed) value = -value;
    if (value > 10000000000000n || value < -10000000000000n) issue2("BUSINESS_MANUAL_AMOUNT_LIMIT");
    metrics[key] = { value: Number(value), unit: "CURRENCY_MINOR", currency: body.currency, period, sourceRef: "CUSTOMER_DECLARATION:" + key };
  }
  if (!Object.keys(metrics).length) issue2("BUSINESS_MANUAL_AMOUNT_REQUIRED");
  const profile = body.businessProfile || {};
  if (typeof profile !== "object" || Array.isArray(profile) || Object.entries(profile).some(([k, v]) => !profileFields.includes(k) || typeof v !== "string" || v.length > 1e3)) issue2("BUSINESS_PROFILE_FIELDS_INVALID");
  const context = { scope: "BUSINESS_OPERATIONS", currency: body.currency, period, accountingBasis: body.accountingBasis, consolidationBoundary: body.consolidationBoundary, extensionVersion: "BUSINESS_EVIDENCE_R5", metrics };
  const assessment = { profile: Object.fromEntries(profileFields.map((k) => [k, profile[k]?.trim() || null])), missingProfileFields: profileFields.filter((k) => !profile[k]?.trim()), missingFinancialFields: BUSINESS_MANUAL_METRICS.filter((k) => !metrics[k]), selfAssessmentIsNotVerifiedRisk: true, knowledgeLinks: ["/books/reality-runtime/", "/subjects/business/", "/academy/", "/professional/"], membershipBudgetUsed: false, ocrCalls: 0, providerCalls: 0 };
  return { context: { companyLabel: body.companyLabel.trim(), periodStart: body.periodStart, periodEnd: body.periodEnd, currency: body.currency, accountingBasis: body.accountingBasis, consolidationBoundary: body.consolidationBoundary, amountScale: body.amountScale }, analysis: analyzeSubjectFinancial("BUSINESS", context), assessment, sourceKind: "CUSTOMER_MANUAL_DECLARATION", independentlyVerified: false, documentUploaded: false, persisted: false, providerCalls: 0, professionalAdviceCreated: false };
}
function compareBusinessManualReviews(previous, current, { sameEntityConfirmed = false } = {}) {
  const a = previous.context, b = current.context, reasons = [];
  if (!sameEntityConfirmed || a.companyLabel !== b.companyLabel) reasons.push("SAME_ENTITY_CONFIRMATION_REQUIRED");
  for (const key of ["currency", "accountingBasis", "consolidationBoundary"]) if (a[key] !== b[key]) reasons.push(key.toUpperCase() + "_MISMATCH");
  const days = (c) => (Date.parse(c.periodEnd) - Date.parse(c.periodStart)) / 864e5 + 1;
  if (days(a) !== days(b)) reasons.push("PERIOD_LENGTH_MISMATCH");
  if (!(a.periodEnd < b.periodStart || b.periodEnd < a.periodStart)) reasons.push("OVERLAPPING_PERIODS");
  else if (b.periodEnd < a.periodStart) reasons.push("REVERSED_PERIOD_ORDER");
  const values = (r) => new Map([...r.analysis.metrics, ...r.analysis.derived].map((m) => [m.id, m]));
  const pa = values(previous), cb = values(current), compatible = !reasons.length;
  return { compatible, reasons, sourceKind: "MANUAL_SELF_DECLARATION_NOT_VERIFIED_ENTITY", previous: a, current: b, rows: [.../* @__PURE__ */ new Set([...pa.keys(), ...cb.keys()])].map((id) => {
    const p = pa.get(id), c = cb.get(id), before = p?.value ?? null, after = c?.value ?? null, known = compatible && before !== null && after !== null;
    return { id, unit: p?.unit || c?.unit, before, after, difference: known ? after - before : null, relativeChange: known && before > 0 && p?.unit !== "RATIO" ? (after - before) / before : null };
  }), providerCalls: 0 };
}
export {
  compareBusinessManualReviews,
  reviewBusinessManualInput
};
