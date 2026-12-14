/**
 * Drawer de Premissas & Memória de Cálculo Auditável, Exportação CSV (UTF-8 BOM) e Impressão PDF.
 */
import {
  TAX_REGIMES,
  TAX_REGIME_LABELS,
  RECRUITING_MODES,
  RECRUITING_MODE_LABELS,
} from './config.js';
import { getEffectiveCltChargeRate } from './calcEngine.js';
import { formatPercent, escapeHtml } from './uiHeadcount.js';

function formatPtBrNumber(value) {
  const safe = Number.isFinite(Number(value)) ? Number(value) : 0;
  return safe.toFixed(2).replace('.', ',');
}

function escapeCsvCell(value) {
  const str = String(value ?? '');
  if (str.includes(';') || str.includes('"') || str.includes('\n')) {
    return `"${str.replaceAll('"', '""')}"`;
  }
  return str;
}

/**
 * Exporta a projeção de Headcount em CSV UTF-8 com BOM, delimitador ';' e vírgula decimal.
 */
export function exportPositionsToCsv(projection) {
  const headers = [
    'Cargo',
    'Area',
    'Regime',
    'Ativo',
    'Mes_Inicio',
    'Mes_Fim',
    'Salario_Bruto',
    'Provisoes_Mensais',
    'Encargos_Mensais',
    'Beneficios_Liquidos',
    'Custo_Mensal_Total',
    'Multiplicador',
    'Custo_Anual_ProRata',
  ];

  const rows = projection.items.map(
    ({ position, startMonth, endMonth, active, monthly, annualCostPosition }) => [
      escapeCsvCell(position.title),
      escapeCsvCell(position.department),
      escapeCsvCell(position.regime),
      active ? 'Sim' : 'Não',
      String(startMonth),
      String(endMonth),
      formatPtBrNumber(monthly.grossSalary),
      formatPtBrNumber(monthly.provisions),
      formatPtBrNumber(monthly.payrollCharges),
      formatPtBrNumber(monthly.totalBenefits),
      formatPtBrNumber(monthly.totalMonthlyCost),
      formatPtBrNumber(monthly.multiplier),
      formatPtBrNumber(annualCostPosition),
    ]
  );

  const csvContent =
    '\uFEFF' + [headers.join(';'), ...rows.map((r) => r.join(';'))].join('\r\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const dateStr = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.download = `simulador-headcount-${dateStr}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Atualiza o cabeçalho executivo de impressão e aciona o diálogo de impressão/PDF.
 */
export function triggerExecutivePrint(assumptions) {
  const metaEl = document.getElementById('print-meta');
  if (metaEl) {
    const now = new Date().toLocaleString('pt-BR');
    const taxLabel = TAX_REGIME_LABELS[assumptions.taxRegime] || assumptions.taxRegime;
    metaEl.textContent = `Gerado em ${now} • Regime Tributário: ${taxLabel} • Taxa de Turnover Macro: ${formatPercent(
      assumptions.turnover.annualRate,
      0
    )}`;
  }
  window.print();
}

/**
 * Renderiza o conteúdo editável e auditável do Drawer de Premissas.
 */
export function renderAssumptionsDrawer(assumptions, onAssumptionsChange) {
  const container = document.getElementById('assumptions-body');
  if (!container) return;

  const effectiveRate = getEffectiveCltChargeRate(assumptions);
  const pureCltMultiplier = (43 / 36) * (1 + effectiveRate);
  const r = assumptions.cltRates;
  const t = assumptions.turnover;

  const taxOptions = TAX_REGIMES.map(
    (code) =>
      `<option value="${code}" ${code === assumptions.taxRegime ? 'selected' : ''}>${escapeHtml(
        TAX_REGIME_LABELS[code] || code
      )}</option>`
  ).join('');

  const recModeOptions = RECRUITING_MODES.map(
    (mode) =>
      `<option value="${mode}" ${mode === t.recruitingMode ? 'selected' : ''}>${escapeHtml(
        RECRUITING_MODE_LABELS[mode] || mode
      )}</option>`
  ).join('');

  let recruitingEquivHtml = '';
  if (t.recruitingMode === 'PERCENT_ANNUAL') {
    const cltMult = (t.recruitingPercentAnnual * 13.3333).toFixed(2).replace('.', ',');
    const pjMult = (t.recruitingPercentAnnual * 12).toFixed(2).replace('.', ',');
    recruitingEquivHtml = `Equivale a <strong>${cltMult}x</strong> o salário mensal (CLT) ou <strong>${pjMult}x</strong> (PJ/Estágio).`;
  } else if (t.recruitingMode === 'FIXED') {
    recruitingEquivHtml = `Valor fixo de <strong>R$ ${Number(t.recruitingFixedCost).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</strong> por vaga (múltiplo varia conforme o salário do cargo).`;
  } else {
    const cltPct = ((t.recruitingSalaryMultiple / 13.3333) * 100).toFixed(1).replace('.', ',');
    const pjPct = ((t.recruitingSalaryMultiple / 12) * 100).toFixed(1).replace('.', ',');
    recruitingEquivHtml = `Equivale a <strong>${cltPct}%</strong> do pacote anual (CLT) ou <strong>${pjPct}%</strong> (PJ/Estágio).`;
  }

  container.innerHTML = `
    <section class="assumption-section">
      <h3>1. Regime Tributário &amp; Orçamento</h3>
      <div class="form-grid">
        <div class="form-field form-field-full">
          <label for="assump-tax-regime">Regime Tributário da Empresa</label>
          <select id="assump-tax-regime" class="form-control">${taxOptions}</select>
        </div>
        <div class="form-field">
          <label for="assump-budget">Teto Orçamento Mensal (R$)</label>
          <input type="number" id="assump-budget" class="form-control" min="0" step="1000" value="${assumptions.monthlyBudget}">
        </div>
        <div class="form-field">
          <label for="assump-intern-ins">Seguro Estágio (R$/mês)</label>
          <input type="number" id="assump-intern-ins" class="form-control" min="0" step="1" value="${assumptions.internInsuranceMonthly}">
        </div>
      </div>
      <div class="formula-box">
        Alíquota efetiva CLT atual: <strong>${formatPercent(effectiveRate, 2)}</strong> •
        Multiplicador trabalhista puro (sem benefícios): <strong>${pureCltMultiplier.toFixed(4)}x</strong>
      </div>
    </section>

    <section class="assumption-section">
      <h3>2. Alíquotas Patronais CLT (%)</h3>
      <div class="form-grid">
        <div class="form-field">
          <label for="assump-inss">INSS Patronal (%)</label>
          <input type="number" id="assump-inss" class="form-control" min="0" max="100" step="0.1" value="${(r.inssPatronal * 100).toFixed(2)}">
        </div>
        <div class="form-field">
          <label for="assump-fgts">FGTS (%)</label>
          <input type="number" id="assump-fgts" class="form-control" min="0" max="100" step="0.1" value="${(r.fgts * 100).toFixed(2)}">
        </div>
        <div class="form-field">
          <label for="assump-rat">RAT / FAP (0,5% a 6%)</label>
          <input type="number" id="assump-rat" class="form-control" min="0.5" max="6" step="0.1" value="${(r.ratFap * 100).toFixed(2)}">
        </div>
        <div class="form-field">
          <label for="assump-terceiros">Terceiros / Sistema S (%)</label>
          <input type="number" id="assump-terceiros" class="form-control" min="0" max="100" step="0.1" value="${(r.terceiros * 100).toFixed(2)}">
        </div>
        <div class="form-field form-field-full">
          <label for="assump-fgts-penalty">Multa FGTS Sem Justa Causa (%)</label>
          <input type="number" id="assump-fgts-penalty" class="form-control" min="0" max="100" step="1" value="${(r.fgtsPenaltyRate * 100).toFixed(0)}">
        </div>
      </div>
    </section>

    <section class="assumption-section">
      <h3>3. Parâmetros de Turnover (Micro &amp; Macro)</h3>
      <div class="form-grid">
        <div class="form-field form-field-full">
          <label for="assump-rec-mode">Modo de Recrutamento Externo</label>
          <select id="assump-rec-mode" class="form-control">${recModeOptions}</select>
          <div class="formula-box">${recruitingEquivHtml}</div>
        </div>
        <div class="form-field">
          <label for="assump-rec-mult">Múltiplo do Salário (x)</label>
          <input type="number" id="assump-rec-mult" class="form-control" min="0" max="12" step="0.1" value="${Number(t.recruitingSalaryMultiple ?? 1.0).toFixed(1)}">
        </div>
        <div class="form-field">
          <label for="assump-rec-pct">Fee Recrutamento (% Anual)</label>
          <input type="number" id="assump-rec-pct" class="form-control" min="0" max="100" step="1" value="${(t.recruitingPercentAnnual * 100).toFixed(1)}">
        </div>
        <div class="form-field">
          <label for="assump-rec-fixed">Custo Fixo Recrutamento (R$)</label>
          <input type="number" id="assump-rec-fixed" class="form-control" min="0" step="100" value="${t.recruitingFixedCost}">
        </div>
        <div class="form-field">
          <label for="assump-int-hours">Horas Internas (RH + Gestor)</label>
          <input type="number" id="assump-int-hours" class="form-control" min="0" step="1" value="${t.internalHours}">
        </div>
        <div class="form-field">
          <label for="assump-int-rate">Custo Hora Interna (R$/h)</label>
          <input type="number" id="assump-int-rate" class="form-control" min="0" step="10" value="${t.internalHourRate}">
        </div>
        <div class="form-field">
          <label for="assump-onboarding">Exames &amp; Onboarding (R$)</label>
          <input type="number" id="assump-onboarding" class="form-control" min="0" step="50" value="${t.onboardingAndExams}">
        </div>
        <div class="form-field">
          <label for="assump-ramp-months">Ramp-up (meses)</label>
          <input type="number" id="assump-ramp-months" class="form-control" min="0" max="24" step="1" value="${t.rampUpMonths}">
        </div>
        <div class="form-field">
          <label for="assump-ramp-eff">Eficiência Média Ramp-up (%)</label>
          <input type="number" id="assump-ramp-eff" class="form-control" min="0" max="100" step="5" value="${(t.rampUpAvgEfficiency * 100).toFixed(0)}">
        </div>
        <div class="form-field">
          <label for="assump-vac-days">Dias de Vaga Aberta</label>
          <input type="number" id="assump-vac-days" class="form-control" min="0" max="180" step="5" value="${t.vacancyDays}">
        </div>
        <div class="form-field">
          <label for="assump-vac-factor">Impacto Operacional Vacância (%)</label>
          <input type="number" id="assump-vac-factor" class="form-control" min="0" max="100" step="5" value="${(t.vacancyImpactFactor * 100).toFixed(0)}">
        </div>
        <div class="form-field form-field-full checkbox-row">
          <label class="checkbox-label">
            <input type="checkbox" id="assump-vac-include" ${t.includeVacancyCost ? 'checked' : ''}>
            <span>Incluir custo de vacância no cálculo indireto</span>
          </label>
        </div>
      </div>
    </section>

    <section class="assumption-section">
      <h3>4. Memória de Cálculo Auditável</h3>
      <div class="formula-box">
        <strong>CLT em Cascata:</strong><br>
        <code>Provisões = Salário × (1/12 + 4/36) = Salário × 7/36</code><br>
        <code>Base = Salário + Provisões = Salário × 43/36</code><br>
        <code>Encargos = Base × Alíquota Efetiva</code><br>
        <code>Custo Mensal = Base + Encargos + Benefícios Líq.</code>
      </div>
      <div class="formula-box">
        <strong>PJ &amp; Estágio (Lei 11.788/2008):</strong><br>
        <code>PJ = NF + Benefícios (0% encargos, 0% provisões)</code><br>
        <code>Estágio = Bolsa + Bolsa/12 (recesso) + Benefícios + Seguro</code>
      </div>
      <div class="formula-box">
        <strong>Rescisão Sem Dupla Contagem:</strong><br>
        <code>Aviso (Lei 12.506/11) = min(90, 30 + anos × 3) dias</code><br>
        <code>Custo Incremental = Aviso c/ reflexos + Multa FGTS</code><br>
        <code>Desembolso Caixa = Incremental + Provisões × min(meses, 6)</code>
      </div>
    </section>
  `;

  const bindNum = (id, setter, scale = 1) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('change', () => {
      const val = Number(el.value);
      if (!Number.isFinite(val) || val < 0) {
        el.classList.add('is-invalid');
        return;
      }
      el.classList.remove('is-invalid');
      setter(val / scale);
      onAssumptionsChange();
    });
  };

  document.getElementById('assump-tax-regime')?.addEventListener('change', (e) => {
    assumptions.taxRegime = e.target.value;
    onAssumptionsChange();
  });

  document.getElementById('assump-rec-mode')?.addEventListener('change', (e) => {
    assumptions.turnover.recruitingMode = e.target.value;
    onAssumptionsChange();
  });

  document.getElementById('assump-vac-include')?.addEventListener('change', (e) => {
    assumptions.turnover.includeVacancyCost = e.target.checked;
    onAssumptionsChange();
  });

  bindNum('assump-budget', (v) => { assumptions.monthlyBudget = v; });
  bindNum('assump-intern-ins', (v) => { assumptions.internInsuranceMonthly = v; });
  bindNum('assump-inss', (v) => { assumptions.cltRates.inssPatronal = v; }, 100);
  bindNum('assump-fgts', (v) => { assumptions.cltRates.fgts = v; }, 100);
  bindNum('assump-rat', (v) => { assumptions.cltRates.ratFap = Math.min(0.06, Math.max(0.005, v)); }, 100);
  bindNum('assump-terceiros', (v) => { assumptions.cltRates.terceiros = v; }, 100);
  bindNum('assump-fgts-penalty', (v) => { assumptions.cltRates.fgtsPenaltyRate = v; }, 100);

  bindNum('assump-rec-mult', (v) => { assumptions.turnover.recruitingSalaryMultiple = v; });
  bindNum('assump-rec-fixed', (v) => { assumptions.turnover.recruitingFixedCost = v; });
  bindNum('assump-rec-pct', (v) => { assumptions.turnover.recruitingPercentAnnual = v; }, 100);
  bindNum('assump-int-hours', (v) => { assumptions.turnover.internalHours = v; });
  bindNum('assump-int-rate', (v) => { assumptions.turnover.internalHourRate = v; });
  bindNum('assump-onboarding', (v) => { assumptions.turnover.onboardingAndExams = v; });
  bindNum('assump-ramp-months', (v) => { assumptions.turnover.rampUpMonths = v; });
  bindNum('assump-ramp-eff', (v) => { assumptions.turnover.rampUpAvgEfficiency = Math.min(1, v); }, 100);
  bindNum('assump-vac-days', (v) => { assumptions.turnover.vacancyDays = v; });
  bindNum('assump-vac-factor', (v) => { assumptions.turnover.vacancyImpactFactor = Math.min(1, v); }, 100);
}
