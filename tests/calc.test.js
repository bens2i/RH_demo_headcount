import test from 'node:test';
import assert from 'node:assert/strict';

import { cloneDefaultAssumptions, cloneDefaultPositions } from '../js/config.js';
import {
  calculatePositionMonthlyCost,
  calculateHeadcountProjection,
  calculateTerminationCost,
  calculateMicroTurnover,
  calculateMacroTurnover,
} from '../js/calcEngine.js';

function assertClose(actual, expected, tolerance = 0.01, message = '') {
  const diff = Math.abs(actual - expected);
  assert.ok(
    diff < tolerance,
    `${message} Esperado ${expected}, obtido ${actual} (diferença ${diff})`
  );
}

test('Teste 1: CLT Lucro Real/Presumido salário R$ 10.000 sem benefícios = R$ 16.220,56', () => {
  const assumptions = cloneDefaultAssumptions();
  assumptions.taxRegime = 'LUCRO_REAL_PRESUMIDO';

  const position = {
    id: 't1',
    title: 'Cargo Teste',
    department: 'Comercial',
    regime: 'CLT',
    grossSalary: 10000,
    tenureMonths: 12,
    benefits: { vrVa: 0, healthPlan: 0, vtMonthly: 0, applyVtDiscount: false, toolsAndEquip: 0 },
    startMonth: 1,
    endMonth: 12,
    active: true,
  };

  const result = calculatePositionMonthlyCost(position, assumptions);
  assertClose(result.totalMonthlyCost, 16220.56, 0.01, 'CLT Lucro Real/Presumido');
});

test('Teste 2: CLT Simples Nacional I–III/V salário R$ 10.000 sem benefícios = R$ 12.900,00', () => {
  const assumptions = cloneDefaultAssumptions();
  assumptions.taxRegime = 'SIMPLES_NACIONAL_I_II_III_V';

  const position = {
    id: 't2',
    title: 'Cargo Teste',
    department: 'Comercial',
    regime: 'CLT',
    grossSalary: 10000,
    tenureMonths: 12,
    benefits: { vrVa: 0, healthPlan: 0, vtMonthly: 0, applyVtDiscount: false, toolsAndEquip: 0 },
    startMonth: 1,
    endMonth: 12,
    active: true,
  };

  const result = calculatePositionMonthlyCost(position, assumptions);
  assertClose(result.totalMonthlyCost, 12900.0, 0.01, 'CLT Simples I-III/V');
});

test('Teste 3: CLT Simples Nacional Anexo IV salário R$ 10.000 sem benefícios = R$ 15.527,78', () => {
  const assumptions = cloneDefaultAssumptions();
  assumptions.taxRegime = 'SIMPLES_NACIONAL_IV';

  const position = {
    id: 't3',
    title: 'Cargo Teste',
    department: 'Comercial',
    regime: 'CLT',
    grossSalary: 10000,
    tenureMonths: 12,
    benefits: { vrVa: 0, healthPlan: 0, vtMonthly: 0, applyVtDiscount: false, toolsAndEquip: 0 },
    startMonth: 1,
    endMonth: 12,
    active: true,
  };

  const result = calculatePositionMonthlyCost(position, assumptions);
  assertClose(result.totalMonthlyCost, 15527.78, 0.01, 'CLT Simples Anexo IV');
});

test('Teste 4: Desconto de 6% do VT nunca gera netVt negativo', () => {
  const assumptions = cloneDefaultAssumptions();

  const position = {
    id: 't4',
    title: 'Cargo VT',
    department: 'Operações',
    regime: 'CLT',
    grossSalary: 10000,
    tenureMonths: 12,
    benefits: { vrVa: 0, healthPlan: 0, vtMonthly: 200, applyVtDiscount: true, toolsAndEquip: 0 },
    startMonth: 1,
    endMonth: 12,
    active: true,
  };

  const result = calculatePositionMonthlyCost(position, assumptions);
  assert.strictEqual(result.netVt, 0);
});

test('Teste 5: PJ e Estágio com encargos zerados; Estágio provisionando grossSalary / 12 + seguro', () => {
  const assumptions = cloneDefaultAssumptions();
  assumptions.internInsuranceMonthly = 15;

  const pj = {
    id: 't5-pj',
    title: 'Dev PJ',
    department: 'Tecnologia & Produto',
    regime: 'PJ',
    grossSalary: 12000,
    tenureMonths: 12,
    benefits: { vrVa: 0, healthPlan: 0, vtMonthly: 300, applyVtDiscount: true, toolsAndEquip: 200 },
    startMonth: 1,
    endMonth: 12,
    active: true,
  };
  const pjResult = calculatePositionMonthlyCost(pj, assumptions);
  assert.strictEqual(pjResult.payrollCharges, 0);
  assert.strictEqual(pjResult.provisions, 0);
  assert.strictEqual(pjResult.netVt, 300);
  assertClose(pjResult.totalMonthlyCost, 12500, 0.01, 'PJ totalMonthlyCost');

  const estagio = {
    id: 't5-est',
    title: 'Estagiário',
    department: 'Operações',
    regime: 'ESTAGIO',
    grossSalary: 2400,
    tenureMonths: 6,
    benefits: { vrVa: 500, healthPlan: 0, vtMonthly: 200, applyVtDiscount: true, toolsAndEquip: 0 },
    startMonth: 1,
    endMonth: 12,
    active: true,
  };
  const estResult = calculatePositionMonthlyCost(estagio, assumptions);
  assert.strictEqual(estResult.payrollCharges, 0);
  assertClose(estResult.provisions, 200, 0.01, 'Estágio provisão 1/12');
  assert.strictEqual(estResult.internInsurance, 15);
  assert.strictEqual(estResult.netVt, 200);
  assertClose(estResult.totalMonthlyCost, 2400 + 200 + 500 + 200 + 15, 0.01, 'Estágio total');
});

test('Teste 6: Aviso prévio Lei 12.506/2011 respeita piso de 30 dias e teto absoluto de 90 dias', () => {
  const assumptions = cloneDefaultAssumptions();

  const basePos = {
    id: 't6',
    title: 'Sênior',
    department: 'Administrativo & Financeiro',
    regime: 'CLT',
    grossSalary: 10000,
    tenureMonths: 6,
    benefits: { vrVa: 0, healthPlan: 0, vtMonthly: 0, applyVtDiscount: false, toolsAndEquip: 0 },
    startMonth: 1,
    endMonth: 12,
    active: true,
  };

  const termShort = calculateTerminationCost(basePos, assumptions, 'SEM_JUSTA_CAUSA');
  assert.strictEqual(termShort.noticeDays, 30);

  const termLong = calculateTerminationCost(
    { ...basePos, tenureMonths: 300 },
    assumptions,
    'SEM_JUSTA_CAUSA'
  );
  assert.strictEqual(termLong.noticeDays, 90);
});

test('Teste 7: Reconciliação exata de 12 meses (soma monthlySeries === totalAnnualCost)', () => {
  const assumptions = cloneDefaultAssumptions();
  const positions = cloneDefaultPositions();
  positions[2].active = false; // Simular um cargo desativado

  const projection = calculateHeadcountProjection(positions, assumptions);
  const sumMonthly = projection.monthlySeries.reduce((acc, v) => acc + v, 0);

  assert.strictEqual(projection.monthlySeries.length, 12);
  assertClose(sumMonthly, projection.totalAnnualCost, 0.01, 'Reconciliação 12 meses');
});

test('Teste 8: Modos de recrutamento externo (SALARY_MULTIPLE, PERCENT_ANNUAL e FIXED)', () => {
  const posClt = {
    id: 't8-rec',
    title: 'Gerente',
    department: 'Comercial',
    regime: 'CLT',
    grossSalary: 10000,
    tenureMonths: 12,
    benefits: { vrVa: 0, healthPlan: 0, vtMonthly: 0, applyVtDiscount: false, toolsAndEquip: 0 },
    startMonth: 1,
    endMonth: 12,
    active: true,
  };

  // Modo padrão: SALARY_MULTIPLE (1.0x salário R$ 10.000 -> 10000)
  const assumpMult = cloneDefaultAssumptions();
  assert.strictEqual(assumpMult.turnover.recruitingMode, 'SALARY_MULTIPLE');
  const microMult = calculateMicroTurnover(posClt, assumpMult, 'PEDIDO_DEMISSAO');
  assertClose(microMult.direct.recruitingExternal, 10000, 0.01, 'SALARY_MULTIPLE 1.0x');

  // Modo PERCENT_ANNUAL (15% no CLT R$ 10.000 -> 20000, tol < 0.5)
  const assumpPct = cloneDefaultAssumptions();
  assumpPct.turnover.recruitingMode = 'PERCENT_ANNUAL';
  assumpPct.turnover.recruitingPercentAnnual = 0.15;
  const microPct = calculateMicroTurnover(posClt, assumpPct, 'PEDIDO_DEMISSAO');
  assertClose(microPct.direct.recruitingExternal, 20000, 0.5, 'PERCENT_ANNUAL 15% CLT');

  // Modo FIXED (R$ 2.500)
  const assumpFixed = cloneDefaultAssumptions();
  assumpFixed.turnover.recruitingMode = 'FIXED';
  assumpFixed.turnover.recruitingFixedCost = 2500;
  const microFixed = calculateMicroTurnover(posClt, assumpFixed, 'PEDIDO_DEMISSAO');
  assert.strictEqual(microFixed.direct.recruitingExternal, 2500);
});

test('Teste 9: Turnover Micro e Macro sem NaN mesmo com grossSalary = 0 ou annualRate = 0', () => {
  const assumptions = cloneDefaultAssumptions();
  assumptions.turnover.annualRate = 0;

  const zeroPos = {
    id: 't8',
    title: 'Cargo Zero',
    department: 'RH',
    regime: 'CLT',
    grossSalary: 0,
    tenureMonths: 0,
    benefits: { vrVa: 0, healthPlan: 0, vtMonthly: 0, applyVtDiscount: true, toolsAndEquip: 0 },
    startMonth: 1,
    endMonth: 12,
    active: true,
  };

  const micro = calculateMicroTurnover(zeroPos, assumptions, 'SEM_JUSTA_CAUSA');
  assert.ok(Number.isFinite(micro.totalReplacementCost));
  assert.ok(Number.isFinite(micro.multipleOfGrossSalary));
  assert.ok(Number.isFinite(micro.multipleOfMonthlyCost));
  assert.strictEqual(micro.multipleOfGrossSalary, 0);

  const macro = calculateMacroTurnover([zeroPos], assumptions);
  assert.ok(Number.isFinite(macro.annualMacroTurnoverCost));
  assert.ok(Number.isFinite(macro.annualSavings));
  assert.strictEqual(macro.annualMacroTurnoverCost, 0);
});
