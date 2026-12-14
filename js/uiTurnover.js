/**
 * Renderização da Aba 2 (Turnover Macro) e do Modal Micro ("Simular Troca").
 */
import {
  REGIME_LABELS,
  TERMINATION_REASONS,
  TERMINATION_REASON_LABELS,
} from './config.js';
import { calculateMicroTurnover } from './calcEngine.js';
import { formatCurrency, formatPercent, escapeHtml } from './uiHeadcount.js';

let turnoverChartInstance = null;

function syncMacroSliders(assumptions) {
  const t = assumptions.turnover;
  const ratePct = Math.round((t.annualRate || 0) * 100);
  const redPp = Math.round((t.targetReductionPp || 0) * 100);
  const involPct = Math.round((t.involuntaryShare || 0) * 100);

  const sliderRate = document.getElementById('slider-annual-rate');
  const sliderRed = document.getElementById('slider-target-reduction');
  const sliderInvol = document.getElementById('slider-involuntary-share');

  if (sliderRate) sliderRate.value = String(ratePct);
  if (sliderRed) sliderRed.value = String(redPp);
  if (sliderInvol) sliderInvol.value = String(involPct);

  const valRate = document.getElementById('val-annual-rate');
  const valRed = document.getElementById('val-target-reduction');
  const valInvol = document.getElementById('val-involuntary-share');

  if (valRate) valRate.textContent = `${ratePct}%`;
  if (valRed) valRed.textContent = `${redPp} p.p.`;
  if (valInvol) valInvol.textContent = `${involPct}%`;
}

function renderMacroKpis(macro) {
  const container = document.getElementById('turnover-kpis');
  if (!container) return;

  const directShare =
    macro.annualMacroTurnoverCost > 0
      ? macro.annualDirectCost / macro.annualMacroTurnoverCost
      : 0;
  const indirectShare =
    macro.annualMacroTurnoverCost > 0
      ? macro.annualIndirectCost / macro.annualMacroTurnoverCost
      : 0;

  container.innerHTML = `
    <article class="kpi-card is-highlight">
      <div class="kpi-label">Custo Anual de Turnover</div>
      <div class="kpi-value">${formatCurrency(macro.annualMacroTurnoverCost)}</div>
      <div class="kpi-sub">Taxa atual: ${formatPercent(macro.annualRate, 0)} sobre ${macro.activeCount} cargo(s) ativo(s)</div>
    </article>

    <article class="kpi-card">
      <div class="kpi-label">Direto vs. Indireto</div>
      <div class="kpi-value">${formatCurrency(macro.annualDirectCost)}</div>
      <div class="kpi-sub">
        Caixa (${formatPercent(directShare, 0)}) • Produtividade: ${formatCurrency(macro.annualIndirectCost)} (${formatPercent(indirectShare, 0)})
      </div>
    </article>

    <article class="kpi-card">
      <div class="kpi-label">Saídas Estimadas / Ano</div>
      <div class="kpi-value">${macro.estimatedAnnualExits.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}</div>
      <div class="kpi-sub">Custo médio por reposição: ${formatCurrency(macro.avgReplacementCost)}</div>
    </article>

    <article class="kpi-card is-success">
      <div class="kpi-label">Economia Projetada (-${Math.round(macro.targetReductionPp * 100)} p.p.)</div>
      <div class="kpi-value">${formatCurrency(macro.annualSavings)}</div>
      <div class="kpi-sub">Reduzindo taxa de ${formatPercent(macro.annualRate, 0)} para ${formatPercent(macro.reducedRate, 0)}</div>
    </article>
  `;
}

function renderMacroChart(macro) {
  const canvas = document.getElementById('turnover-chart');
  const fallback = document.getElementById('turnover-chart-fallback');
  if (!canvas) return;

  const entries = Object.entries(macro.byDepartment).sort((a, b) => b[1] - a[1]);

  if (typeof window.Chart === 'undefined') {
    canvas.hidden = true;
    if (fallback) {
      fallback.hidden = false;
      fallback.innerHTML =
        entries.length > 0
          ? `<strong>Gráfico indisponível offline.</strong> Turnover anual por área:<br>${entries
              .map(([dept, val]) => `${escapeHtml(dept)}: ${formatCurrency(val)}`)
              .join(' • ')}`
          : 'Nenhum cargo ativo para calcular turnover.';
    }
    return;
  }

  canvas.hidden = false;
  if (fallback) fallback.hidden = true;

  const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
  const gridColor = isDark ? 'rgba(148, 163, 184, 0.16)' : 'rgba(100, 116, 139, 0.14)';
  const textColor = isDark ? '#cbd5e1' : '#475569';

  if (turnoverChartInstance) {
    turnoverChartInstance.destroy();
  }

  turnoverChartInstance = new window.Chart(canvas, {
    type: 'bar',
    data: {
      labels: entries.map(([dept]) => dept),
      datasets: [
        {
          label: 'Impacto Anual de Turnover (R$)',
          data: entries.map(([, val]) => Number(val.toFixed(2))),
          backgroundColor: isDark ? 'rgba(248, 113, 113, 0.75)' : 'rgba(220, 38, 38, 0.72)',
          borderRadius: 6,
        },
      ],
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { labels: { color: textColor } },
        tooltip: {
          callbacks: {
            label: (ctx) => `${ctx.dataset.label}: ${formatCurrency(ctx.parsed.x)}`,
          },
        },
      },
      scales: {
        x: {
          ticks: {
            color: textColor,
            callback: (val) => `R$ ${(Number(val) / 1000).toFixed(0)}k`,
          },
          grid: { color: gridColor },
        },
        y: {
          ticks: { color: textColor },
          grid: { display: false },
        },
      },
    },
  });
}

function renderMacroTable(macro) {
  const tbody = document.getElementById('turnover-tbody');
  if (!tbody) return;

  if (macro.breakdown.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="7" style="text-align:center; padding:24px;" data-label="Aviso">
          Ative ao menos um cargo na Aba Headcount para simular o Turnover Macro.
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = macro.breakdown
    .map(
      ({
        position,
        weightedDirect,
        weightedIndirect,
        weightedReplacementCost,
        annualExpectedCost,
      }) => `
      <tr>
        <td data-label="Cargo / Área">
          <strong>${escapeHtml(position.title)}</strong><br>
          <span class="muted-text">${escapeHtml(position.department)} • ${position.tenureMonths}m casa</span>
        </td>
        <td data-label="Regime">
          <span class="pill pill-accent">${escapeHtml(REGIME_LABELS[position.regime] || position.regime)}</span>
        </td>
        <td class="num" data-label="Direto Ponderado">${formatCurrency(weightedDirect)}</td>
        <td class="num" data-label="Indireto Ponderado">${formatCurrency(weightedIndirect)}</td>
        <td class="num" data-label="Custo de Reposição"><strong>${formatCurrency(weightedReplacementCost)}</strong></td>
        <td class="num" data-label="Impacto Anual"><strong>${formatCurrency(annualExpectedCost)}</strong></td>
        <td class="no-print" data-label="Simulação">
          <button
            type="button"
            class="btn btn-secondary btn-sm"
            data-action="simulate-turnover"
            data-id="${escapeHtml(position.id)}"
          >
            Simular Troca
          </button>
        </td>
      </tr>
    `
    )
    .join('');
}

export function renderTurnoverMacroView(macro, assumptions) {
  syncMacroSliders(assumptions);
  renderMacroKpis(macro);
  renderMacroChart(macro);
  renderMacroTable(macro);
}

/**
 * Abre e renderiza o Modal Micro ("Simular Troca") para um cargo específico.
 */
export function openMicroTurnoverModal(position, assumptions, selectedReason = 'SEM_JUSTA_CAUSA') {
  const modal = document.getElementById('modal-micro-turnover');
  const subtitle = document.getElementById('micro-modal-subtitle');
  const body = document.getElementById('micro-modal-body');
  if (!modal || !body || !position) return;

  const renderContent = (reason) => {
    const micro = calculateMicroTurnover(position, assumptions, reason);
    const term = micro.termination;
    const t = assumptions.turnover;
    const annualPackageMonths = micro.monthly.regime === 'CLT' ? 13.3333 : 12;

    let recruitingNote = '';
    if (t.recruitingMode === 'PERCENT_ANNUAL') {
      const equivMult = (t.recruitingPercentAnnual || 0) * annualPackageMonths;
      recruitingNote = `Equivale a ${equivMult.toFixed(2).replace('.', ',')}x o salário mensal`;
    } else if (t.recruitingMode === 'FIXED') {
      const equivMult =
        micro.monthly.grossSalary > 0
          ? (t.recruitingFixedCost || 0) / micro.monthly.grossSalary
          : 0;
      recruitingNote = `Equivale a ${equivMult.toFixed(2).replace('.', ',')}x o salário mensal`;
    } else {
      const equivPct = ((t.recruitingSalaryMultiple || 0) / annualPackageMonths) * 100;
      recruitingNote = `Equivale a ${equivPct.toFixed(1).replace('.', ',')}% do pacote anual`;
    }

    if (subtitle) {
      subtitle.textContent = `${position.title} • ${position.department} • ${REGIME_LABELS[position.regime] || position.regime} • ${position.tenureMonths} meses de casa`;
    }

    const reasonOptions = TERMINATION_REASONS.map(
      (r) =>
        `<option value="${r}" ${r === reason ? 'selected' : ''}>${escapeHtml(
          TERMINATION_REASON_LABELS[r] || r
        )}</option>`
    ).join('');

    body.innerHTML = `
      <div class="form-field">
        <label for="micro-termination-reason">Motivo do Desligamento</label>
        <select id="micro-termination-reason" class="form-control">
          ${reasonOptions}
        </select>
      </div>

      <div class="kpi-grid" style="margin-top: 14px; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));">
        <article class="kpi-card is-highlight">
          <div class="kpi-label">Custo Total de Substituição</div>
          <div class="kpi-value">${formatCurrency(micro.totalReplacementCost)}</div>
          <div class="kpi-sub">Direto + Indireto (Custo Econômico)</div>
        </article>
        <article class="kpi-card">
          <div class="kpi-label">Múltiplo do Salário Bruto</div>
          <div class="kpi-value">${micro.multipleOfGrossSalary.toFixed(2)}x</div>
          <div class="kpi-sub">Salário bruto: ${formatCurrency(micro.monthly.grossSalary)}</div>
        </article>
        <article class="kpi-card">
          <div class="kpi-label">Múltiplo do Custo Mensal</div>
          <div class="kpi-value">${micro.multipleOfMonthlyCost.toFixed(2)}x</div>
          <div class="kpi-sub">Custo mensal: ${formatCurrency(micro.monthly.totalMonthlyCost)}</div>
        </article>
      </div>

      <div class="micro-grid">
        <section class="micro-block">
          <h3>Bloco 1 — Custo Direto (Caixa)</h3>
          <div class="micro-line">
            <span>Rescisão Incremental (${term.noticeDays}d aviso + multa FGTS)</span>
            <strong>${formatCurrency(micro.direct.terminationCost)}</strong>
          </div>
          <div class="micro-line">
            <span>Recrutamento Externo <small class="muted-text">(${escapeHtml(recruitingNote)})</small></span>
            <strong>${formatCurrency(micro.direct.recruitingExternal)}</strong>
          </div>
          <div class="micro-line">
            <span>Horas Internas (RH + Gestor)</span>
            <strong>${formatCurrency(micro.direct.recruitingInternal)}</strong>
          </div>
          <div class="micro-line">
            <span>Exames &amp; Onboarding</span>
            <strong>${formatCurrency(micro.direct.onboardingAndExams)}</strong>
          </div>
          <div class="micro-line is-total">
            <span>Total Direto</span>
            <span>${formatCurrency(micro.directTurnoverCost)}</span>
          </div>
        </section>

        <section class="micro-block">
          <h3>Bloco 2 — Custo Indireto (Produtividade)</h3>
          <div class="micro-line">
            <span>Curva de Ramp-up (${assumptions.turnover.rampUpMonths}m @ ${Math.round(assumptions.turnover.rampUpAvgEfficiency * 100)}% entrega)</span>
            <strong>${formatCurrency(micro.indirect.rampUpCost)}</strong>
          </div>
          <div class="micro-line">
            <span>Custo de Vacância (${assumptions.turnover.includeVacancyCost ? `${assumptions.turnover.vacancyDays}d` : 'desativado'})</span>
            <strong>${formatCurrency(micro.indirect.vacancyCost)}</strong>
          </div>
          <div class="micro-line is-total">
            <span>Total Indireto</span>
            <span>${formatCurrency(micro.indirectTurnoverCost)}</span>
          </div>
        </section>
      </div>

      <div class="cash-alert-box">
        <strong>Desembolso de Caixa Estimado na Saída (Informativo): ${formatCurrency(term.cashOutflowEstimate)}</strong><br>
        Inclui ~6 meses médios de 13º/férias já provisionados na competência (impacto de caixa, não custo incremental).
      </div>
    `;

    const selectEl = document.getElementById('micro-termination-reason');
    if (selectEl) {
      selectEl.addEventListener('change', (e) => {
        renderContent(e.target.value);
      });
    }
  };

  renderContent(selectedReason);
  modal.hidden = false;
}
