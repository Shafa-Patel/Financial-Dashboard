import { monthKeyFromISO } from "./utils.js";

// We keep computations isolated so UI stays simpler.

function safePercentChange(curr, prev) {
  if (!Number.isFinite(curr) || !Number.isFinite(prev)) return null;
  if (prev === 0) return curr === 0 ? 0 : null;
  return ((curr - prev) / Math.abs(prev)) * 100;
}

function sumBy(transactions, predicate) {
  return transactions.filter(predicate).reduce((acc, t) => acc + t.amount, 0);
}

export function computeInsights(transactions, profile) {
  const txs = Array.isArray(transactions) ? transactions : [];
  if (txs.length === 0) {
    return [
      { k: "Highest spending category", v: "—", s: "No data yet." },
      { k: "Monthly comparison", v: "—", s: "Add transactions to see trends." },
      { k: "Observation", v: "—", s: "Once you have data, you will get actionable notes here." },
    ];
  }

  // Highest spending category (overall expenses)
  const expenses = txs.filter((t) => t.type === "expense" || t.amount < 0);
  const byCat = new Map();
  for (const t of expenses) {
    const key = t.category || "Uncategorized";
    byCat.set(key, (byCat.get(key) || 0) + Math.abs(t.amount));
  }
  let highest = null;
  for (const [cat, total] of byCat.entries()) {
    if (!highest || total > highest.total) highest = { cat, total };
  }

  // Monthly comparison (last two months in data)
  const monthKeys = Array.from(new Set(txs.map((t) => monthKeyFromISO(t.date)))).sort();
  const last = monthKeys.slice(-2);
  const lastKey = last[1];
  const prevKey = last[0];

  const monthIncome = (k) => sumBy(txs, (t) => monthKeyFromISO(t.date) === k && t.amount > 0);
  const monthExpenses = (k) => Math.abs(sumBy(txs, (t) => monthKeyFromISO(t.date) === k && t.amount < 0));
  const incomeCurr = monthIncome(lastKey);
  const expenseCurr = monthExpenses(lastKey);
  const incomePrev = monthIncome(prevKey);
  const expensePrev = monthExpenses(prevKey);

  const incomePct = safePercentChange(incomeCurr, incomePrev);
  const expensePct = safePercentChange(expenseCurr, expensePrev);
  const netCurr = incomeCurr - expenseCurr;
  const netPrev = incomePrev - expensePrev;
  const netPct = safePercentChange(netCurr, netPrev);

  const coverage = incomeCurr === 0 ? null : (netCurr / incomeCurr) * 100;

  const highestV = highest ? `${highest.cat} (${new Intl.NumberFormat(undefined, { style: "currency", currency: profile?.currency || "USD", maximumFractionDigits: 2 }).format(highest.total)})` : "—";
  const coverageV = coverage === null ? "—" : `${coverage.toFixed(1)}% remaining after expenses`;

  const incomeLine = incomePct === null ? "New month income." : `Income ${incomePct >= 0 ? "up" : "down"} ${Math.abs(incomePct).toFixed(1)}% MoM.`;
  const expenseLine = expensePct === null ? "New month expenses." : `Expenses ${expensePct >= 0 ? "up" : "down"} ${Math.abs(expensePct).toFixed(1)}% MoM.`;

  const obsParts = [];
  if (netCurr >= 0) obsParts.push("You’re running a net positive month.");
  else obsParts.push("This month is net negative (expenses exceed income).");
  if (coverage !== null && coverage >= 40) obsParts.push("Your income comfortably covers spending.");
  else if (coverage !== null && coverage < 40) obsParts.push("Spending is close to or exceeding income—watch discretionary categories.");
  if (highest) obsParts.push(`Biggest cost driver is ${highest.cat}.`);

  return [
    {
      k: "Highest spending category",
      v: highestV,
      s: highest ? `Total spending on ${highest.cat} across all months.` : "—",
    },
    {
      k: "Monthly comparison",
      v: lastKey ? `Net: ${netCurr >= 0 ? "+" : ""}${new Intl.NumberFormat(undefined, { style: "currency", currency: profile?.currency || "USD", maximumFractionDigits: 2 }).format(netCurr)}` : "—",
      s: lastKey
        ? `${incomeLine} ${expenseLine}`
        : "—",
    },
    {
      k: "Observation",
      v: coverageV,
      s: obsParts.join(" "),
    },
  ];
}

