import { getSession } from "./auth.js";
import { buildSignalPackage } from "./signal-engine.js";
import { getRootUrl, inDemoMode, readStorage, uid, writeStorage } from "./utils.js";

const POSITIONS_KEY = window.APP_CONFIG.STORAGE_KEYS.positions;
const ANNOTATIONS_KEY = window.APP_CONFIG.STORAGE_KEYS.annotations;

async function getJSON(url) {
  const response = await fetch(url, { cache: "no-store" });
  return response.json();
}

async function postJSON(payload) {
  const response = await fetch(getRootUrl(), {
    method: "POST",
    body: JSON.stringify(payload),
    cache: "no-store"
  });
  return response.json();
}

export async function fetchDashboardMarket(interval = window.APP_CONFIG.DEFAULT_INTERVAL, limit = window.APP_CONFIG.DEFAULT_LIMIT) {
  if (inDemoMode()) {
    const data = await getJSON("./data/demo-market.json");
    return enrichMarketResponse(data);
  }
  const url = `${getRootUrl()}?action=marketBundle&interval=${encodeURIComponent(interval)}&limit=${encodeURIComponent(limit)}`;
  const data = await getJSON(url);
  return enrichMarketResponse(data);
}

function enrichMarketResponse(data) {
  if (!data?.xrp?.candles || !data?.btc?.candles) return data;
  return {
    ...data,
    xrp: {
      ...data.xrp,
      signals: buildSignalPackage(data.xrp.candles, data.xrp.aggTrades || [])
    },
    btc: {
      ...data.btc,
      signals: buildSignalPackage(data.btc.candles, data.btc.aggTrades || [])
    }
  };
}

export async function fetchNews() {
  if (inDemoMode()) {
    return getJSON("./data/demo-news.json");
  }
  const query = encodeURIComponent(window.APP_CONFIG.NEWS_QUERY);
  const url = `${getRootUrl()}?action=news&query=${query}&_=${Date.now()}`;
  return getJSON(url);
}

export async function fetchPositions() {
  const session = getSession();
  if (inDemoMode()) {
    return { ok: true, items: readStorage(POSITIONS_KEY, []) };
  }
  if (!session?.token) return { ok: false, items: [] };
  const url = `${getRootUrl()}?action=positions&token=${encodeURIComponent(session.token)}`;
  return getJSON(url);
}

export async function savePosition(position) {
  const session = getSession();
  if (inDemoMode()) {
    const list = readStorage(POSITIONS_KEY, []);
    const row = { id: uid("pos"), createdAt: new Date().toISOString(), ...position };
    list.unshift(row);
    writeStorage(POSITIONS_KEY, list);
    return { ok: true, item: row };
  }
  return postJSON({
    action: "savePosition",
    token: session?.token,
    position
  });
}

export async function deletePosition(id) {
  const session = getSession();
  if (inDemoMode()) {
    const list = readStorage(POSITIONS_KEY, []).filter((item) => item.id !== id);
    writeStorage(POSITIONS_KEY, list);
    return { ok: true };
  }
  return postJSON({
    action: "deletePosition",
    token: session?.token,
    id
  });
}

export async function fetchAnnotations() {
  const session = getSession();
  if (inDemoMode()) {
    return { ok: true, items: readStorage(ANNOTATIONS_KEY, []) };
  }
  if (!session?.token) return { ok: false, items: [] };
  const url = `${getRootUrl()}?action=annotations&token=${encodeURIComponent(session.token)}`;
  return getJSON(url);
}

export async function saveAnnotation(annotation) {
  const session = getSession();
  if (inDemoMode()) {
    const list = readStorage(ANNOTATIONS_KEY, []);
    const row = { id: uid("ann"), createdAt: new Date().toISOString(), ...annotation };
    list.unshift(row);
    writeStorage(ANNOTATIONS_KEY, list);
    return { ok: true, item: row };
  }
  return postJSON({
    action: "saveAnnotation",
    token: session?.token,
    annotation
  });
}

export async function deleteAnnotation(id) {
  const session = getSession();
  if (inDemoMode()) {
    const list = readStorage(ANNOTATIONS_KEY, []).filter((item) => item.id !== id);
    writeStorage(ANNOTATIONS_KEY, list);
    return { ok: true };
  }
  return postJSON({
    action: "deleteAnnotation",
    token: session?.token,
    id
  });
}
