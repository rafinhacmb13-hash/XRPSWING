export const $ = (selector, scope = document) => scope.querySelector(selector);
export const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];

export function formatNumber(value, digits = 2) {
  if (value == null || Number.isNaN(Number(value))) return "--";
  return Number(value).toLocaleString("pt-BR", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

export function formatPrice(value) {
  if (value == null || Number.isNaN(Number(value))) return "--";
  const n = Number(value);
  const digits = n >= 1000 ? 2 : n >= 10 ? 4 : 6;
  return n.toLocaleString("pt-BR", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

export function formatCompact(value) {
  if (value == null || Number.isNaN(Number(value))) return "--";
  return Number(value).toLocaleString("pt-BR", {
    notation: "compact",
    maximumFractionDigits: 2
  });
}

export function formatDateTime(input) {
  if (!input) return "--";
  const date = typeof input === "number"
    ? new Date(input < 1e12 ? input * 1000 : input)
    : new Date(input);
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short"
  }).format(date);
}

export function formatTime(input) {
  if (!input) return "--";
  const date = typeof input === "number"
    ? new Date(input < 1e12 ? input * 1000 : input)
    : new Date(input);
  return new Intl.DateTimeFormat("pt-BR", {
    hour: "2-digit",
    minute: "2-digit"
  }).format(date);
}

export function pct(value, digits = 2) {
  if (value == null || Number.isNaN(Number(value))) return "--";
  const n = Number(value);
  const signal = n > 0 ? "+" : "";
  return `${signal}${n.toFixed(digits).replace(".", ",")}%`;
}

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function uid(prefix = "id") {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}_${Date.now().toString(36)}`;
}

export function setText(selector, value) {
  const node = $(selector);
  if (node) node.textContent = value;
}

export function setHTML(selector, value) {
  const node = $(selector);
  if (node) node.innerHTML = value;
}

export function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function readStorage(key, fallback = null) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function writeStorage(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

export function clearStorage(key) {
  localStorage.removeItem(key);
}

export function showToast(message, type = "info") {
  const root = document.getElementById("toastRoot");
  if (!root) return;
  const el = document.createElement("div");
  el.className = `toast ${type}`;
  el.textContent = message;
  root.appendChild(el);
  requestAnimationFrame(() => el.classList.add("visible"));
  setTimeout(() => {
    el.classList.remove("visible");
    setTimeout(() => el.remove(), 220);
  }, 2800);
}

export function withLoading(button, labelLoading = "Carregando...") {
  if (!button) return () => {};
  const original = button.dataset.originalLabel || button.textContent;
  button.dataset.originalLabel = original;
  button.disabled = true;
  button.textContent = labelLoading;
  return () => {
    button.disabled = false;
    button.textContent = original;
  };
}

export function requireAuthOrRedirect() {
  const session = readStorage(window.APP_CONFIG.STORAGE_KEYS.session);
  if (!session) {
    window.location.href = "./login.html";
    return null;
  }
  return session;
}

export function asLineData(candles) {
  return candles.map((c) => ({ time: c.time, value: c.close }));
}

export function normalizeSeries(candles) {
  if (!candles?.length) return [];
  const base = candles[0].close || 1;
  return candles.map((c) => ({
    time: c.time,
    value: Number(((c.close / base) * 100).toFixed(2))
  }));
}

export function nearestCandleTime(candles, timestampSeconds) {
  if (!candles?.length) return Math.floor(Date.now() / 1000);
  return candles.reduce((best, current) => {
    const bestDiff = Math.abs(best.time - timestampSeconds);
    const curDiff = Math.abs(current.time - timestampSeconds);
    return curDiff < bestDiff ? current : best;
  }).time;
}

export function getRootUrl() {
  return window.APP_CONFIG.APPS_SCRIPT_URL?.trim();
}

export function inDemoMode() {
  return !getRootUrl() || window.APP_CONFIG.DEMO_MODE === true && !getRootUrl();
}

export function createBadge(label, variant = "neutral") {
  return `<span class="badge ${variant}">${label}</span>`;
}
