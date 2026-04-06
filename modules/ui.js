import { categoriesFromTransactions } from "./data.js";
import { normalizeRole } from "./store.js";
import { createTransactionCSV } from "./uiUtils.js";
import { formatCurrency, formatDate, monthKeyFromISO, monthLabelFromKey, sortByDateISO, safeNumber, downloadText, distinctSorted } from "./utils.js";
import { computeInsights } from "./insights.js";
import { uid } from "./utils.js";

let balanceTrendChartInstance = null;
let spendingBreakdownChartInstance = null;
const CHART_MONTH_KEYS = ["2026-01", "2026-02", "2026-03", "2026-04"];

const noDataPlugin = {
  id: "noDataPlugin",
  afterDraw(chart, _args, opts) {
    const points = chart?.data?.datasets?.[0]?.data || [];
    const hasAnyData = points.some((v) => Number(v) > 0);
    if (opts?.forceShow) {
      // continue to empty-state rendering
    } else if (hasAnyData) {
      return;
    }

    const { ctx, chartArea } = chart;
    if (!chartArea) return;
    const x = (chartArea.left + chartArea.right) / 2;
    const y = (chartArea.top + chartArea.bottom) / 2;
    ctx.save();
    ctx.textAlign = "center";
    ctx.fillStyle = opts?.emojiColor || "rgba(220,230,255,0.9)";
    ctx.font = "22px system-ui, sans-serif";
    ctx.fillText("📉", x, y - 8);
    ctx.fillStyle = opts?.textColor || "rgba(220,230,255,0.86)";
    ctx.font = "600 13px system-ui, sans-serif";
    ctx.fillText(opts?.message || "No data for current filters", x, y + 16);
    ctx.restore();
  },
};

function getEl(id) {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing element: ${id}`);
  return el;
}

function setHidden(el, hidden) {
  el.hidden = hidden;
}

function parseSortKey(sortKey) {
  const [kind, dir] = String(sortKey).split("_"); // date_desc -> date desc
  return { kind, dir: dir || "desc" };
}

function sortTransactions(txs, sortKey) {
  const key = String(sortKey || "date_desc");
  if (key === "date_asc") return [...txs].sort((a, b) => sortByDateISO(a, b, "asc"));
  if (key === "date_desc") return [...txs].sort((a, b) => sortByDateISO(a, b, "desc"));
  if (key === "amount_asc") return [...txs].sort((a, b) => Math.abs(a.amount) - Math.abs(b.amount));
  if (key === "amount_desc") return [...txs].sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount));
  return [...txs];
}

function computeFilteredTransactions(state) {
  const { transactions, filters } = state;
  const q = String(filters.query || "").trim().toLowerCase();
  const month = filters.month || "all";
  const type = filters.type || "all";

  const filtered = transactions.filter((t) => {
    if (q) {
      const hay = `${t.description || ""} ${t.category || ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (month !== "all") {
      if (monthKeyFromISO(t.date) !== month) return false;
    }
    if (type !== "all") {
      if (t.type !== type) return false;
    }
    return true;
  });

  return sortTransactions(filtered, filters.sort);
}

function computeOverview(state, txsOverride) {
  const starting = safeNumber(state.profile?.startingBalance, 0);
  const txs = Array.isArray(txsOverride) ? txsOverride : state.transactions;
  const income = txs.filter((t) => t.amount > 0).reduce((acc, t) => acc + t.amount, 0);
  const expenses = txs.filter((t) => t.amount < 0).reduce((acc, t) => acc + Math.abs(t.amount), 0);
  const totalBalance = starting + txs.reduce((acc, t) => acc + t.amount, 0);
  return { starting, income, expenses, totalBalance };
}

function updateThemeUI(themeToggle, iconEl, theme) {
  document.body.classList.toggle("light", theme === "light");
  iconEl.textContent = theme === "light" ? "☀️" : "🌙";
}

function computeMonthKeys(txs) {
  const keys = distinctSorted(txs.map((t) => monthKeyFromISO(t.date)));
  return keys;
}

function updateFilterOptions(state) {
  const monthSelect = getEl("monthSelect");

  const monthKeys = computeMonthKeys(state.transactions);

  const currentMonth = state.filters.month || "all";

  monthSelect.innerHTML = "";
  const allOpt = document.createElement("option");
  allOpt.value = "all";
  allOpt.textContent = "All";
  monthSelect.appendChild(allOpt);

  for (const k of monthKeys) {
    const opt = document.createElement("option");
    opt.value = k;
    opt.textContent = monthLabelFromKey(k);
    monthSelect.appendChild(opt);
  }

  monthSelect.value = monthKeys.includes(currentMonth) ? currentMonth : "all";
}

function renderSummaryCards(state, filteredTxs) {
  const { totalBalance, income, expenses } = computeOverview(state, filteredTxs);

  const summaryCards = getEl("summaryCards");
  const selectedMonth = state.filters.month;
  const txsForMonth =
    selectedMonth === "all"
      ? filteredTxs
      : filteredTxs.filter((t) => monthKeyFromISO(t.date) === selectedMonth);

  const monthNet = txsForMonth.reduce((acc, t) => acc + t.amount, 0);
  const monthLabel = selectedMonth === "all" ? "All months" : monthLabelFromKey(selectedMonth);

  summaryCards.innerHTML = `
    <div class="summary-card">
      <div class="label">Total Balance</div>
      <div class="value mono">${formatCurrency(totalBalance, state.profile.currency)}</div>
      <div class="hint"><span class="dot" aria-hidden="true"></span>Starting ${formatCurrency(state.profile.startingBalance, state.profile.currency)} + activity</div>
    </div>
    <div class="summary-card">
      <div class="label">Income</div>
      <div class="value mono pos">${formatCurrency(income, state.profile.currency)}</div>
      <div class="hint"><span class="dot" aria-hidden="true" style="background: var(--success)"></span>Monthly net: ${monthNet >= 0 ? "+" : ""}${formatCurrency(monthNet, state.profile.currency)} (${monthLabel})</div>
    </div>
    <div class="summary-card">
      <div class="label">Expenses</div>
      <div class="value mono neg">${formatCurrency(expenses, state.profile.currency)}</div>
      <div class="hint"><span class="dot" aria-hidden="true" style="background: var(--danger)"></span>Top category shown in Insights</div>
    </div>
  `;
}

function renderCharts(state, filteredTxs) {
  const trendCanvas = getEl("balanceTrendChart");
  const spendingCanvas = getEl("spendingBreakdownChart");
  const ChartCtor = window.Chart;
  if (!ChartCtor) return;

  // -------- Balance Trend (Jan 2026 to Apr 2026 running total) --------
  const monthTotals = new Map(CHART_MONTH_KEYS.map((k) => [k, 0]));
  const trendSource = Array.isArray(filteredTxs) ? filteredTxs : [];
  for (const tx of trendSource) {
    const mk = monthKeyFromISO(tx.date);
    if (monthTotals.has(mk)) monthTotals.set(mk, (monthTotals.get(mk) || 0) + safeNumber(tx.amount, 0));
  }

  let runningBalance = safeNumber(state.profile.startingBalance, 0);
  const trendLabels = CHART_MONTH_KEYS.map((k) => monthLabelFromKey(k));
  const trendValues = CHART_MONTH_KEYS.map((k) => {
    runningBalance += monthTotals.get(k) || 0;
    return Number(runningBalance.toFixed(2));
  });

  const trendCtx = trendCanvas.getContext("2d");
  const trendLineGradient = trendCtx.createLinearGradient(0, 0, trendCanvas.width || 800, 0);
  trendLineGradient.addColorStop(0, "#8b5cf6");
  trendLineGradient.addColorStop(1, "#3b82f6");
  const trendFillGradient = trendCtx.createLinearGradient(0, 0, 0, trendCanvas.height || 220);
  trendFillGradient.addColorStop(0, "rgba(139,92,246,0.28)");
  trendFillGradient.addColorStop(1, "rgba(59,130,246,0.04)");

  const axisColor = getComputedStyle(document.body).getPropertyValue("--muted").trim() || "rgba(255,255,255,0.7)";
  const isLight = document.body.classList.contains("light");
  const gridColor = isLight ? "rgba(0,0,0,0.12)" : "rgba(255,255,255,0.10)";
  const tooltipBg = isLight ? "rgba(255,255,255,0.95)" : "rgba(15,23,42,0.92)";
  const tooltipText = isLight ? "#0f172a" : "#e6edf7";

  if (balanceTrendChartInstance) balanceTrendChartInstance.destroy();
  balanceTrendChartInstance = new ChartCtor(trendCtx, {
    type: "line",
    data: {
      labels: trendLabels,
      datasets: [
        {
          label: "Running Balance",
          data: trendValues,
          borderColor: trendLineGradient,
          backgroundColor: trendFillGradient,
          borderWidth: 3,
          fill: true,
          tension: 0.38,
          pointRadius: 4,
          pointHoverRadius: 6,
          pointBackgroundColor: "#60a5fa",
          pointBorderColor: "#8b5cf6",
          pointBorderWidth: 2,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: "index", intersect: false },
      animation: { duration: 900, easing: "easeOutQuart" },
      plugins: {
        noDataPlugin: {
          forceShow: trendSource.length === 0,
          message: "No trend data for this view",
          textColor: tooltipText,
          emojiColor: tooltipText,
        },
        legend: { display: false },
        tooltip: {
          backgroundColor: tooltipBg,
          titleColor: tooltipText,
          bodyColor: tooltipText,
          borderColor: "rgba(139,92,246,0.45)",
          borderWidth: 1,
          padding: 10,
          callbacks: {
            label: (ctx) => ` ${formatCurrency(ctx.parsed.y, state.profile.currency)}`,
          },
        },
      },
      scales: {
        x: {
          ticks: { color: axisColor },
          grid: { color: gridColor, drawBorder: false },
        },
        y: {
          ticks: {
            color: axisColor,
            callback: (v) => formatCurrency(Number(v), state.profile.currency),
          },
          grid: { color: gridColor, drawBorder: false },
        },
      },
    },
    plugins: [noDataPlugin],
  });

  // -------- Spending Breakdown (fixed categories) --------
  const selectedMonth = state.filters.month;
  const categories = ["Housing", "Savings", "Groceries", "Utilities", "Dining", "Health", "Entertainment"];
  const filteredBase = Array.isArray(filteredTxs) ? filteredTxs : [];
  const spendingSource = selectedMonth === "all" ? filteredBase : filteredBase.filter((t) => monthKeyFromISO(t.date) === selectedMonth);
  const expenseTotals = new Map(categories.map((c) => [c, 0]));
  for (const tx of spendingSource) {
    const cat = tx.category || "Uncategorized";
    if (tx.amount < 0 && expenseTotals.has(cat)) {
      expenseTotals.set(cat, (expenseTotals.get(cat) || 0) + Math.abs(tx.amount));
    }
  }
  const barValues = categories.map((c) => Number((expenseTotals.get(c) || 0).toFixed(2)));

  const barGradients = categories.map(() => {
    const g = spendingCanvas.getContext("2d").createLinearGradient(0, 0, 0, spendingCanvas.height || 220);
    g.addColorStop(0, "rgba(139,92,246,0.95)");
    g.addColorStop(1, "rgba(59,130,246,0.78)");
    return g;
  });

  if (spendingBreakdownChartInstance) spendingBreakdownChartInstance.destroy();
  spendingBreakdownChartInstance = new ChartCtor(spendingCanvas.getContext("2d"), {
    type: "bar",
    data: {
      labels: categories,
      datasets: [
        {
          label: "Spending",
          data: barValues,
          backgroundColor: barGradients,
          borderColor: "rgba(139,92,246,0.95)",
          borderWidth: 1,
          borderRadius: 10,
          hoverBackgroundColor: "rgba(96,165,250,0.95)",
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 850, easing: "easeOutQuart" },
      plugins: {
        noDataPlugin: {
          forceShow: spendingSource.length === 0,
          message: "No spending data for this view",
          textColor: tooltipText,
          emojiColor: tooltipText,
        },
        legend: { display: false },
        tooltip: {
          backgroundColor: tooltipBg,
          titleColor: tooltipText,
          bodyColor: tooltipText,
          borderColor: "rgba(59,130,246,0.5)",
          borderWidth: 1,
          padding: 10,
          callbacks: {
            label: (ctx) => ` ${formatCurrency(ctx.parsed.y, state.profile.currency)}`,
          },
        },
      },
      scales: {
        x: {
          ticks: { color: axisColor, maxRotation: 0, minRotation: 0 },
          grid: { color: gridColor, drawBorder: false },
        },
        y: {
          beginAtZero: true,
          ticks: {
            color: axisColor,
            callback: (v) => formatCurrency(Number(v), state.profile.currency),
          },
          grid: { color: gridColor, drawBorder: false },
        },
      },
    },
    plugins: [noDataPlugin],
  });

  const trendSubtitle = getEl("trendSubtitle");
  trendSubtitle.textContent =
    selectedMonth === "all" ? "Last 6 months (running total)" : `Last 6 months including ${monthLabelFromKey(selectedMonth)}`;
}

function renderInsights(state, filteredTxs) {
  const grid = getEl("insightsGrid");
  const cards = computeInsights(filteredTxs, state.profile);
  grid.innerHTML = cards
    .map(
      (c) => `
    <div class="insight">
      <div class="k">${c.k}</div>
      <div class="v mono">${c.v}</div>
      <div class="s">${c.s}</div>
    </div>
  `
    )
    .join("");
}

function setRoleUI(role) {
  const addTxBtn = getEl("addTxBtn");
  addTxBtn.hidden = normalizeRole(role) !== "admin";
}

function txTypeLabel(type) {
  return type === "income" ? "Income" : "Expense";
}

function txTypeClass(type, amount) {
  if (type === "income" || amount > 0) return "pos";
  return "neg";
}

function renderTransactions(state, filteredTxs) {
  const txList = getEl("txList");
  const emptyState = getEl("emptyState");
  const emptyClearBtn = getEl("emptyClearBtn");

  // If no transactions match, show empty state.
  setHidden(emptyClearBtn, false);

  txList.innerHTML = "";
  if (!filteredTxs || filteredTxs.length === 0) {
    setHidden(emptyState, false);
    return;
  }

  setHidden(emptyState, true);

    const role = normalizeRole(state.role);
  for (const t of filteredTxs.slice(0, 120)) {
    const dateText = formatDate(t.date);
    const amountAbs = Math.abs(t.amount);
    const amountClass = txTypeClass(t.type, t.amount);
    const details = t.description ? t.description : "—";
    const canManage = role === "admin";

    const actionsHTML = canManage
      ? `
      <div class="actions">
        <button class="icon-btn" type="button" data-action="edit" data-id="${t.id}" aria-label="Edit transaction">✏️</button>
        <button class="icon-btn" type="button" data-action="delete" data-id="${t.id}" aria-label="Delete transaction">🗑️</button>
      </div>
    `
      : `<div class="actions" aria-hidden="true"><span class="hint-text">View only</span></div>`;

    const row = document.createElement("div");
    row.className = "tx-row";
    row.innerHTML = `
      <div class="mono">${dateText}</div>
      <div style="font-weight: 900; letter-spacing:-0.01em">${details}</div>
      <div class="mono tx-right ${amountClass}">${formatCurrency(amountAbs, state.profile.currency)}</div>
      <div class="mono">${txTypeLabel(t.type)}</div>
      ${actionsHTML}
    `;
    txList.appendChild(row);
  }
}

function openModal({ title, onSubmit, onClose, initialValues, categories, mode }) {
  const modalRoot = getEl("modalRoot");

  const backdrop = document.createElement("div");
  backdrop.className = "modal-backdrop";

  const modal = document.createElement("div");
  modal.className = "modal";
  modal.setAttribute("role", "dialog");
  modal.setAttribute("aria-modal", "true");
  modal.innerHTML = `
    <div class="modal-head">
      <div class="modal-title">${title}</div>
      <button class="btn btn-ghost" type="button" id="modalCloseBtn" aria-label="Close modal">Close</button>
    </div>
    <form class="modal-body" id="txForm">
      <div class="form-grid">
        <div class="form-group">
          <label for="txDate">Date</label>
          <input id="txDate" name="date" type="date" required />
        </div>
        <div class="form-group">
          <label for="txType">Type</label>
          <select id="txType" name="type" required>
            <option value="income">Income</option>
            <option value="expense">Expense</option>
          </select>
        </div>
        <div class="form-group">
          <label for="txDesc">Description</label>
          <input id="txDesc" name="description" type="text" placeholder="e.g. Salary, Rent" required />
        </div>
        <div class="form-group">
          <label for="txCat">Category</label>
          <select id="txCat" name="category" required></select>
        </div>
        <div class="form-group" style="grid-column: span 2;">
          <label for="txAmount">Amount</label>
          <input id="txAmount" name="amount" type="number" inputmode="decimal" min="0.01" step="0.01" placeholder="e.g. 1200.50" required />
          <div class="hint-text">Enter a positive number. The sign is derived from the selected type.</div>
        </div>
      </div>
      <div class="modal-foot">
        <div class="hint-text" id="modalHelpText"></div>
        <div class="btn-row">
          <button class="btn btn-ghost" type="button" id="cancelBtn">Cancel</button>
          <button class="btn btn-primary" type="submit" id="submitBtn">${mode === "edit" ? "Save" : "Add"}</button>
        </div>
      </div>
    </form>
  `;

  backdrop.appendChild(modal);
  modalRoot.innerHTML = "";
  modalRoot.appendChild(backdrop);

  const closeBtn = modal.querySelector("#modalCloseBtn");
  const cancelBtn = modal.querySelector("#cancelBtn");
  const form = modal.querySelector("#txForm");

  const dateInput = modal.querySelector("#txDate");
  const typeInput = modal.querySelector("#txType");
  const descInput = modal.querySelector("#txDesc");
  const catSelect = modal.querySelector("#txCat");
  const amountInput = modal.querySelector("#txAmount");
  const helpText = modal.querySelector("#modalHelpText");

  catSelect.innerHTML = "";
  const cats = distinctSorted(categories || []);
  for (const c of cats) {
    const opt = document.createElement("option");
    opt.value = c;
    opt.textContent = c;
    catSelect.appendChild(opt);
  }
  if (cats.length === 0) {
    const opt = document.createElement("option");
    opt.value = "Uncategorized";
    opt.textContent = "Uncategorized";
    catSelect.appendChild(opt);
  }

  if (initialValues) {
    dateInput.value = initialValues.date ? String(initialValues.date) : "";
    typeInput.value = initialValues.type || "expense";
    descInput.value = initialValues.description || "";
    catSelect.value = initialValues.category || cats[0] || "Uncategorized";
    const abs =
      Number.isFinite(Number(initialValues.amountAbs))
        ? Number(initialValues.amountAbs)
        : Number.isFinite(Number(initialValues.amount))
          ? Math.abs(Number(initialValues.amount))
          : 0;
    amountInput.value = String(abs);
  }

  function close() {
    backdrop.remove();
    modalRoot.innerHTML = "";
    onClose && onClose();
  }

  function validate(values) {
    if (!values.date) return "Date is required.";
    if (!values.description || !values.description.trim()) return "Description is required.";
    if (!values.category) return "Category is required.";
    const amount = Number(values.amount);
    if (!Number.isFinite(amount) || amount <= 0) return "Amount must be a positive number.";
    return null;
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const values = {
      date: form.elements.date.value,
      type: form.elements.type.value,
      description: form.elements.description.value,
      category: form.elements.category.value,
      amount: form.elements.amount.value,
    };
    const err = validate(values);
    helpText.textContent = err || "";
    if (err) return;

    const amountAbs = Number(values.amount);
    const signedAmount = values.type === "income" ? amountAbs : -amountAbs;
    onSubmit &&
      onSubmit({
        date: values.date,
        type: values.type,
        description: values.description.trim(),
        category: values.category,
        amount: signedAmount,
      });
    close();
  });

  closeBtn.addEventListener("click", close);
  cancelBtn.addEventListener("click", close);
  backdrop.addEventListener("click", (e) => {
    if (e.target === backdrop) close();
  });
}

function computeSelectedMonthMeta(state, filteredTxs) {
  const txCount = filteredTxs?.length || 0;
  const selectedMonth = state.filters.month;
  if (selectedMonth === "all") return `${txCount} transactions across all months`;
  return `${txCount} transactions in ${monthLabelFromKey(selectedMonth)}`;
}

export function renderApp({ store }) {
  const roleSelect = getEl("roleSelect");
  const themeToggle = getEl("themeToggle");
  const themeToggleIcon = getEl("themeToggleIcon");

  const monthSelect = getEl("monthSelect");
  const typeSelect = getEl("typeSelect");
  const searchInput = getEl("searchInput");
  const sortSelect = getEl("sortSelect");
  const clearFiltersBtn = getEl("clearFiltersBtn");

  const exportBtn = getEl("exportBtn");
  const addTxBtn = getEl("addTxBtn");

  const overviewMeta = getEl("overviewMeta");
  const insightsCard = document.querySelector(".insights-card");
  const insightsToggle = getEl("insightsToggle");

  const txList = getEl("txList");
  const mobileMq = window.matchMedia("(max-width: 900px)");
  let insightsCollapsed = mobileMq.matches;

  function applyInsightsCollapse() {
    if (!insightsCard) return;
    const shouldCollapse = mobileMq.matches ? insightsCollapsed : false;
    insightsCard.classList.toggle("collapsed", shouldCollapse);
    insightsToggle.setAttribute("aria-expanded", shouldCollapse ? "false" : "true");
    insightsToggle.textContent = shouldCollapse ? "Expand" : "Collapse";
  }

  function onRoleChange() {
    store.dispatch({ type: "setRole", role: normalizeRole(roleSelect.value) });
  }

  function onThemeToggle() {
    const s = store.getState();
    const next = s.theme === "dark" ? "light" : "dark";
    store.dispatch({ type: "setTheme", theme: next });
  }

  function onFilterChange() {
    store.dispatch({
      type: "setFilters",
      filters: {
        query: searchInput.value,
        month: monthSelect.value,
        type: typeSelect.value,
        sort: sortSelect.value,
      },
    });
  }

  function clearFilters() {
    store.dispatch({ type: "resetFilters" });
  }

  roleSelect.addEventListener("change", onRoleChange);
  themeToggle.addEventListener("click", onThemeToggle);

  monthSelect.addEventListener("change", onFilterChange);
  typeSelect.addEventListener("change", onFilterChange);
  searchInput.addEventListener("input", () => {
    // Light debounce for better UX.
    window.clearTimeout(window.__financeSearchDebounce);
    window.__financeSearchDebounce = window.setTimeout(onFilterChange, 120);
  });
  sortSelect.addEventListener("change", onFilterChange);
  clearFiltersBtn.addEventListener("click", clearFilters);
  insightsToggle.addEventListener("click", () => {
    insightsCollapsed = !insightsCollapsed;
    applyInsightsCollapse();
  });

  // Keep sidebar open on larger screens.
  const onViewportChange = () => {
    if (!mobileMq.matches) insightsCollapsed = false;
    applyInsightsCollapse();
  };
  if (typeof mobileMq.addEventListener === "function") {
    mobileMq.addEventListener("change", onViewportChange);
  } else {
    mobileMq.addListener(onViewportChange);
  }
  addTxBtn.addEventListener("click", () => {
    const state = store.getState();
    const categories = categoriesFromTransactions(state.transactions);

    openModal({
      mode: "add",
      title: "Add transaction",
      categories,
      initialValues: {
        date: new Date().toISOString().slice(0, 10),
        type: "expense",
        description: "",
        category: categories[0] || "Uncategorized",
        amountAbs: 0,
      },
      onSubmit: (payload) => {
        store.dispatch({
          type: "addTransaction",
          tx: { id: uid("tx"), ...payload },
        });
      },
    });
  });

  exportBtn.addEventListener("click", () => {
    const state = store.getState();
    const filtered = computeFilteredTransactions(state);
    const csv = createTransactionCSV(filtered, state.profile.currency);
    const stamp = new Date().toISOString().slice(0, 10);
    downloadText(`transactions_${stamp}.csv`, csv, "text/csv");
  });

  txList.addEventListener("click", (e) => {
    const btn = e.target.closest("button");
    if (!btn) return;
    const action = btn.dataset.action;
    const id = btn.dataset.id;
    if (!action || !id) return;

    if (normalizeRole(store.getState().role) !== "admin") return;

    const state = store.getState();
    const tx = state.transactions.find((t) => t.id === id);
    if (!tx) return;

    if (action === "delete") {
      const ok = window.confirm(`Delete transaction "${tx.description}"?`);
      if (!ok) return;
      store.dispatch({ type: "deleteTransaction", id });
      return;
    }

    if (action === "edit") {
      const categories = categoriesFromTransactions(state.transactions);
      openModal({
        mode: "edit",
        title: "Edit transaction",
        categories,
        initialValues: {
          date: String(tx.date),
          type: tx.type,
          description: tx.description,
          category: tx.category,
          amountAbs: Math.abs(tx.amount),
        },
        onSubmit: (payload) => {
          store.dispatch({
            type: "updateTransaction",
            tx: { id: tx.id, ...payload },
          });
        },
      });
    }
  });

  const emptyClearBtn = getEl("emptyClearBtn");
  emptyClearBtn.addEventListener("click", clearFilters);

  function renderAll() {
    const state = store.getState();
    roleSelect.value = normalizeRole(state.role);

    // Ensure filter dropdown options reflect available data.
    updateFilterOptions(state);
    searchInput.value = state.filters.query;
    monthSelect.value = state.filters.month;
    typeSelect.value = state.filters.type;
    sortSelect.value = state.filters.sort;

    updateThemeUI(themeToggle, themeToggleIcon, state.theme);
    setRoleUI(normalizeRole(state.role));
    applyInsightsCollapse();

    // Apply filters for tables/charts.
    const filteredTxs = computeFilteredTransactions(state);

    overviewMeta.textContent = computeSelectedMonthMeta(state, filteredTxs);
    renderSummaryCards(state, filteredTxs);
    renderCharts(state, filteredTxs);
    renderInsights(state, filteredTxs);
    renderTransactions(state, filteredTxs);
  }

  store.subscribe(renderAll);
  renderAll();
}

