import { monthLabelFromKey } from "./utils.js";

function setupCanvas(canvas) {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  const width = Math.max(320, Math.floor(rect.width));
  const height = Math.max(180, Math.floor(rect.height || 220));
  canvas.width = Math.floor(width * dpr);
  canvas.height = Math.floor(height * dpr);
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, width, height };
}

function drawEmpty(ctx, width, height, message) {
  ctx.save();
  ctx.fillStyle = "rgba(255,255,255,0.65)";
  ctx.font = "700 14px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(message, width / 2, height / 2);
  ctx.restore();
}

function niceDomain(min, max) {
  if (!Number.isFinite(min) || !Number.isFinite(max)) return { min: 0, max: 1 };
  if (min === max) return { min: min - 1, max: max + 1 };
  const pad = (max - min) * 0.12;
  return { min: min - pad, max: max + pad };
}

export function drawLineChart(canvas, series) {
  // series: [{ label, value }]
  const { ctx, width, height } = setupCanvas(canvas);
  ctx.clearRect(0, 0, width, height);

  const margin = { l: 42, r: 16, t: 18, b: 30 };
  const plotW = width - margin.l - margin.r;
  const plotH = height - margin.t - margin.b;

  // Background grid
  const gridLines = 4;
  ctx.lineWidth = 1;
  for (let i = 0; i <= gridLines; i++) {
    const y = margin.t + (plotH * i) / gridLines;
    ctx.strokeStyle = "rgba(255,255,255,0.08)";
    ctx.beginPath();
    ctx.moveTo(margin.l, y);
    ctx.lineTo(margin.l + plotW, y);
    ctx.stroke();
  }

  if (!series || series.length < 2) {
    drawEmpty(ctx, width, height, "Not enough data");
    return;
  }

  const values = series.map((p) => p.value);
  const domain = niceDomain(Math.min(...values), Math.max(...values));

  // Axis labels (only endpoints)
  ctx.fillStyle = "rgba(255,255,255,0.7)";
  ctx.font = "700 12px system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(series[0].label, margin.l, margin.t + plotH + 20);
  ctx.textAlign = "right";
  ctx.fillText(series[series.length - 1].label, margin.l + plotW, margin.t + plotH + 20);

  const xFor = (i) => margin.l + (plotW * i) / (series.length - 1);
  const yFor = (v) => margin.t + (plotH * (domain.max - v)) / (domain.max - domain.min);

  // Line + area
  ctx.beginPath();
  series.forEach((p, i) => {
    const x = xFor(i);
    const y = yFor(p.value);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });

  const primary = getComputedStyle(document.body).getPropertyValue("--primary") || "#6ee7ff";
  const primary2 = getComputedStyle(document.body).getPropertyValue("--primary2") || "#7c3aed";

  // Area fill
  ctx.lineTo(margin.l + plotW, margin.t + plotH);
  ctx.lineTo(margin.l, margin.t + plotH);
  ctx.closePath();
  const grad = ctx.createLinearGradient(0, margin.t, 0, margin.t + plotH);
  grad.addColorStop(0, "rgba(110,231,255,0.25)");
  grad.addColorStop(1, "rgba(124,58,237,0.03)");
  ctx.fillStyle = grad;
  ctx.fill();

  // Stroke
  ctx.beginPath();
  series.forEach((p, i) => {
    const x = xFor(i);
    const y = yFor(p.value);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.strokeStyle = primary2;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Points
  ctx.fillStyle = primary;
  series.forEach((p, i) => {
    const x = xFor(i);
    const y = yFor(p.value);
    ctx.beginPath();
    ctx.arc(x, y, 3.5, 0, Math.PI * 2);
    ctx.fill();
  });
}

export function drawBarChart(canvas, bars) {
  // bars: [{ label, value }]
  const { ctx, width, height } = setupCanvas(canvas);
  ctx.clearRect(0, 0, width, height);

  const margin = { l: 14, r: 14, t: 18, b: 28 };
  const plotW = width - margin.l - margin.r;
  const plotH = height - margin.t - margin.b;

  ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const y = margin.t + (plotH * i) / 4;
    ctx.strokeStyle = "rgba(255,255,255,0.08)";
    ctx.beginPath();
    ctx.moveTo(margin.l, y);
    ctx.lineTo(margin.l + plotW, y);
    ctx.stroke();
  }

  if (!bars || bars.length === 0) {
    drawEmpty(ctx, width, height, "No expenses in this view");
    return;
  }

  const values = bars.map((b) => b.value);
  const max = Math.max(...values, 1);
  const primary = getComputedStyle(document.body).getPropertyValue("--primary") || "#6ee7ff";
  const primary2 = getComputedStyle(document.body).getPropertyValue("--primary2") || "#7c3aed";

  const barGap = Math.max(8, plotW * 0.02);
  const barW = (plotW - barGap * (bars.length - 1)) / bars.length;

  ctx.textAlign = "center";
  ctx.fillStyle = "rgba(255,255,255,0.7)";
  ctx.font = "700 12px system-ui, sans-serif";

  bars.forEach((b, i) => {
    const h = (plotH * b.value) / max;
    const x = margin.l + i * (barW + barGap);
    const y = margin.t + (plotH - h);

    const grad = ctx.createLinearGradient(0, y, 0, y + h);
    grad.addColorStop(0, "rgba(124,58,237,0.75)");
    grad.addColorStop(1, "rgba(110,231,255,0.35)");

    ctx.fillStyle = grad;
    ctx.strokeStyle = "rgba(255,255,255,0.08)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    const r = 10;
    const ww = barW;
    const hh = h;
    // Rounded rect
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + ww, y, x + ww, y + hh, r);
    ctx.arcTo(x + ww, y + hh, x, y + hh, r);
    ctx.arcTo(x, y + hh, x, y, r);
    ctx.arcTo(x, y, x + ww, y, r);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    const label = String(b.label);
    const trimmed = label.length > 12 ? label.slice(0, 11) + "…" : label;
    ctx.fillText(trimmed, x + barW / 2, margin.t + plotH + 18);
  });
}

export function buildTrendSeries(transactions, startingBalance = 0, monthsBack = 6) {
  // Returns [{label, value}] where value is running balance at the END of each month.
  if (!Array.isArray(transactions) || transactions.length === 0) return [];

  const byDate = [...transactions].sort((a, b) => new Date(a.date) - new Date(b.date));
  const monthKeys = distinctMonthKeys(byDate);
  const lastKeys = monthKeys.slice(-monthsBack);

  const totalsByMonth = new Map();
  for (const tx of byDate) {
    const k = monthKeyFromISO(tx.date);
    totalsByMonth.set(k, (totalsByMonth.get(k) || 0) + tx.amount);
  }

  let running = startingBalance;
  const inLastWindow = new Set(lastKeys);
  const series = [];
  for (const k of monthKeys) {
    running += totalsByMonth.get(k) || 0;
    if (inLastWindow.has(k)) {
      series.push({ label: monthLabelFromKey(k), value: running });
    }
  }

  return series;
}

function monthKeyFromISO(iso) {
  const d = iso instanceof Date ? iso : new Date(iso);
  if (Number.isNaN(d.getTime())) return "Invalid";
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function distinctMonthKeys(transactions) {
  return Array.from(new Set(transactions.map((t) => monthKeyFromISO(t.date)))).sort((a, b) => {
    const [ay, am] = a.split("-").map(Number);
    const [by, bm] = b.split("-").map(Number);
    if (ay !== by) return ay - by;
    return am - bm;
  });
}

