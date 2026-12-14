/**
 * Configurações, listas fechadas, premissas padrão e dataset demonstrativo.
 * 100% client-side, sem dependências de DOM.
 */

export const DEPARTMENTS = Object.freeze([
  'Comercial',
  'Tecnologia & Produto',
  'Operações',
  'Administrativo & Financeiro',
  'RH',
]);

export const REGIMES = Object.freeze(['CLT', 'PJ', 'ESTAGIO']);

export const REGIME_LABELS = Object.freeze({
  CLT: 'CLT',
  PJ: 'PJ',
  ESTAGIO: 'Estágio',
});

export const TAX_REGIMES = Object.freeze([
  'LUCRO_REAL_PRESUMIDO',
  'SIMPLES_NACIONAL_I_II_III_V',
  'SIMPLES_NACIONAL_IV',
]);

export const TAX_REGIME_LABELS = Object.freeze({
  LUCRO_REAL_PRESUMIDO: 'Lucro Real / Presumido',
  SIMPLES_NACIONAL_I_II_III_V: 'Simples Nacional (Anexos I–III / V)',
  SIMPLES_NACIONAL_IV: 'Simples Nacional (Anexo IV)',
});

export const TERMINATION_REASONS = Object.freeze([
  'SEM_JUSTA_CAUSA',
  'PEDIDO_DEMISSAO',
  'ACORDO_CLT',
]);

export const TERMINATION_REASON_LABELS = Object.freeze({
  SEM_JUSTA_CAUSA: 'Dispensa sem Justa Causa',
  PEDIDO_DEMISSAO: 'Pedido de Demissão',
  ACORDO_CLT: 'Acordo Trabalhista (Art. 484-A)',
});

export const RECRUITING_MODES = Object.freeze([
  'SALARY_MULTIPLE',
  'PERCENT_ANNUAL',
  'FIXED',
]);

export const RECRUITING_MODE_LABELS = Object.freeze({
  SALARY_MULTIPLE: 'Múltiplo do Salário Mensal (ex: 1,0x)',
  PERCENT_ANNUAL: '% da Remuneração Anual Bruta',
  FIXED: 'Valor Fixo por Vaga (R$)',
});

export const MONTH_LABELS = Object.freeze([
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez',
]);

export const DEFAULT_ASSUMPTIONS = Object.freeze({
  taxRegime: 'LUCRO_REAL_PRESUMIDO',
  monthlyBudget: 120000,
  cltRates: {
    inssPatronal: 0.20,
    fgts: 0.08,
    ratFap: 0.02,
    terceiros: 0.058,
    fgtsPenaltyRate: 0.40,
  },
  internInsuranceMonthly: 15,
  turnover: {
    annualRate: 0.15,
    targetReductionPp: 0.05,
    involuntaryShare: 0.50,
    recruitingMode: 'SALARY_MULTIPLE',
    recruitingSalaryMultiple: 1.0,
    recruitingPercentAnnual: 0.15,
    recruitingFixedCost: 2500,
    internalHours: 20,
    internalHourRate: 120,
    onboardingAndExams: 450,
    rampUpMonths: 3,
    rampUpAvgEfficiency: 0.50,
    includeVacancyCost: true,
    vacancyDays: 30,
    vacancyImpactFactor: 0.30,
  },
});

/**
 * Dataset fictício realista pré-carregado: 7 cargos distribuídos em 4 áreas.
 */
export const DEFAULT_POSITIONS = Object.freeze([
  {
    id: 'pos-1',
    title: 'Gerente Comercial',
    department: 'Comercial',
    regime: 'CLT',
    grossSalary: 14500,
    tenureMonths: 28,
    benefits: {
      vrVa: 1100,
      healthPlan: 850,
      vtMonthly: 0,
      applyVtDiscount: false,
      toolsAndEquip: 350,
    },
    startMonth: 1,
    endMonth: 12,
    active: true,
  },
  {
    id: 'pos-2',
    title: 'Executivo de Contas Pleno',
    department: 'Comercial',
    regime: 'CLT',
    grossSalary: 7200,
    tenureMonths: 14,
    benefits: {
      vrVa: 950,
      healthPlan: 620,
      vtMonthly: 320,
      applyVtDiscount: true,
      toolsAndEquip: 250,
    },
    startMonth: 1,
    endMonth: 12,
    active: true,
  },
  {
    id: 'pos-3',
    title: 'Tech Lead Full Stack',
    department: 'Tecnologia & Produto',
    regime: 'PJ',
    grossSalary: 18000,
    tenureMonths: 19,
    benefits: {
      vrVa: 0,
      healthPlan: 0,
      vtMonthly: 0,
      applyVtDiscount: false,
      toolsAndEquip: 600,
    },
    startMonth: 1,
    endMonth: 12,
    active: true,
  },
  {
    id: 'pos-4',
    title: 'Desenvolvedor(a) Pleno',
    department: 'Tecnologia & Produto',
    regime: 'CLT',
    grossSalary: 9500,
    tenureMonths: 10,
    benefits: {
      vrVa: 1050,
      healthPlan: 720,
      vtMonthly: 0,
      applyVtDiscount: false,
      toolsAndEquip: 480,
    },
    startMonth: 3,
    endMonth: 12,
    active: true,
  },
  {
    id: 'pos-5',
    title: 'Coordenador(a) de Operações',
    department: 'Operações',
    regime: 'CLT',
    grossSalary: 10800,
    tenureMonths: 36,
    benefits: {
      vrVa: 950,
      healthPlan: 780,
      vtMonthly: 280,
      applyVtDiscount: true,
      toolsAndEquip: 220,
    },
    startMonth: 1,
    endMonth: 12,
    active: true,
  },
  {
    id: 'pos-6',
    title: 'Analista Financeiro Sênior',
    department: 'Administrativo & Financeiro',
    regime: 'CLT',
    grossSalary: 8400,
    tenureMonths: 24,
    benefits: {
      vrVa: 950,
      healthPlan: 680,
      vtMonthly: 260,
      applyVtDiscount: true,
      toolsAndEquip: 200,
    },
    startMonth: 1,
    endMonth: 12,
    active: true,
  },
  {
    id: 'pos-7',
    title: 'Estagiário(a) de Operações',
    department: 'Operações',
    regime: 'ESTAGIO',
    grossSalary: 2200,
    tenureMonths: 6,
    benefits: {
      vrVa: 650,
      healthPlan: 0,
      vtMonthly: 240,
      applyVtDiscount: false,
      toolsAndEquip: 150,
    },
    startMonth: 2,
    endMonth: 12,
    active: true,
  },
]);

export function cloneDefaultAssumptions() {
  return structuredClone(DEFAULT_ASSUMPTIONS);
}

export function cloneDefaultPositions() {
  return structuredClone(DEFAULT_POSITIONS);
}
