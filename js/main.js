/**
 * Estado em memória, coordenação de renderização, troca de abas e tema claro/escuro.
 */
import {
  TAX_REGIME_LABELS,
  cloneDefaultAssumptions,
  cloneDefaultPositions,
} from './config.js';
import {
  calculateHeadcountProjection,
  calculateMacroTurnover,
} from './calcEngine.js';
import {
  renderHeadcountView,
  openPositionModal,
  readAndValidatePositionForm,
} from './uiHeadcount.js';
import {
  renderTurnoverMacroView,
  openMicroTurnoverModal,
} from './uiTurnover.js';
import {
  renderAssumptionsDrawer,
  exportPositionsToCsv,
  triggerExecutivePrint,
} from './uiAssumptions.js';

const state = {
  positions: cloneDefaultPositions(),
  assumptions: cloneDefaultAssumptions(),
  filters: {
    department: 'ALL',
    regime: 'ALL',
  },
  activeTab: 'headcount',
  theme: 'light',
};

let latestProjection = null;

function renderAll() {
  latestProjection = calculateHeadcountProjection(state.positions, state.assumptions);
  const macro = calculateMacroTurnover(state.positions, state.assumptions);

  const taxBadge = document.getElementById('header-tax-badge');
  if (taxBadge) {
    taxBadge.textContent =
      TAX_REGIME_LABELS[state.assumptions.taxRegime] || state.assumptions.taxRegime;
  }

  renderHeadcountView(latestProjection, state.assumptions, state.filters);
  renderTurnoverMacroView(macro, state.assumptions);

  const drawer = document.getElementById('drawer-assumptions');
  if (drawer && !drawer.hidden) {
    renderAssumptionsDrawer(state.assumptions, () => renderAll());
  }
}

function switchTab(tabName) {
  state.activeTab = tabName;
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    const isTarget = btn.dataset.tab === tabName;
    btn.classList.toggle('is-active', isTarget);
    btn.setAttribute('aria-selected', String(isTarget));
  });

  const headcountPanel = document.getElementById('tab-headcount');
  const turnoverPanel = document.getElementById('tab-turnover');
  if (headcountPanel) {
    headcountPanel.hidden = tabName !== 'headcount';
    headcountPanel.classList.toggle('is-active', tabName === 'headcount');
  }
  if (turnoverPanel) {
    turnoverPanel.hidden = tabName !== 'turnover';
    turnoverPanel.classList.toggle('is-active', tabName === 'turnover');
  }
}

function toggleTheme() {
  state.theme = state.theme === 'light' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', state.theme);
  const btn = document.getElementById('btn-toggle-theme');
  if (btn) {
    btn.textContent = state.theme === 'light' ? 'Tema Escuro' : 'Tema Claro';
  }
  renderAll();
}

function closeModal(modalId) {
  const modal = document.getElementById(modalId);
  if (modal) modal.hidden = true;
}

function handleTableAction(event) {
  const target = event.target.closest('[data-action]');
  if (!target) return;

  const action = target.dataset.action;
  const id = target.dataset.id;
  const position = state.positions.find((p) => p.id === id);
  if (!position) return;

  if (action === 'toggle-active') {
    position.active = Boolean(target.checked);
    renderAll();
  } else if (action === 'edit-position') {
    openPositionModal(position);
  } else if (action === 'delete-position') {
    state.positions = state.positions.filter((p) => p.id !== id);
    renderAll();
  } else if (action === 'simulate-turnover') {
    openMicroTurnoverModal(position, state.assumptions);
  }
}

function bindEvents() {
  // Abas
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  // Ações do Header
  document.getElementById('btn-toggle-theme')?.addEventListener('click', toggleTheme);

  document.getElementById('btn-reset-demo')?.addEventListener('click', () => {
    state.positions = cloneDefaultPositions();
    state.assumptions = cloneDefaultAssumptions();
    state.filters = { department: 'ALL', regime: 'ALL' };
    const filterDept = document.getElementById('filter-department');
    const filterRegime = document.getElementById('filter-regime');
    if (filterDept) filterDept.value = 'ALL';
    if (filterRegime) filterRegime.value = 'ALL';
    renderAll();
  });

  document.getElementById('btn-export-csv')?.addEventListener('click', () => {
    if (latestProjection) exportPositionsToCsv(latestProjection);
  });

  document.getElementById('btn-print')?.addEventListener('click', () => {
    triggerExecutivePrint(state.assumptions);
  });

  // Drawer de Premissas
  const drawer = document.getElementById('drawer-assumptions');
  document.getElementById('btn-open-assumptions')?.addEventListener('click', () => {
    if (!drawer) return;
    drawer.hidden = false;
    renderAssumptionsDrawer(state.assumptions, () => renderAll());
  });

  document.getElementById('btn-close-assumptions')?.addEventListener('click', () => {
    if (drawer) drawer.hidden = true;
  });

  drawer?.addEventListener('click', (e) => {
    if (e.target === drawer) drawer.hidden = true;
  });

  // Filtros e CRUD de Cargos
  document.getElementById('filter-department')?.addEventListener('change', (e) => {
    state.filters.department = e.target.value;
    renderAll();
  });

  document.getElementById('filter-regime')?.addEventListener('change', (e) => {
    state.filters.regime = e.target.value;
    renderAll();
  });

  document.getElementById('btn-add-position')?.addEventListener('click', () => {
    openPositionModal(null);
  });

  document.getElementById('form-position')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const validated = readAndValidatePositionForm();
    if (!validated) return;

    const existingIdx = state.positions.findIndex((p) => p.id === validated.id);
    if (existingIdx >= 0) {
      state.positions[existingIdx] = validated;
    } else {
      state.positions.push(validated);
    }

    closeModal('modal-position');
    renderAll();
  });

  // Delegação nas tabelas
  document.getElementById('positions-tbody')?.addEventListener('click', handleTableAction);
  document.getElementById('positions-tbody')?.addEventListener('change', handleTableAction);
  document.getElementById('turnover-tbody')?.addEventListener('click', handleTableAction);

  // Sliders Turnover Macro
  document.getElementById('slider-annual-rate')?.addEventListener('input', (e) => {
    state.assumptions.turnover.annualRate = Number(e.target.value) / 100;
    renderAll();
  });

  document.getElementById('slider-target-reduction')?.addEventListener('input', (e) => {
    state.assumptions.turnover.targetReductionPp = Number(e.target.value) / 100;
    renderAll();
  });

  document.getElementById('slider-involuntary-share')?.addEventListener('input', (e) => {
    state.assumptions.turnover.involuntaryShare = Number(e.target.value) / 100;
    renderAll();
  });

  // Fechar Modais
  document.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
  });

  document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) backdrop.hidden = true;
    });
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeModal('modal-position');
      closeModal('modal-micro-turnover');
      if (drawer) drawer.hidden = true;
    }
  });
}

document.addEventListener('DOMContentLoaded', () => {
  bindEvents();
  renderAll();
});
