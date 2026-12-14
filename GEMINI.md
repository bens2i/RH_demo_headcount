# GEMINI.md — Simulador Executivo de Headcount e Custo de Turnover

## 1. Objetivo e Escopo do Projeto
Desenvolver uma aplicação web **100% estática (client-side)** de simulação financeira de **Headcount (12 meses)** e **Custo de Turnover (Visão Micro por cargo e Visão Macro na folha)**, pronta para demonstração executiva (padrão de consultoria de RH/finanças) e hospedagem direta no GitHub Pages.

### Dentro do Escopo
- Simulador interativo de folha por cargo (adicionar, editar, remover e ativar/desativar vagas com mês de entrada e saída no horizonte de 12 meses).
- Motor de cálculo contábil brasileiro em cascata para **CLT (Lucro Real/Presumido, Simples Nacional Anexos I–III/V e Anexo IV)**, **PJ** e **Estágio (Lei 11.788/2008)**.
- Cálculo de rescisão separando rigorosamente **Custo Econômico Incremental** vs. **Desembolso de Caixa** (evitando dupla contagem de 13º e férias já provisionados).
- Simulador de Turnover **Micro** (modal por cargo: custo de perder e repor aquela pessoa) e **Macro** (aba dedicada vinculada à folha ativa, com slider de taxa anual de turnover e simulador de economia ao reduzir X pontos percentuais).
- Recrutamento externo configurável em 3 modos (`SALARY_MULTIPLE` padrão `1.0x`, `PERCENT_ANNUAL` padrão `15%`, e `FIXED` padrão `R$ 2.500`) com exibição automática da equivalência cruzada na interface.
- Drawer/Modal de **Premissas e Memória de Cálculo Auditável** (todas as alíquotas e fórmulas visíveis e editáveis em tempo real).
- Dataset fictício pré-carregado (7 cargos em 4 áreas) para uso imediato ao abrir a página, botão de reset para dados padrão, exportação em CSV (UTF-8 com BOM) e layout de impressão/PDF (`@media print`).

### Fora do Escopo
- Backend, banco de dados, autenticação ou persistência em servidor (ferramenta demo sem salvar dados do usuário).
- Integração com APIs externas, ERPs de folha ou API do Gemini.
- Cálculo de IRRF/INSS retido do empregado (o foco é estritamente **custo empresa**).

### Critério Objetivo de Sucesso
- 100% dos testes unitários em `tests/calc.test.js` aprovados via `node --test` com precisão `< 0.01`.
- Reconciliação exata entre a soma dos 12 meses do gráfico e o KPI de Custo Anual Total (`Math.abs(somaMensal - custoAnual) < 0.01`).
- Zero `NaN`, `undefined` ou `Infinity` na interface sob qualquer entrada extrema.
- Interface 100% funcional e legível em telas de celular (360px a 430px) sem rolagem horizontal.

---

## 2. Ambiente, Agente e Stack Técnica
- **Sistema Operacional e Terminal:** Windows / PowerShell.
- **Agente Executor:** O próprio **Antigravity** atua como agente executor do projeto. **Proibido** configurar `GEMINI_API_KEY`, SDK `google-genai` ou qualquer chamada a APIs de IA.
- **Stack Frontend:** HTML5 semântico, CSS3 puro (variáveis CSS, tema claro/escuro pastel executivo, Mobile-First) e JavaScript ES6+ modular (`type="module"`), sem frameworks nem etapa de build.
- **Gráficos:** `Chart.js` v4 via CDN (`https://cdn.jsdelivr.net/npm/chart.js@4.4.7/dist/chart.umd.min.js`) com fallback gracioso caso offline.
- **Runtime de Testes:** Node.js v18+ (`node --test`) no PowerShell para validar `js/calcEngine.js`.
- **Proibições:** Não usar React, Vue, Tailwind via build, jQuery, TypeScript compilado ou bibliotecas que exijam `npm run build` para rodar no navegador.

---

## 3. Arquitetura de Pastas e Módulos
```text
rh_headcount_demo/
├── GEMINI.md                # Este contrato de arquitetura e regras
├── .gitignore               # Ignora arquivos temporários, .env e logs
├── index.html               # Estrutura semântica: Header/KPIs, Abas, Modais e Drawer
├── css/
│   └── styles.css           # Design system pastel (light/dark), responsivo mobile-first e @media print
├── js/
│   ├── config.js            # Listas fechadas, premissas tributárias padrão, defaults de turnover e dataset demo
│   ├── calcEngine.js        # Motor matemático puro (0 dependência de DOM; exportado como ES Module)
│   ├── uiHeadcount.js       # Renderização da Aba 1 (tabela/cards, toggles, CRUD de vagas, gráfico 12 meses)
│   ├── uiTurnover.js        # Renderização da Aba 2 (Macro + simulador de economia) e Modal Micro ("Simular Troca")
│   ├── uiAssumptions.js     # Drawer de Premissas/Memória de Cálculo + Exportação CSV + Impressão PDF
│   └── main.js              # Estado em memória, coordenação de renderização, troca de abas e tema light/dark
└── tests/
    └── calc.test.js         # Testes unitários automatizados do calcEngine.js (node --test)
4. Contratos de Entrada e Saída (Schemas)
4.1 Schema de Cargo (Position)
JavaScript
{
  id: String,               // UUID ou string única (ex: "pos-1")
  title: String,            // Obrigatório, não vazio (ex: "Gerente Comercial")
  department: String,       // Lista fechada (ver Seção 5.1)
  regime: String,           // Lista fechada: "CLT" | "PJ" | "ESTAGIO"
  grossSalary: Number,      // >= 0 (Salário bruto, valor NF PJ ou bolsa-auxílio)
  tenureMonths: Number,     // Inteiro >= 0 (Tempo de casa estimado em meses, usado na rescisão)
  benefits: {
    vrVa: Number,           // >= 0 (mensal, fora da base de encargos)
    healthPlan: Number,     // >= 0 (mensal, fora da base de encargos)
    vtMonthly: Number,      // >= 0 (custo total mensal do VT ou auxílio-transporte)
    applyVtDiscount: Boolean, // Se true e regime === "CLT", desconta até 6% do grossSalary
    toolsAndEquip: Number   // >= 0 (rateio mensal de notebook, licenças SaaS, etc.)
  },
  startMonth: Number,       // Inteiro 1..12
  endMonth: Number,         // Inteiro 1..12, obrigatoriamente >= startMonth
  active: Boolean           // Toggle de simulação (Cenário Atual vs. Simulado)
}
4.2 Schema de Premissas (Assumptions)
JavaScript
{
  taxRegime: String,        // Lista fechada (ver Seção 5.1)
  monthlyBudget: Number,    // >= 0 (Teto de orçamento mensal para barra de status)
  cltRates: {
    inssPatronal: Number,   // Padrão: 0.20 (Lucro Real/Presumido e Simples Anexo IV)
    fgts: Number,           // Padrão: 0.08
    ratFap: Number,         // Padrão: 0.02 (editável de 0.005 a 0.06)
    terceiros: Number,      // Padrão: 0.058 (Sistema S — apenas Lucro Real/Presumido)
    fgtsPenaltyRate: Number // Padrão: 0.40 (multa rescisória sem justa causa)
  },
  internInsuranceMonthly: Number, // Padrão: 15 (seguro obrigatório estágio)
  turnover: {
    annualRate: Number,               // Padrão: 0.15 (15% ao ano; slider 0% a 60%)
    targetReductionPp: Number,        // Padrão: 0.05 (simulador: reduzir 5 p.p.)
    involuntaryShare: Number,         // Padrão: 0.50 (50% sem justa causa / 50% pedido de demissão)
    recruitingMode: String,           // Padrão: "SALARY_MULTIPLE" | "PERCENT_ANNUAL" | "FIXED"
    recruitingSalaryMultiple: Number, // Padrão: 1.0 (1.0x o salário bruto mensal)
    recruitingPercentAnnual: Number,  // Padrão: 0.15 (15% da remuneração anual bruta)
    recruitingFixedCost: Number,      // Padrão: 2500 (recrutamento interno / anúncios)
    internalHours: Number,            // Padrão: 20 (horas de RH + gestor)
    internalHourRate: Number,         // Padrão: 120 (R$/hora)
    onboardingAndExams: Number,       // Padrão: 450 (admissional + demissional + onboarding)
    rampUpMonths: Number,             // Padrão: 3 (meses até 100% de produtividade)
    rampUpAvgEfficiency: Number,      // Padrão: 0.50 (entrega média durante ramp-up)
    includeVacancyCost: Boolean,      // Padrão: true
    vacancyDays: Number,              // Padrão: 30 (dias de vaga aberta)
    vacancyImpactFactor: Number       // Padrão: 0.30 (perda operacional líquida / horas extras)
  }
}
4.3 Exportação CSV e Impressão
CSV: Encoding UTF-8 com BOM (\uFEFF), delimitador ;, cabeçalhos fixos em português (Cargo;Area;Regime;Ativo;Mes_Inicio;Mes_Fim;Salario_Bruto;Provisoes_Mensais;Encargos_Mensais;Beneficios_Liquidos;Custo_Mensal_Total;Multiplicador;Custo_Anual_ProRata), valores numéricos com 2 casas decimais e vírgula decimal (padrão Excel PT-BR).

Impressão (@media print): Ocultar botões de ação, controles de filtro e drawer; exibir cabeçalho executivo com data, premissa tributária ativa, KPIs e tabela consolidada limpa.

4.4 Otimização Obrigatória de HTML para Celulares (Mobile-First)
<meta name="viewport" content="width=device-width, initial-scale=1.0"> obrigatório no <head>.

overflow-x: hidden no html, body (proibida qualquer rolagem horizontal na página).

Layout CSS Grid/Flexbox com empilhamento obrigatório em coluna única em @media (max-width: 768px).

Tabela de Headcount: envolvida em container rolável (.table-wrapper { overflow-x: auto; -webkit-overflow-scrolling: touch; }) no tablet e convertida em cards empilhados legíveis em telas < 768px.

Gráficos Chart.js dentro de containers com altura definida e responsive: true, maintainAspectRatio: false.

Todos os botões, toggles, abas, selects e sliders devem ter área de toque mínima de 44px de altura (min-height: 44px).

5. Regras de Negocio e Listas Fechadas
5.1 Listas Fechadas (Proibido criar valores fora destas listas)
department: ["Comercial", "Tecnologia & Produto", "Operações", "Administrativo & Financeiro", "RH"]

regime: ["CLT", "PJ", "ESTAGIO"]

taxRegime: ["LUCRO_REAL_PRESUMIDO", "SIMPLES_NACIONAL_I_II_III_V", "SIMPLES_NACIONAL_IV"]

terminationReason: ["SEM_JUSTA_CAUSA", "PEDIDO_DEMISSAO", "ACORDO_CLT"]

recruitingMode: ["SALARY_MULTIPLE", "PERCENT_ANNUAL", "FIXED"]

5.2 Fórmulas de Custo Mensal por Regime (Sem Furos Contábeis)
A. CLT (Cálculo em Cascata sobre Massa Provisionada)
Provisão 13º mensal: prov13 = grossSalary / 12

Provisão Férias + 1/3 mensal: provVacation = (grossSalary / 12) * (4 / 3)

Total de Provisões: provisions = prov13 + provVacation (grossSalary * 7 / 36 ≈ 19,4444%)

Base de Encargos (Massa Provisionada): provisionedBase = grossSalary + provisions (grossSalary * 43 / 36 ≈ 1.1944444444 * grossSalary)

Alíquota Efetiva de Encargos (chargeRate) conforme taxRegime:

LUCRO_REAL_PRESUMIDO: inssPatronal + fgts + ratFap + terceiros (padrão: 0.358) → multiplicador trabalhista puro ≈ 1.622056x.

SIMPLES_NACIONAL_I_II_III_V: fgts (padrão: 0.08) → multiplicador trabalhista puro = 1.290000x.

SIMPLES_NACIONAL_IV: inssPatronal + fgts + ratFap (padrão: 0.30) → multiplicador trabalhista puro ≈ 1.552778x.

Encargos Mensais: payrollCharges = provisionedBase * chargeRate

Vale-Transporte Líquido: netVt = applyVtDiscount ? Math.max(0, vtMonthly - grossSalary * 0.06) : vtMonthly

Benefícios Totais (fora da base de encargos): totalBenefits = vrVa + healthPlan + netVt + toolsAndEquip

Custo Mensal Total: totalMonthlyCost = provisionedBase + payrollCharges + totalBenefits

B. PJ
provisions = 0, payrollCharges = 0, netVt = vtMonthly (sem desconto de 6%).

totalMonthlyCost = grossSalary + vrVa + healthPlan + vtMonthly + toolsAndEquip.

C. Estágio (Lei 11.788/2008)
provisions = grossSalary / 12 (recesso remunerado de 30 dias/ano, sem adicional de 1/3 e sem 13º).

payrollCharges = 0 (isento de INSS e FGTS).

totalBenefits = vrVa + healthPlan + vtMonthly + toolsAndEquip + internInsuranceMonthly (auxílio-transporte sem desconto de 6%).

totalMonthlyCost = grossSalary + provisions + totalBenefits.

5.3 Projeção de 12 Meses (Pro-Rata)
Para cada mês m de 1 a 12, um cargo entra na folha do mês m se e somente se active === true && m >= startMonth && m <= endMonth.

annualCostPosition = active ? totalMonthlyCost * (endMonth - startMonth + 1) : 0.

O comparativo "Cenário Atual vs. Simulado" compara todos os cargos (como se todos estivessem active = true) contra apenas os cargos atualmente marcados com active = true, exibindo a economia/acréscimo em R$ e %.

5.4 Rescisão (Custo Econômico Incremental vs. Desembolso de Caixa)
Para evitar dupla contagem de verbas já provisionadas mensalmente:

Se regime !== "CLT" ou terminationReason === "PEDIDO_DEMISSAO":

incrementalTerminationCost = 0 (exceto exame demissional se CLT).

Se regime === "CLT" e terminationReason === "SEM_JUSTA_CAUSA":

Aviso Prévio Indenizado (Lei 12.506/2011): noticeDays = Math.min(90, 30 + Math.floor(tenureMonths / 12) * 3).

Custo do Aviso Prévio com reflexos (13º, férias+1/3 e FGTS): noticeCost = (grossSalary / 30) * noticeDays * (43 / 36) * (1 + fgts).

Saldo FGTS Estimado Acumulado: estimatedFgtsBalance = provisionedBase * fgts * tenureMonths.

Multa FGTS: fgtsPenalty = estimatedFgtsBalance * fgtsPenaltyRate (padrão 40%).

Custo Econômico Incremental: incrementalTerminationCost = noticeCost + fgtsPenalty.

Se regime === "CLT" e terminationReason === "ACORDO_CLT" (Art. 484-A CLT):

noticeCost reduzido a 50% e fgtsPenalty calculada com alíquota de 20% (0.20).

Desembolso de Caixa Estimado na Saída (informativo, separado): cashOutflowEstimate = incrementalTerminationCost + (provisions * Math.min(tenureMonths, 6)) — exibido explicitamente com rótulo "Inclui ~6 meses médios de 13º/férias já provisionados na competência (impacto de caixa, não custo incremental)".

5.5 Custo de Turnover (Micro por Cargo e Macro na Folha)
Bloco 1 — Custo Direto (Caixa):

terminationCost: Custo Econômico Incremental da Seção 5.4.

recruitingExternal (com annualPackageMonths = regime === "CLT" ? 13.3333 : 12):

Se recruitingMode === "SALARY_MULTIPLE" (padrão): grossSalary * recruitingSalaryMultiple (padrão 1.0x). Exibir na UI nota dinâmica: "Equivale a X% do pacote anual" ((recruitingSalaryMultiple / annualPackageMonths) * 100, ex: 7,5% no CLT).

Se recruitingMode === "PERCENT_ANNUAL": (grossSalary * annualPackageMonths) * recruitingPercentAnnual (padrão 15%). Exibir na UI nota dinâmica: "Equivale a Yx o salário mensal" (recruitingPercentAnnual * annualPackageMonths, ex: 2,00x no CLT).

Se recruitingMode === "FIXED": recruitingFixedCost (padrão R$ 2.500). Exibir na UI nota dinâmica: "Equivale a Zx o salário mensal" (grossSalary > 0 ? recruitingFixedCost / grossSalary : 0).

recruitingInternal: internalHours * internalHourRate.

onboardingAndExams: valor configurável.

directTurnoverCost = terminationCost + recruitingExternal + recruitingInternal + onboardingAndExams.

Bloco 2 — Custo Indireto (Produtividade):

rampUpCost = totalMonthlyCost * rampUpMonths * (1 - rampUpAvgEfficiency) (calculado sobre o custo total da vaga, não apenas salário nominal).

vacancyCost = includeVacancyCost ? (totalMonthlyCost / 30) * vacancyDays * vacancyImpactFactor : 0.

indirectTurnoverCost = rampUpCost + vacancyCost.

Custo Total de Substituição (Micro): totalReplacementCost = directTurnoverCost + indirectTurnoverCost, expresso também em múltiplos do salário bruto (grossSalary > 0 ? totalReplacementCost / grossSalary : 0) e múltiplos do custo mensal total.

Visão Macro (Aba 2):

Para cada cargo ativo na folha, calcula-se o custo ponderado de substituição considerando involuntaryShare (sem justa causa) e 1 - involuntaryShare (pedido de demissão).

annualMacroTurnoverCost = Σ (weightedReplacementCost_i * annualRate) (quebrado em Direto vs. Indireto).

Simulador de Economia: calcula a diferença entre o custo com annualRate atual e Math.max(0, annualRate - targetReductionPp).

6. Validações Obrigatórias e Tratamento de Erros
Sanitização de Entradas: Qualquer input numérico vazio, NaN ou negativo deve ser bloqueado/normalizado com feedback visual inline (borda de alerta + mensagem clara) antes de chamar calcEngine.js.

Validação de Meses: Se endMonth < startMonth, ajustar automaticamente ou exibir erro impeditivo antes de salvar a vaga.

Validações Automatizadas Obrigatórias (tests/calc.test.js):

Teste 1: CLT Lucro Real/Presumido salário R$ 10.000 sem benefícios → totalMonthlyCost deve ser 16220.56 (tolerância < 0.01).

Teste 2: CLT Simples Nacional I–III/V salário R$ 10.000 sem benefícios → totalMonthlyCost deve ser 12900.00 (tolerância < 0.01).

Teste 3: CLT Simples Nacional Anexo IV salário R$ 10.000 sem benefícios → totalMonthlyCost deve ser 15527.78 (tolerância < 0.01).

Teste 4: Desconto de 6% do VT nunca gera netVt negativo (ex: VT R$ 200 com salário R$ 10.000 → netVt === 0).

Teste 5: PJ e Estágio com encargos zerados; Estágio provisionando exatamente grossSalary / 12 + seguro.

Teste 6: Aviso prévio Lei 12.506/2011 respeitando piso de 30 dias e teto absoluto de 90 dias (ex: 300 meses de casa → exatamente 90 dias).

Teste 7: Reconciliação de 12 meses: soma do array monthlySeries (12 posições) deve ser igual a totalAnnualCost (Math.abs(diff) < 0.01).

Teste 8: Modos de recrutamento externo: validar SALARY_MULTIPLE (1.0x salário R$ 10.000 → recruitingExternal === 10000), PERCENT_ANNUAL (15% no CLT R$ 10.000 → recruitingExternal === 20000, tolerância < 0.5), e FIXED (2500).

Teste 9: Turnover Micro e Macro sem NaN mesmo com grossSalary = 0 ou annualRate = 0.

Falha explícita: Se qualquer teste falhar no PowerShell, interromper imediatamente, corrigir a causa raiz e reexecutar até obter 100% de aprovação.

7. Guardrails, Git e Proibições para o Agente
Sem segredos ou APIs: Nunca criar .env com chaves nem importar bibliotecas de IA.

Isolamento do motor: js/calcEngine.js não pode referenciar window, document ou qualquer API exclusiva de navegador, para garantir execução limpa via node --test.

Escopo estrito: Não adicionar bibliotecas externas além do Chart.js CDN, não alterar arquivos fora do diretório do projeto e não inventar categorias fora das listas fechadas da Seção 5.1.

Execução Incremental e Commit Automático:

Implementar um módulo por vez na ordem: (1) estrutura + config.js → (2) calcEngine.js + tests/calc.test.js → (3) index.html + css/styles.css → (4) uiHeadcount.js → (5) uiTurnover.js → (6) uiAssumptions.js + main.js.

Após cada módulo, rodar as validações (node --test tests/calc.test.js no PowerShell e checagem de sintaxe/integridade).

Assim que os testes passarem com 100% de sucesso, executar imediatamente git add e git commit com mensagem descritiva (ex: feat: adiciona modo SALARY_MULTIPLE 1.0x no recrutamento externo) antes de avancar para o proximo modulo.