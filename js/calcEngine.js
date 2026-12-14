/**
 * Motor matemático puro de Headcount, Rescisão e Custo de Turnover.
 * ZERO dependência de DOM (executa tanto no navegador quanto via `node --test`).
 */

function toNonNegativeNumber(value, fallback = 0) {
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) return fallback;
  return num;
}

function clampNumber(value, min, max, fallback = min) {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

function clampInt(value, min, max, fallback = min) {
  return Math.round(clampNumber(value, min, max, fallback));
}

/**
 * Retorna a alíquota efetiva de encargos patronais CLT conforme o regime tributário.
 */
export function getEffectiveCltChargeRate(assumptions) {
  const taxRegime = assumptions?.taxRegime || 'LUCRO_REAL_PRESUMIDO';
  const rates = assumptions?.cltRates || {};
  const inssPatronal = toNonNegativeNumber(rates.inssPatronal, 0.20);
  const fgts = toNonNegativeNumber(rates.fgts, 0.08);
  const ratFap = toNonNegativeNumber(rates.ratFap, 0.02);
  const terceiros = toNonNegativeNumber(rates.terceiros, 0.058);

  if (taxRegime === 'SIMPLES_NACIONAL_I_II_III_V') {
    return fgts;
  }
  if (taxRegime === 'SIMPLES_NACIONAL_IV') {
    return inssPatronal + fgts + ratFap;
  }
  // LUCRO_REAL_PRESUMIDO (padrão)
  return inssPatronal + fgts + ratFap + terceiros;
}

/**
 * Calcula o custo mensal completo de um cargo (CLT, PJ ou ESTAGIO) em cascata.
 */
export function calculatePositionMonthlyCost(position, assumptions) {
  const regime = position?.regime || 'CLT';
  const grossSalary = toNonNegativeNumber(position?.grossSalary, 0);
  const benefits = position?.benefits || {};

  const vrVa = toNonNegativeNumber(benefits.vrVa, 0);
  const healthPlan = toNonNegativeNumber(benefits.healthPlan, 0);
  const vtMonthly = toNonNegativeNumber(benefits.vtMonthly, 0);
  const applyVtDiscount = Boolean(benefits.applyVtDiscount);
  const toolsAndEquip = toNonNegativeNumber(benefits.toolsAndEquip, 0);

  let prov13 = 0;
  let provVacation = 0;
  let provisions = 0;
  let provisionedBase = grossSalary;
  let chargeRate = 0;
  let payrollCharges = 0;
  let netVt = vtMonthly;
  let internInsurance = 0;

  if (regime === 'CLT') {
    prov13 = grossSalary / 12;
    provVacation = (grossSalary / 12) * (4 / 3);
    provisions = prov13 + provVacation;
    provisionedBase = grossSalary + provisions;
    chargeRate = getEffectiveCltChargeRate(assumptions);
    payrollCharges = provisionedBase * chargeRate;
    netVt = applyVtDiscount ? Math.max(0, vtMonthly - grossSalary * 0.06) : vtMonthly;
  } else if (regime === 'ESTAGIO') {
    prov13 = 0;
    provVacation = grossSalary / 12; // Recesso remunerado de 30 dias/ano, sem 1/3
    provisions = provVacation;
    provisionedBase = grossSalary + provisions;
    chargeRate = 0;
    payrollCharges = 0;
    netVt = vtMonthly; // Auxílio-transporte sem desconto de 6%
    internInsurance = toNonNegativeNumber(assumptions?.internInsuranceMonthly, 15);
  } else {
    // PJ
    prov13 = 0;
    provVacation = 0;
    provisions = 0;
    provisionedBase = grossSalary;
    chargeRate = 0;
    payrollCharges = 0;
    netVt = vtMonthly;
  }

  const totalBenefits = vrVa + healthPlan + netVt + toolsAndEquip + internInsurance;
  const totalMonthlyCost = provisionedBase + payrollCharges + totalBenefits;
  const multiplier = grossSalary > 0 ? totalMonthlyCost / grossSalary : 0;
  const laborMultiplier = grossSalary > 0 ? (provisionedBase + payrollCharges) / grossSalary : 0;

  return {
    regime,
    grossSalary,
    prov13,
    provVacation,
    provisions,
    provisionedBase,
    chargeRate,
    payrollCharges,
    netVt,
    internInsurance,
    totalBenefits,
    totalMonthlyCost,
    multiplier,
    laborMultiplier,
  };
}

/**
 * Calcula a projeção de 12 meses (pro-rata) e comparativo Cenário Atual vs. Simulado.
 */
export function calculateHeadcountProjection(positions, assumptions) {
  const safePositions = Array.isArray(positions) ? positions : [];
  const monthlySeries = new Array(12).fill(0);
  const baselineMonthlySeries = new Array(12).fill(0);
  const byDepartment = {};
  const byRegime = {};

  let totalAnnualCost = 0;
  let baselineAnnualCost = 0;
  let activeCount = 0;

  const items = safePositions.map((position) => {
    const startMonth = clampInt(position?.startMonth, 1, 12, 1);
    const endMonth = clampInt(position?.endMonth, startMonth, 12, 12);
    const active = Boolean(position?.active);
    const monthsInYear = endMonth - startMonth + 1;
    const monthly = calculatePositionMonthlyCost(position, assumptions);

    const baselineAnnualPosition = monthly.totalMonthlyCost * monthsInYear;
    const annualCostPosition = active ? baselineAnnualPosition : 0;

    baselineAnnualCost += baselineAnnualPosition;
    totalAnnualCost += annualCostPosition;

    if (active) {
      activeCount += 1;
    }

    for (let m = startMonth; m <= endMonth; m += 1) {
      baselineMonthlySeries[m - 1] += monthly.totalMonthlyCost;
      if (active) {
        monthlySeries[m - 1] += monthly.totalMonthlyCost;
      }
    }

    if (active) {
      const dept = position?.department || 'Outros';
      byDepartment[dept] = (byDepartment[dept] || 0) + annualCostPosition;
      byRegime[monthly.regime] = (byRegime[monthly.regime] || 0) + annualCostPosition;
    }

    return {
      position,
      startMonth,
      endMonth,
      active,
      activeMonths: active ? monthsInYear : 0,
      monthly,
      annualCostPosition,
      baselineAnnualPosition,
    };
  });

  const avgMonthlyCost = totalAnnualCost / 12;
  const baselineAvgMonthlyCost = baselineAnnualCost / 12;
  const peakMonthlyCost = monthlySeries.reduce((max, val) => (val > max ? val : max), 0);
  const scenarioDeltaAnnual = totalAnnualCost - baselineAnnualCost;
  const scenarioDeltaPercent = baselineAnnualCost > 0 ? scenarioDeltaAnnual / baselineAnnualCost : 0;

  return {
    items,
    monthlySeries,
    baselineMonthlySeries,
    totalAnnualCost,
    baselineAnnualCost,
    avgMonthlyCost,
    baselineAvgMonthlyCost,
    peakMonthlyCost,
    scenarioDeltaAnnual,
    scenarioDeltaPercent,
    activeCount,
    totalCount: safePositions.length,
    byDepartment,
    byRegime,
  };
}

/**
 * Calcula a rescisão separando Custo Econômico Incremental vs. Desembolso de Caixa.
 */
export function calculateTerminationCost(position, assumptions, terminationReason = 'SEM_JUSTA_CAUSA') {
  const monthly = calculatePositionMonthlyCost(position, assumptions);
  const regime = monthly.regime;
  const grossSalary = monthly.grossSalary;
  const tenureMonths = clampInt(position?.tenureMonths, 0, 1200, 0);

  const rates = assumptions?.cltRates || {};
  const fgts = toNonNegativeNumber(rates.fgts, 0.08);
  const fgtsPenaltyRate = toNonNegativeNumber(rates.fgtsPenaltyRate, 0.40);

  if (regime !== 'CLT' || terminationReason === 'PEDIDO_DEMISSAO') {
    const provisionedCash = regime === 'CLT' ? monthly.provisions * Math.min(tenureMonths, 6) : 0;
    return {
      terminationReason,
      noticeDays: 0,
      noticeCost: 0,
      estimatedFgtsBalance: 0,
      fgtsPenalty: 0,
      incrementalTerminationCost: 0,
      provisionedCashEstimate: provisionedCash,
      cashOutflowEstimate: provisionedCash,
    };
  }

  // Lei 12.506/2011: 30 dias + 3 dias por ano completo, teto absoluto de 90 dias
  const noticeDays = Math.min(90, 30 + Math.floor(tenureMonths / 12) * 3);
  const fullNoticeCost = (grossSalary / 30) * noticeDays * (43 / 36) * (1 + fgts);
  const estimatedFgtsBalance = monthly.provisionedBase * fgts * tenureMonths;

  let noticeCost = fullNoticeCost;
  let fgtsPenalty = estimatedFgtsBalance * fgtsPenaltyRate;

  if (terminationReason === 'ACORDO_CLT') {
    // Art. 484-A CLT: 50% do aviso prévio indenizado e 20% de multa sobre o FGTS
    noticeCost = fullNoticeCost * 0.5;
    fgtsPenalty = estimatedFgtsBalance * 0.20;
  }

  const incrementalTerminationCost = noticeCost + fgtsPenalty;
  const provisionedCashEstimate = monthly.provisions * Math.min(tenureMonths, 6);
  const cashOutflowEstimate = incrementalTerminationCost + provisionedCashEstimate;

  return {
    terminationReason,
    noticeDays,
    noticeCost,
    estimatedFgtsBalance,
    fgtsPenalty,
    incrementalTerminationCost,
    provisionedCashEstimate,
    cashOutflowEstimate,
  };
}

/**
 * Calcula o custo de substituição (Turnover Micro) de um cargo específico.
 */
export function calculateMicroTurnover(position, assumptions, terminationReason = 'SEM_JUSTA_CAUSA') {
  const monthly = calculatePositionMonthlyCost(position, assumptions);
  const termination = calculateTerminationCost(position, assumptions, terminationReason);
  const t = assumptions?.turnover || {};

  const recruitingMode =
    t.recruitingMode === 'PERCENT_ANNUAL' || t.recruitingMode === 'FIXED'
      ? t.recruitingMode
      : 'SALARY_MULTIPLE';
  const recruitingSalaryMultiple = toNonNegativeNumber(t.recruitingSalaryMultiple, 1.0);
  const recruitingFixedCost = toNonNegativeNumber(t.recruitingFixedCost, 2500);
  const recruitingPercentAnnual = toNonNegativeNumber(t.recruitingPercentAnnual, 0.15);
  const internalHours = toNonNegativeNumber(t.internalHours, 20);
  const internalHourRate = toNonNegativeNumber(t.internalHourRate, 120);
  const onboardingAndExams = toNonNegativeNumber(t.onboardingAndExams, 450);

  const rampUpMonths = toNonNegativeNumber(t.rampUpMonths, 3);
  const rampUpAvgEfficiency = clampNumber(t.rampUpAvgEfficiency, 0, 1, 0.50);
  const includeVacancyCost = Boolean(t.includeVacancyCost);
  const vacancyDays = toNonNegativeNumber(t.vacancyDays, 30);
  const vacancyImpactFactor = clampNumber(t.vacancyImpactFactor, 0, 1, 0.30);

  // Bloco 1 — Custo Direto (Caixa)
  const terminationCost = termination.incrementalTerminationCost;
  const annualPackageMonths = monthly.regime === 'CLT' ? 13.3333 : 12;
  let recruitingExternal = 0;
  if (recruitingMode === 'PERCENT_ANNUAL') {
    recruitingExternal = monthly.grossSalary * annualPackageMonths * recruitingPercentAnnual;
  } else if (recruitingMode === 'FIXED') {
    recruitingExternal = recruitingFixedCost;
  } else {
    // SALARY_MULTIPLE (padrão)
    recruitingExternal = monthly.grossSalary * recruitingSalaryMultiple;
  }
  const recruitingInternal = internalHours * internalHourRate;
  const directTurnoverCost =
    terminationCost + recruitingExternal + recruitingInternal + onboardingAndExams;

  // Bloco 2 — Custo Indireto (Produtividade)
  const rampUpCost = monthly.totalMonthlyCost * rampUpMonths * (1 - rampUpAvgEfficiency);
  const vacancyCost = includeVacancyCost
    ? (monthly.totalMonthlyCost / 30) * vacancyDays * vacancyImpactFactor
    : 0;
  const indirectTurnoverCost = rampUpCost + vacancyCost;

  const totalReplacementCost = directTurnoverCost + indirectTurnoverCost;
  const multipleOfGrossSalary =
    monthly.grossSalary > 0 ? totalReplacementCost / monthly.grossSalary : 0;
  const multipleOfMonthlyCost =
    monthly.totalMonthlyCost > 0 ? totalReplacementCost / monthly.totalMonthlyCost : 0;

  return {
    position,
    monthly,
    termination,
    direct: {
      terminationCost,
      recruitingExternal,
      recruitingInternal,
      onboardingAndExams,
      total: directTurnoverCost,
    },
    indirect: {
      rampUpCost,
      vacancyCost,
      total: indirectTurnoverCost,
    },
    directTurnoverCost,
    indirectTurnoverCost,
    totalReplacementCost,
    multipleOfGrossSalary,
    multipleOfMonthlyCost,
  };
}

/**
 * Calcula o impacto anual agregado de Turnover (Visão Macro) sobre os cargos ativos.
 */
export function calculateMacroTurnover(positions, assumptions) {
  const safePositions = Array.isArray(positions) ? positions : [];
  const activePositions = safePositions.filter((p) => Boolean(p?.active));
  const t = assumptions?.turnover || {};

  const annualRate = clampNumber(t.annualRate, 0, 1, 0.15);
  const targetReductionPp = clampNumber(t.targetReductionPp, 0, 1, 0.05);
  const involuntaryShare = clampNumber(t.involuntaryShare, 0, 1, 0.50);
  const voluntaryShare = 1 - involuntaryShare;

  let sumWeightedDirect = 0;
  let sumWeightedIndirect = 0;
  let sumWeightedTotal = 0;
  const byDepartment = {};

  const breakdown = activePositions.map((position) => {
    const microInvol = calculateMicroTurnover(position, assumptions, 'SEM_JUSTA_CAUSA');
    const microVol = calculateMicroTurnover(position, assumptions, 'PEDIDO_DEMISSAO');

    const weightedDirect =
      microInvol.directTurnoverCost * involuntaryShare +
      microVol.directTurnoverCost * voluntaryShare;
    const weightedIndirect =
      microInvol.indirectTurnoverCost * involuntaryShare +
      microVol.indirectTurnoverCost * voluntaryShare;
    const weightedReplacementCost = weightedDirect + weightedIndirect;
    const annualExpectedCost = weightedReplacementCost * annualRate;

    sumWeightedDirect += weightedDirect;
    sumWeightedIndirect += weightedIndirect;
    sumWeightedTotal += weightedReplacementCost;

    const dept = position?.department || 'Outros';
    byDepartment[dept] = (byDepartment[dept] || 0) + annualExpectedCost;

    return {
      position,
      weightedDirect,
      weightedIndirect,
      weightedReplacementCost,
      annualExpectedCost,
    };
  });

  const annualDirectCost = sumWeightedDirect * annualRate;
  const annualIndirectCost = sumWeightedIndirect * annualRate;
  const annualMacroTurnoverCost = annualDirectCost + annualIndirectCost;

  const reducedRate = Math.max(0, annualRate - targetReductionPp);
  const projectedReducedCost = sumWeightedTotal * reducedRate;
  const annualSavings = annualMacroTurnoverCost - projectedReducedCost;
  const estimatedAnnualExits = activePositions.length * annualRate;
  const avgReplacementCost =
    activePositions.length > 0 ? sumWeightedTotal / activePositions.length : 0;

  return {
    activeCount: activePositions.length,
    annualRate,
    targetReductionPp,
    reducedRate,
    involuntaryShare,
    estimatedAnnualExits,
    avgReplacementCost,
    annualDirectCost,
    annualIndirectCost,
    annualMacroTurnoverCost,
    projectedReducedCost,
    annualSavings,
    byDepartment,
    breakdown,
  };
}
