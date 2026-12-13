/**
 * Renderização e interações da Aba 1: Headcount & Folha (12 Meses).
 */
import {
  DEPARTMENTS,
  REGIMES,
  REGIME_LABELS,
  MONTH_LABELS,
} from './config.js';

let headcountChartInstance = null;

export function formatCurrency(value) {
  const safe = Number.isFinite(Number(value)) ? Number(value) : 0;
  return safe.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function formatPercent(value, decimals = 1) {
  const safe = Number.isFinite(Number(value)) ? Number(value) : 0;
  return `${(safe * 100).toLocaleString('pt-BR', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}%`;
}

export function escapeHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function populateSelectOptions() {
  const filterDept = document.getElementById('filter-department');
  const filterRegime = document.getElementById('filter-regime');
  const posDept = document.getElementById('pos-department');
  const posRegime = document.getElementById('pos-regime');
  const posStart = document.getElementById('pos-start-month');
  const posEnd = document.getElementById('pos-end-month');

  if (filterDept && filterDept.options.length <= 1) {
    DEPARTMENTS.forEach((dept) => {
      filterDept.add(new Option(dept, dept));
    });
  }

  if (filterRegime && filterRegime.options.length <= 1) {
    REGIMES.forEach((reg) => {
      filterRegime.add(new Option(REGIME_LABELS[reg] || reg, reg));
    });
  }

  if (posDept && posDept.options.length === 0) {
    DEPARTMENTS.forEach((dept) => {
      posDept.add(new Option(dept, dept));
    });
  }

  if (posRegime && posRegime.options.length === 0) {
    REGIMES.forEach((reg) => {
      posRegime.add(new Option(REGIME_LABELS[reg] || reg, reg));
    });
  }

  if (posStart && posStart.options.length === 0) {
    MONTH_LABELS.forEach((label, idx) => {
      posStart.add(new Option(`${idx + 1} — ${label}`, String(idx + 1)));
    });
  }

  if (posEnd && posEnd.options.length === 0) {
    MONTH_LABELS.forEach((label, idx) => {
      posEnd.add(new Option(`${idx + 1} — ${label}`, String(idx + 1)));
    });
  }
}

function renderKpis(projection) {
  const container = document.getElementById('headcount-kpis');
  if (!container) return;

  const delta = projection.scenarioDeltaAnnual;
  const deltaPct = projection.scenarioDeltaPercent;
  const deltaSign = delta > 0 ? '+' : '';
  const deltaClass = delta < 0 ? 'is-success' : delta === 0 ? '' : 'is-highlight';
  const deltaLabel =
    delta === 0
      ? 'Igual ao cenário base (todos ativos)'
      : `${deltaSign}${formatPercent(deltaPct)} vs. cenário base`;

  container.innerHTML = `
    <article class="kpi-card is-highlight">
      <div class="kpi-label">Custo Anual Total (12m)</div>
      <div class="kpi-value">${formatCurrency(projection.totalAnnualCost)}</div>
      <div class="kpi-sub">Base todos ativos: ${formatCurrency(projection.baselineAnnualCost)}</div>
    </article>

    <article class="kpi-card">
      <div class="kpi-label">Custo Mensal Médio</div>
      <div class="kpi-value">${formatCurrency(projection.avgMonthlyCost)}</div>
      <div class="kpi-sub">Pico mensal: ${formatCurrency(projection.peakMonthlyCost)}</div>
    </article>

    <article class="kpi-card">
      <div class="kpi-label">Headcount Ativo</div>
      <div class="kpi-value">${projection.activeCount} / ${projection.totalCount}</div>
      <div class="kpi-sub">${projection.totalCount - projection.activeCount} vaga(s) desativada(s)</div>
    </article>

    <article class="kpi-card ${deltaClass}">
      <div class="kpi-label">Impacto do Cenário</div>
      <div class="kpi-value">${deltaSign}${formatCurrency(delta)}</div>
      <div class="kpi-sub">${deltaLabel}</div>
    </article>
  `;
}

function renderBudgetBar(projection, assumptions) {
  const budget = Number(assumptions?.monthlyBudget) || 0;
  const monthlyAvg = projection.avgMonthlyCost;
  const pct = budget > 0 ? (monthlyAvg / budget) * 100 : 0;

  const subtitle = document.getElementById('budget-subtitle');
  const badge = document.getElementById('budget-status-badge');
  const fill = document.getElementById('budget-progress-fill');
  const track = document.getElementById('budget-progress-track');

  if (subtitle) {
    subtitle.textContent = `Média mensal simulada: ${formatCurrency(monthlyAvg)} de ${formatCurrency(budget)} (${pct.toFixed(1)}%)`;
  }

  if (fill) {
    fill.style.width = `${Math.min(100, Math.max(0, pct)).toFixed(1)}%`;
    fill.classList.remove('is-warning', 'is-danger');
    if (pct > 100) fill.classList.add('is-danger');
    else if (pct >= 85) fill.classList.add('is-warning');
  }

  if (track) {
    track.setAttribute('aria-valuenow', String(Math.round(pct)));
  }

  if (badge) {
    badge.className = 'pill';
    if (budget <= 0) {
      badge.textContent = 'Orçamento não definido';
    } else if (pct > 100) {
      badge.classList.add('pill-danger');
      badge.textContent = `Acima do Teto (+${formatCurrency(monthlyAvg - budget)})`;
    } else if (pct >= 85) {
      badge.classList.add('pill-warning');
      badge.textContent = 'Atenção (≥ 85% do Teto)';
    } else {
      badge.classList.add('pill-success');
      badge.textContent = `Dentro do Teto (folga ${formatCurrency(budget - monthlyAvg)})`;
    }
  }
}

function renderChart(projection) {
  const canvas = document.getElementById('headcount-chart');
  const fallback = document.getElementById('headcount-chart-fallback');
  const reconBadge = document.getElementById('reconciliation-badge');

  const sumMonthly = projection.monthlySeries.reduce((acc, v) => acc + v, 0);
  const diff = Math.abs(sumMonthly - projection.totalAnnualCost);
  if (reconBadge) {
    reconBadge.textContent =
      diff < 0.01
        ? `Reconciliado: Σ 12m = ${formatCurrency(sumMonthly)}`
        : `Divergência: ${formatCurrency(diff)}`;
  }

  if (!canvas) return;

  if (typeof window.Chart === 'undefined') {
    canvas.hidden = true;
    if (fallback) {
      fallback.hidden = false;
      fallback.innerHTML = `
        <strong>Gráfico indisponível offline.</strong> Série mensal simulada (Jan–Dez):<br>
        ${MONTH_LABELS.map((m, i) => `${m}: ${formatCurrency(projection.monthlySeries[i])}`).join(' • ')}
      `;
    }
    return;
  }

  canvas.hidden = false;
  if (fallback) fallback.hidden = true;

  const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
  const gridColor = isDark ? 'rgba(148, 163, 184, 0.16)' : 'rgba(100, 116, 139, 0.14)';
  const textColor = isDark ? '#cbd5e1' : '#475569';

  if (headcountChartInstance) {
    headcountChartInstance.destroy();
  }

  headcountChartInstance = new window.Chart(canvas, {
    type: 'bar',
    data: {
      labels: [...MONTH_LABELS],
      datasets: [
        {
          label: 'Cenário Simulado (Ativos)',
          data: projection.monthlySeries.map((v) => Number(v.toFixed(2))),
          backgroundColor: isDark ? 'rgba(129, 150, 248, 0.78)' : 'rgba(79, 107, 237, 0.80)',
          borderRadius: 6,
        },
        {
          label: 'Cenário Base (Todos Ativos)',
          data: projection.baselineMonthlySeries.map((v) => Number(v.toFixed(2))),
          type: 'line',
          borderColor: isDark ? '#fbbf24' : '#d97706',
          backgroundColor: 'transparent',
          borderWidth: 2,
          borderDash: [5, 5],
          tension: 0.2,
          pointRadius: 3,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { labels: { color: textColor } },
        tooltip: {
          callbacks: {
            label: (ctx) => `${ctx.dataset.label}: ${formatCurrency(ctx.parsed.y)}`,
          },
        },
      },
      scales: {
        x: {
          ticks: { color: textColor },
          grid: { display: false },
        },
        y: {
          ticks: {
            color: textColor,
            callback: (val) => `R$ ${(Number(val) / 1000).toFixed(0)}k`,
          },
          grid: { color: gridColor },
        },
      },
    },
  });
}

function renderPositionsTable(projection, filters) {
  const tbody = document.getElementById('positions-tbody');
  if (!tbody) return;

  const filtered = projection.items.filter(({ position }) => {
    if (filters.department !== 'ALL' && position.department !== filters.department) {
      return false;
    }
    if (filters.regime !== 'ALL' && position.regime !== filters.regime) {
      return false;
    }
    return true;
  });

  if (filtered.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="11" style="text-align:center; padding:24px;" data-label="Aviso">
          Nenhum cargo encontrado para os filtros selecionados.
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = filtered
    .map(({ position, startMonth, endMonth, active, monthly, annualCostPosition }) => {
      const chargesAndProv = monthly.provisions + monthly.payrollCharges;
      const regimeClass =
        position.regime === 'CLT'
          ? 'pill-accent'
          : position.regime === 'PJ'
          ? 'pill-info'
          : 'pill-success';

      return `
        <tr class="${active ? '' : 'is-inactive'}">
          <td class="no-print" data-label="Ativo">
            <label class="switch-wrap">
              <input
                type="checkbox"
                class="switch-input"
                data-action="toggle-active"
                data-id="${escapeHtml(position.id)}"
                ${active ? 'checked' : ''}
                aria-label="Ativar ou desativar ${escapeHtml(position.title)}"
              >
            </label>
          </td>
          <td data-label="Cargo / Área">
            <strong>${escapeHtml(position.title)}</strong><br>
            <span class="muted-text">${escapeHtml(position.department)} • ${position.tenureMonths}m casa</span>
          </td>
          <td data-label="Regime">
            <span class="pill ${regimeClass}">${escapeHtml(REGIME_LABELS[position.regime] || position.regime)}</span>
          </td>
          <td data-label="Vigência">${MONTH_LABELS[startMonth - 1]}–${MONTH_LABELS[endMonth - 1]}</td>
          <td class="num" data-label="Salário Bruto">${formatCurrency(monthly.grossSalary)}</td>
          <td class="num" data-label="Encargos + Prov.">${formatCurrency(chargesAndProv)}</td>
          <td class="num" data-label="Benefícios Líq.">${formatCurrency(monthly.totalBenefits)}</td>
          <td class="num" data-label="Custo Mensal"><strong>${formatCurrency(monthly.totalMonthlyCost)}</strong></td>
          <td class="num" data-label="Multiplicador">${monthly.multiplier.toFixed(2)}x</td>
          <td class="num" data-label="Anual Pro-Rata"><strong>${formatCurrency(annualCostPosition)}</strong></td>
          <td class="no-print" data-label="Ações">
            <div class="row-actions">
              <button type="button" class="btn btn-secondary btn-sm" data-action="simulate-turnover" data-id="${escapeHtml(position.id)}">
                Simular Troca
              </button>
              <button type="button" class="btn btn-ghost btn-sm" data-action="edit-position" data-id="${escapeHtml(position.id)}">
                Editar
              </button>
              <button type="button" class="btn btn-danger-soft btn-sm" data-action="delete-position" data-id="${escapeHtml(position.id)}">
                Excluir
              </button>
            </div>
          </td>
        </tr>
      `;
    })
    .join('');
}

function clearFormErrors() {
  document.querySelectorAll('#form-position .is-invalid').forEach((el) => {
    el.classList.remove('is-invalid');
  });
  document.querySelectorAll('#form-position .field-error').forEach((el) => {
    el.textContent = '';
  });
}

function setFieldError(inputId, errorId, message) {
  const input = document.getElementById(inputId);
  const err = document.getElementById(errorId);
  if (input) input.classList.add('is-invalid');
  if (err) err.textContent = message;
}

export function openPositionModal(position = null) {
  populateSelectOptions();
  clearFormErrors();

  const modal = document.getElementById('modal-position');
  const titleEl = document.getElementById('modal-position-title');
  if (!modal) return;

  titleEl.textContent = position ? 'Editar Cargo' : 'Adicionar Cargo';
  document.getElementById('pos-id').value = position?.id || '';
  document.getElementById('pos-title').value = position?.title || '';
  document.getElementById('pos-department').value = position?.department || DEPARTMENTS[0];
  document.getElementById('pos-regime').value = position?.regime || 'CLT';
  document.getElementById('pos-salary').value = position ? position.grossSalary : 6000;
  document.getElementById('pos-tenure').value = position ? position.tenureMonths : 12;
  document.getElementById('pos-start-month').value = String(position?.startMonth || 1);
  document.getElementById('pos-end-month').value = String(position?.endMonth || 12);
  document.getElementById('pos-vr').value = position?.benefits?.vrVa ?? 800;
  document.getElementById('pos-health').value = position?.benefits?.healthPlan ?? 500;
  document.getElementById('pos-vt').value = position?.benefits?.vtMonthly ?? 0;
  document.getElementById('pos-tools').value = position?.benefits?.toolsAndEquip ?? 200;
  document.getElementById('pos-vt-discount').checked = Boolean(position?.benefits?.applyVtDiscount);
  document.getElementById('pos-active').checked = position ? Boolean(position.active) : true;

  modal.hidden = false;
  document.getElementById('pos-title').focus();
}

export function readAndValidatePositionForm() {
  clearFormErrors();
  let isValid = true;

  const id = document.getElementById('pos-id').value.trim();
  const title = document.getElementById('pos-title').value.trim();
  const department = document.getElementById('pos-department').value;
  const regime = document.getElementById('pos-regime').value;

  const parseNonNeg = (inputId, errId, label) => {
    const raw = document.getElementById(inputId).value.trim();
    const num = Number(raw);
    if (raw === '' || !Number.isFinite(num) || num < 0) {
      setFieldError(inputId, errId, `${label} deve ser um número >= 0.`);
      isValid = false;
      return 0;
    }
    return num;
  };

  if (!title) {
    setFieldError('pos-title', 'err-pos-title', 'Informe o título do cargo.');
    isValid = false;
  }

  const grossSalary = parseNonNeg('pos-salary', 'err-pos-salary', 'Salário');
  const tenureMonths = Math.round(parseNonNeg('pos-tenure', 'err-pos-tenure', 'Tempo de casa'));
  const vrVa = parseNonNeg('pos-vr', 'err-pos-vr', 'VR/VA');
  const healthPlan = parseNonNeg('pos-health', 'err-pos-health', 'Plano de saúde');
  const vtMonthly = parseNonNeg('pos-vt', 'err-pos-vt', 'VT');
  const toolsAndEquip = parseNonNeg('pos-tools', 'err-pos-tools', 'Equipamentos');

  const startMonth = Number(document.getElementById('pos-start-month').value);
  const endMonth = Number(document.getElementById('pos-end-month').value);

  if (endMonth < startMonth) {
    setFieldError(
      'pos-end-month',
      'err-pos-months',
      'O mês de saída deve ser maior ou igual ao mês de entrada.'
    );
    isValid = false;
  }

  if (!isValid) return null;

  return {
    id: id || `pos-${Date.now()}`,
    title,
    department,
    regime,
    grossSalary,
    tenureMonths,
    benefits: {
      vrVa,
      healthPlan,
      vtMonthly,
      applyVtDiscount: document.getElementById('pos-vt-discount').checked,
      toolsAndEquip,
    },
    startMonth,
    endMonth,
    active: document.getElementById('pos-active').checked,
  };
}

export function renderHeadcountView(projection, assumptions, filters) {
  populateSelectOptions();
  renderKpis(projection);
  renderBudgetBar(projection, assumptions);
  renderChart(projection);
  renderPositionsTable(projection, filters);
}
