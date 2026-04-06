export function createTransactionCSV(transactions, currency = "USD") {
  const rows = Array.isArray(transactions) ? transactions : [];
  const header = ["Date", "Description", "Type", `Amount (${currency})`];
  const lines = [header.join(",")];

  for (const t of rows) {
    const date = String(t.date ?? "");
    const desc = String(t.description ?? "");
    const type = String(t.type ?? (t.amount < 0 ? "expense" : "income"));
    const amountAbs = Math.abs(Number(t.amount ?? 0));

    const fields = [date, desc, type, amountAbs.toFixed(2)];
    const escaped = fields.map((f) => {
      const s = String(f);
      if (/[,"\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
      return s;
    });
    lines.push(escaped.join(","));
  }

  return lines.join("\n");
}

