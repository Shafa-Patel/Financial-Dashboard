import { uid } from "./utils.js";

export const currency = "USD";

export const defaultProfile = {
  startingBalance: 12500,
  currency,
  ownerName: "Alex",
};

const t = (partial) => ({
  id: uid("tx"),
  ...partial,
});

// Amount rules:
// - Store `amount` as signed number: income is positive, expense is negative.
// - `type` duplicates sign for UI clarity.
export const mockTransactions = [
  t({ date: "2026-01-03", description: "Paycheck", category: "Salary", type: "income", amount: 4200 }),
  t({ date: "2026-01-05", description: "Electricity bill", category: "Utilities", type: "expense", amount: -132.45 }),
  t({ date: "2026-01-08", description: "Groceries", category: "Groceries", type: "expense", amount: -248.19 }),
  t({ date: "2026-01-10", description: "Gym membership", category: "Health", type: "expense", amount: -58.0 }),
  t({ date: "2026-01-15", description: "Coffee with friends", category: "Dining", type: "expense", amount: -18.75 }),
  t({ date: "2026-01-20", description: "Rent", category: "Housing", type: "expense", amount: -1600 }),
  t({ date: "2026-01-24", description: "Transfer to savings", category: "Savings", type: "expense", amount: -500 }),

  t({ date: "2026-02-03", description: "Paycheck", category: "Salary", type: "income", amount: 4200 }),
  t({ date: "2026-02-07", description: "Internet bill", category: "Utilities", type: "expense", amount: -64.99 }),
  t({ date: "2026-02-09", description: "Groceries", category: "Groceries", type: "expense", amount: -214.2 }),
  t({ date: "2026-02-11", description: "Pharmacy", category: "Health", type: "expense", amount: -39.4 }),
  t({ date: "2026-02-14", description: "Dinner out", category: "Dining", type: "expense", amount: -72.9 }),
  t({ date: "2026-02-20", description: "Rent", category: "Housing", type: "expense", amount: -1600 }),
  t({ date: "2026-02-26", description: "Transfer to savings", category: "Savings", type: "expense", amount: -620 }),

  t({ date: "2026-03-03", description: "Paycheck", category: "Salary", type: "income", amount: 4300 }),
  t({ date: "2026-03-06", description: "Water bill", category: "Utilities", type: "expense", amount: -41.6 }),
  t({ date: "2026-03-08", description: "Groceries", category: "Groceries", type: "expense", amount: -266.33 }),
  t({ date: "2026-03-12", description: "Movie night", category: "Entertainment", type: "expense", amount: -28.5 }),
  t({ date: "2026-03-18", description: "Dinner out", category: "Dining", type: "expense", amount: -91.2 }),
  t({ date: "2026-03-20", description: "Rent", category: "Housing", type: "expense", amount: -1600 }),
  t({ date: "2026-03-27", description: "Transfer to savings", category: "Savings", type: "expense", amount: -740 }),

  t({ date: "2026-04-01", description: "Paycheck", category: "Salary", type: "income", amount: 4300 }),
  t({ date: "2026-04-04", description: "Electricity bill", category: "Utilities", type: "expense", amount: -148.9 }),
  t({ date: "2026-04-06", description: "Groceries", category: "Groceries", type: "expense", amount: -231.75 }),
  t({ date: "2026-04-09", description: "Doctor copay", category: "Health", type: "expense", amount: -55.0 }),
  t({ date: "2026-04-12", description: "Streaming subscription", category: "Entertainment", type: "expense", amount: -16.99 }),
  t({ date: "2026-04-18", description: "Dinner out", category: "Dining", type: "expense", amount: -64.25 }),
  t({ date: "2026-04-20", description: "Rent", category: "Housing", type: "expense", amount: -1600 }),
];

export function categoriesFromTransactions(transactions) {
  return Array.from(new Set(transactions.map((t) => t.category))).sort((a, b) => a.localeCompare(b));
}

