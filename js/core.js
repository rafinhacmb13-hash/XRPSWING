(function () {
  const APP = {};
  const storageKeys = {
    session: "xrp_radar_session",
    positions: "xrp_radar_positions",
    annotations: "xrp_radar_annotations",
    trades: "xrp_radar_trades",
    alerts: "xrp_radar_alerts"
  };

  APP.$ = (selector, root) => (root || document).querySelector(selector);
  APP.$$ = (selector, root) => Array.from((root || document).querySelectorAll(selector));
  APP.getRootUrl = function () {
    return (window.APP_CONFIG && window.APP_CONFIG.APPS_SCRIPT_URL || "").trim();
  };
  APP.inDemoMode = function () {
    return !APP.getRootUrl() || (window.APP_CONFIG && window.APP_CONFIG.DEMO_MODE === true);
  };
  APP.isFileMode = function () {
    return window.location.protocol === "file:";
  };
  APP.formatPrice = function (value) {
    const num = Number(value || 0);
    return num.toLocaleString("pt-BR", { minimumFractionDigits: 4, maximumFractionDigits: 4 });
  };
  APP.formatCompact = function (value) {
    const num = Number(value || 0);
    return num.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
  };
  APP.formatPercent = function (value) {
    const num = Number(value || 0);
    return `${num >= 0 ? "+" : ""}${num.toFixed(2)}%`;
  };
  APP.formatDateTime = function (value) {
    if (!value) return "--";
    const date = typeof value === "number" ? new Date(value * 1000) : new Date(value);
    if (Number.isNaN(date.getTime())) return "--";
    return date.toLocaleString("pt-BR");
  };
  APP.formatTime = function (value) {
    if (!value) return "--";
    const date = typeof value === "number" ? new Date(value * 1000) : new Date(value);
    if (Number.isNaN(date.getTime())) return "--";
    return date.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  };
  APP.slugId = function () {
    return `${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
  };
  APP.toast = function (message, type) {
    const root = document.getElementById("toastRoot");
    if (!root) return;
    const node = document.createElement("div");
    node.className = `toast ${type || "success"}`;
    node.textContent = message;
    root.appendChild(node);
    requestAnimationFrame(() => node.classList.add("visible"));
    setTimeout(() => {
      node.classList.remove("visible");
      setTimeout(() => node.remove(), 180);
    }, 2800);
  };
  APP.setLocal = function (key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  };
  APP.getLocal = function (key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (error) {
      return fallback;
    }
  };
  APP.getSession = function () {
    return APP.getLocal(storageKeys.session, null);
  };
  APP.setSession = function (session) {
    APP.setLocal(storageKeys.session, session);
  };
  APP.clearSession = function () {
    localStorage.removeItem(storageKeys.session);
  };
  APP.logout = function () {
    APP.clearSession();
    window.location.href = "./login.html";
  };
  APP.getDemoUsers = function () {
    return [
      { username: "demo", password: "demo123", name: "Usuário Demo" },
      { username: "admin", password: "admin123", name: "Administrador" }
    ];
  };
  APP.login = function (username, password) {
    if (APP.inDemoMode() || APP.isFileMode()) {
      const user = APP.getDemoUsers().find(
        (item) => item.username.toLowerCase() === String(username || "").trim().toLowerCase() && item.password === String(password || "").trim()
      );
      if (!user) return Promise.resolve({ ok: false, error: "Usuário ou senha inválidos no modo demo." });
      const token = `demo_${APP.slugId()}`;
      const session = { token, user: { username: user.username, name: user.name }, expiresAt: Date.now() + (1000 * 60 * 60 * 24 * 7) };
      APP.setSession(session);
      return Promise.resolve({ ok: true, ...session });
    }
    return APP.apiPost({ action: "login", username, password }).then((result) => {
      if (result.ok) {
        const session = { token: result.token, user: result.user, expiresAt: result.expiresAt };
        APP.setSession(session);
      }
      return result;
    });
  };
  APP.requireAuth = function () {
    const session = APP.getSession();
    if (!session) {
      if (APP.inDemoMode() || APP.isFileMode()) {
        const demo = { token: `demo_${APP.slugId()}`, user: { username: "demo", name: "Usuário Demo" }, expiresAt: Date.now() + (1000 * 60 * 60 * 24 * 7) };
        APP.setSession(demo);
        return demo;
      }
      window.location.href = "./login.html";
      return null;
    }
    if (session.expiresAt && Number(session.expiresAt) < Date.now()) {
      APP.clearSession();
      window.location.href = "./login.html";
      return null;
    }
    return session;
  };
  APP.getHeaders = function () {
    return { "Content-Type": "text/plain;charset=utf-8" };
  };
  APP.apiGet = function (params) {
    const root = APP.getRootUrl();
    if (!root) throw new Error("APPS_SCRIPT_URL não configurada.");
    const url = new URL(root);
    Object.entries(params || {}).forEach(([key, value]) => {
      if (typeof value !== "undefined" && value !== null) url.searchParams.set(key, value);
    });
    url.searchParams.set("_", Date.now());
    return fetch(url.toString(), { method: "GET", cache: "no-store" }).then((res) => res.json());
  };
  APP.apiPost = function (payload) {
    const root = APP.getRootUrl();
    if (!root) throw new Error("APPS_SCRIPT_URL não configurada.");
    return fetch(root, {
      method: "POST",
      headers: APP.getHeaders(),
      body: JSON.stringify(payload)
    }).then((res) => res.json());
  };
  APP.getDemoMarket = function () { return Promise.resolve(window.DEMO_MARKET); };
  APP.getDemoNews = function () { return Promise.resolve(window.DEMO_NEWS); };
  APP.fetchJson = function (url) {
    return fetch(url, { method: "GET", cache: "no-store" }).then((res) => {
      if (!res.ok) throw new Error("Falha ao buscar " + url);
      return res.json();
    });
  };
  APP.getPublicSymbolData = function (symbol, interval, limit) {
    const root = "https://data-api.binance.vision/api/v3";
    const klinesUrl = `${root}/klines?symbol=${encodeURIComponent(symbol)}&interval=${encodeURIComponent(interval || "15m")}&limit=${encodeURIComponent(limit || 240)}`;
    const tickerUrl = `${root}/ticker/24hr?symbol=${encodeURIComponent(symbol)}`;
    const bookUrl = `${root}/ticker/bookTicker?symbol=${encodeURIComponent(symbol)}`;
    const tradesUrl = `${root}/aggTrades?symbol=${encodeURIComponent(symbol)}&limit=250`;
    return Promise.all([
      APP.fetchJson(klinesUrl),
      APP.fetchJson(tickerUrl),
      APP.fetchJson(bookUrl),
      APP.fetchJson(tradesUrl).catch(() => [])
    ]).then(([klinesRaw, tickerRaw, bookRaw, tradesRaw]) => ({
      ok: true,
      source: "binance-public",
      symbol,
      interval: interval || "15m",
      candles: (Array.isArray(klinesRaw) ? klinesRaw : []).map((k) => ({
        time: Math.floor(Number(k[0]) / 1000),
        open: Number(k[1]),
        high: Number(k[2]),
        low: Number(k[3]),
        close: Number(k[4]),
        volume: Number(k[5])
      })),
      ticker: {
        price: Number((tickerRaw || {}).lastPrice || 0),
        changePct: Number((tickerRaw || {}).priceChangePercent || 0),
        bid: Number((bookRaw || {}).bidPrice || 0),
        ask: Number((bookRaw || {}).askPrice || 0),
        high24h: Number((tickerRaw || {}).highPrice || 0),
        low24h: Number((tickerRaw || {}).lowPrice || 0),
        volume24h: Number((tickerRaw || {}).volume || 0)
      },
      aggTrades: Array.isArray(tradesRaw) ? tradesRaw : []
    }));
  };
  APP.getPublicFx = function () {
    const url = "https://economia.awesomeapi.com.br/json/last/USD-BRL";
    return APP.fetchJson(url).then((raw) => ({
      ok: true,
      source: "awesomeapi",
      symbol: "USDBRL",
      ticker: {
        price: Number((((raw || {})["USDBRL"]) || {}).bid || 0),
        high24h: Number((((raw || {})["USDBRL"]) || {}).high || 0),
        low24h: Number((((raw || {})["USDBRL"]) || {}).low || 0),
        changePct: Number((((raw || {})["USDBRL"]) || {}).pctChange || 0)
      },
      candles: [],
      aggTrades: []
    }));
  };
  APP.getAutoRefreshMs = function (fallback) {
    return Number((window.APP_CONFIG && window.APP_CONFIG.AUTO_REFRESH_MS) || fallback || 30000);
  };
  APP.setSyncStatus = function (text, isError) {
    const node = document.getElementById("syncMode");
    if (!node) return;
    node.textContent = text;
    node.classList.toggle("error", Boolean(isError));
  };
  APP.startAutoRefresh = function (loader, options) {
    const opts = options || {};
    let timer = null;
    let loading = false;
    let stopped = false;
    const intervalMs = Math.max(5000, Number(opts.intervalMs || APP.getAutoRefreshMs()));
    const run = function (silent) {
      if (loading || stopped) return Promise.resolve();
      loading = true;
      if (!silent) APP.setSyncStatus("Atualizando dados...");
      return Promise.resolve()
        .then(loader)
        .then(function () {
          APP.setSyncStatus("Atualizado " + new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }));
        })
        .catch(function (error) {
          console.error(error);
          APP.setSyncStatus("Falha ao sincronizar", true);
          if (!silent) APP.toast(opts.errorMessage || "Falha ao atualizar dados.", "error");
        })
        .finally(function () { loading = false; });
    };
    run(false);
    timer = setInterval(function () { run(true); }, intervalMs);
    document.addEventListener("visibilitychange", function () {
      if (!document.hidden) run(true);
    });
    window.addEventListener("online", function () { run(true); });
    return function stopAutoRefresh() { stopped = true; if (timer) clearInterval(timer); };
  };

  APP.getPublicMarketBundle = function (interval, limit) {
    return Promise.all([
      APP.getPublicSymbolData("XRPBRL", interval, limit),
      APP.getPublicSymbolData("BTCBRL", interval, limit),
      APP.getPublicSymbolData("XRPUSDT", interval, limit),
      APP.getPublicFx().catch(() => APP.getPublicSymbolData("USDTBRL", interval, Math.min(Number(limit || 240), 60)))
    ]).then(([xrp, btc, xrpUsd, usdBrl]) => ({
      ok: true,
      generatedAt: new Date().toISOString(),
      mode: "public-live",
      xrp,
      btc,
      xrpUsd,
      usdBrl
    }));
  };
  APP.getMarketBundle = function (interval, limit) {
    const i = interval || "15m";
    const l = limit || 240;
    if (APP.getRootUrl()) return APP.apiGet({ action: "marketBundle", interval: i, limit: l }).catch(() => APP.getPublicMarketBundle(i, l)).catch(() => APP.getDemoMarket());
    return APP.getPublicMarketBundle(i, l).catch(() => APP.getDemoMarket());
  };
  APP.getNews = function (query) {
    if (APP.getRootUrl()) return APP.apiGet({ action: "news", query: query || "XRP Ripple Brasil Bitcoin" }).catch(() => APP.getDemoNews());
    return APP.getDemoNews();
  };
  APP.getPositions = function () {
    const session = APP.requireAuth();
    if (!session) return Promise.resolve([]);
    if (APP.inDemoMode() || APP.isFileMode()) return Promise.resolve(APP.getLocal(storageKeys.positions, []));
    return APP.apiGet({ action: "positions", token: session.token }).then((res) => res.items || []).catch(() => []);
  };
  APP.savePosition = function (position) {
    const session = APP.requireAuth();
    if (!session) return Promise.resolve({ ok: false, error: "Sem sessão." });
    if (APP.inDemoMode() || APP.isFileMode()) {
      const items = APP.getLocal(storageKeys.positions, []);
      const next = [{ id: APP.slugId(), username: session.user.username, createdAt: new Date().toISOString(), ...position }, ...items];
      APP.setLocal(storageKeys.positions, next);
      return Promise.resolve({ ok: true });
    }
    return APP.apiPost({ action: "savePosition", token: session.token, position });
  };
  APP.deletePosition = function (id) {
    const session = APP.requireAuth();
    if (!session) return Promise.resolve({ ok: false, error: "Sem sessão." });
    if (APP.inDemoMode() || APP.isFileMode()) {
      const items = APP.getLocal(storageKeys.positions, []).filter((item) => item.id !== id);
      APP.setLocal(storageKeys.positions, items);
      return Promise.resolve({ ok: true });
    }
    return APP.apiPost({ action: "deletePosition", token: session.token, id });
  };
  APP.getAnnotations = function () {
    const session = APP.requireAuth();
    if (!session) return Promise.resolve([]);
    if (APP.inDemoMode() || APP.isFileMode()) return Promise.resolve(APP.getLocal(storageKeys.annotations, []));
    return APP.apiGet({ action: "annotations", token: session.token }).then((res) => res.items || []).catch(() => []);
  };
  APP.saveAnnotation = function (annotation) {
    const session = APP.requireAuth();
    if (!session) return Promise.resolve({ ok: false, error: "Sem sessão." });
    if (APP.inDemoMode() || APP.isFileMode()) {
      const items = APP.getLocal(storageKeys.annotations, []);
      const next = [{ id: APP.slugId(), username: session.user.username, createdAt: new Date().toISOString(), ...annotation }, ...items];
      APP.setLocal(storageKeys.annotations, next);
      return Promise.resolve({ ok: true });
    }
    return APP.apiPost({ action: "saveAnnotation", token: session.token, annotation });
  };
  APP.deleteAnnotation = function (id) {
    const session = APP.requireAuth();
    if (!session) return Promise.resolve({ ok: false, error: "Sem sessão." });
    if (APP.inDemoMode() || APP.isFileMode()) {
      const items = APP.getLocal(storageKeys.annotations, []).filter((item) => item.id !== id);
      APP.setLocal(storageKeys.annotations, items);
      return Promise.resolve({ ok: true });
    }
    return APP.apiPost({ action: "deleteAnnotation", token: session.token, id });
  };
  APP.sum = function (items) { return items.reduce((acc, item) => acc + Number(item || 0), 0); };
  APP.normalizeSeries = function (candles) {
    if (!candles || !candles.length) return [];
    const base = Number(candles[0].close || 1);
    return candles.map((item) => ({ time: item.time, value: (Number(item.close || 0) / base) * 100 }));
  };
  APP.calcVWAP = function (candles) {
    if (!candles || !candles.length) return 0;
    let pv = 0, vol = 0;
    candles.forEach((c) => {
      const tp = (Number(c.high) + Number(c.low) + Number(c.close)) / 3;
      const v = Number(c.volume || 0);
      pv += tp * v; vol += v;
    });
    return vol ? pv / vol : Number(candles[candles.length - 1].close || 0);
  };
  APP.buildAggressionMap = function (aggTrades) {
    const buy = {}, sell = {};
    (aggTrades || []).forEach((trade) => {
      const price = Number(trade.p || trade.price || 0).toFixed(4);
      const qty = Number(trade.q || trade.qty || 0);
      const maker = Boolean(trade.m);
      if (maker) sell[price] = (sell[price] || 0) + qty;
      else buy[price] = (buy[price] || 0) + qty;
    });
    const toArray = (obj) => Object.entries(obj).map(([price, qty]) => ({ price: Number(price), qty: Number(qty) })).sort((a, b) => b.qty - a.qty);
    return { buy: toArray(buy), sell: toArray(sell) };
  };
  APP.pickLevels = function (candles, currentPrice) {
    if (!candles || !candles.length) return { support: [], resistance: [] };
    const orderedLows = [...candles].sort((a, b) => Number(a.low) - Number(b.low));
    const orderedHighs = [...candles].sort((a, b) => Number(b.high) - Number(a.high));
    const support = orderedLows.map((c) => ({ price: Number(c.low), strength: Number(c.volume || 0) }))
      .filter((level) => level.price < currentPrice).slice(0, 8).sort((a, b) => b.price - a.price).slice(0, 3);
    const resistance = orderedHighs.map((c) => ({ price: Number(c.high), strength: Number(c.volume || 0) }))
      .filter((level) => level.price > currentPrice).slice(0, 8).sort((a, b) => a.price - b.price).slice(0, 3);
    return { support, resistance };
  };
  APP.computeSignals = function (marketBundle) {
    const xrp = marketBundle && marketBundle.xrp ? marketBundle.xrp : {};
    const btc = marketBundle && marketBundle.btc ? marketBundle.btc : {};
    const xrpUsd = marketBundle && marketBundle.xrpUsd ? marketBundle.xrpUsd : {};
    const usdBrl = marketBundle && marketBundle.usdBrl ? marketBundle.usdBrl : {};
    const candles = xrp.candles || [];
    const ticker = xrp.ticker || {};
    const last = candles[candles.length - 1] || { close: 0, volume: 0 };
    const prev = candles[candles.length - 2] || last;
    const currentPrice = Number(ticker.price || last.close || 0);
    const vwap = APP.calcVWAP(candles);
    const change = Number(ticker.changePct || ((currentPrice / Number(prev.close || currentPrice)) - 1) * 100 || 0);
    const levels = APP.pickLevels(candles, currentPrice);
    const aggs = APP.buildAggressionMap(xrp.aggTrades || []);
    const buyDominance = APP.sum(aggs.buy.slice(0, 12).map((item) => item.qty));
    const sellDominance = APP.sum(aggs.sell.slice(0, 12).map((item) => item.qty));
    const dominantFlow = buyDominance > sellDominance ? "Comprador" : sellDominance > buyDominance ? "Vendedor" : "Equilibrado";
    const bias = currentPrice >= vwap && change >= 0 ? "Alta com sustentação" : currentPrice < vwap && change < 0 ? "Baixa com pressão" : "Mercado misto";
    const bestBuy = levels.support[0] ? levels.support[0].price : currentPrice * 0.985;
    const bestSell = levels.resistance[0] ? levels.resistance[0].price : currentPrice * 1.015;
    const xrpUsdPrice = Number(((xrpUsd || {}).ticker || {}).price || 0);
    const usdBrlPrice = Number(((usdBrl || {}).ticker || {}).price || 0);
    const convertedBrl = xrpUsdPrice && usdBrlPrice ? xrpUsdPrice * usdBrlPrice : currentPrice;
    const marketInsight = currentPrice >= vwap
      ? "Preço acima da VWAP. Melhor compra tende a fazer mais sentido em pullback nas defesas relevantes."
      : "Preço abaixo da VWAP. Melhor venda tende a fazer mais sentido em repiques em regiões de oferta.";
    return {
      currentPrice, change, vwap, bias, dominantFlow, bestBuy, bestSell, marketInsight,
      supports: levels.support, resistances: levels.resistance,
      buyAggressions: aggs.buy.slice(0, 5), sellAggressions: aggs.sell.slice(0, 5),
      buyAggQty: buyDominance, sellAggQty: sellDominance,
      btcPrice: Number((btc.ticker || {}).price || 0), btcSeries: APP.normalizeSeries(btc.candles || []),
      xrpSeries: candles, btcRaw: btc.candles || [],
      xrpUsdPrice: xrpUsdPrice,
      usdBrlPrice: usdBrlPrice,
      convertedBrlPrice: convertedBrl
    };
  };

  APP.getTrades = function () {
    const session = APP.requireAuth();
    if (!session) return Promise.resolve([]);
    if (APP.inDemoMode() || APP.isFileMode()) return Promise.resolve(APP.getLocal(storageKeys.trades, []));
    return APP.apiGet({ action: "trades", token: session.token }).then((res) => res.items || []).catch(() => APP.getLocal(storageKeys.trades, []));
  };
  APP.saveTrade = function (trade) {
    const session = APP.requireAuth();
    if (!session) return Promise.resolve({ ok:false, error:"Sem sessão." });
    const row = { id: APP.slugId(), username: session.user.username, createdAt: new Date().toISOString(), ...trade };
    const items = APP.getLocal(storageKeys.trades, []);
    APP.setLocal(storageKeys.trades, [row, ...items]);
    if (APP.inDemoMode() || APP.isFileMode()) return Promise.resolve({ ok:true, item: row });
    return APP.apiPost({ action:"saveTrade", token: session.token, trade: row }).catch(() => ({ ok:true, item: row, localOnly:true }));
  };
  APP.deleteTrade = function (id) {
    const session = APP.requireAuth();
    const items = APP.getLocal(storageKeys.trades, []).filter((item) => item.id !== id);
    APP.setLocal(storageKeys.trades, items);
    if (!session || APP.inDemoMode() || APP.isFileMode()) return Promise.resolve({ ok:true });
    return APP.apiPost({ action:"deleteTrade", token: session.token, id }).catch(() => ({ ok:true, localOnly:true }));
  };
  APP.getAlerts = function () {
    const session = APP.requireAuth();
    if (!session) return Promise.resolve([]);
    if (APP.inDemoMode() || APP.isFileMode()) return Promise.resolve(APP.getLocal(storageKeys.alerts, []));
    return APP.apiGet({ action: "alerts", token: session.token }).then((res) => res.items || []).catch(() => APP.getLocal(storageKeys.alerts, []));
  };
  APP.saveAlert = function (alert) {
    const session = APP.requireAuth();
    if (!session) return Promise.resolve({ ok:false, error:"Sem sessão." });
    const row = { id: APP.slugId(), username: session.user.username, active: true, createdAt: new Date().toISOString(), ...alert };
    const items = APP.getLocal(storageKeys.alerts, []);
    APP.setLocal(storageKeys.alerts, [row, ...items]);
    if (APP.inDemoMode() || APP.isFileMode()) return Promise.resolve({ ok:true, item: row });
    return APP.apiPost({ action:"saveAlert", token: session.token, alert: row }).catch(() => ({ ok:true, item: row, localOnly:true }));
  };
  APP.deleteAlert = function (id) {
    const session = APP.requireAuth();
    const items = APP.getLocal(storageKeys.alerts, []).filter((item) => item.id !== id);
    APP.setLocal(storageKeys.alerts, items);
    if (!session || APP.inDemoMode() || APP.isFileMode()) return Promise.resolve({ ok:true });
    return APP.apiPost({ action:"deleteAlert", token: session.token, id }).catch(() => ({ ok:true, localOnly:true }));
  };
  APP.computeTradeStats = function (trades) {
    const closed = (trades || []).filter(t => t.result !== "open");
    const wins = closed.filter(t => t.result === "win").length;
    const losses = closed.filter(t => t.result === "loss").length;
    const total = closed.length;
    const net = (trades || []).reduce((acc,t) => {
      const e=Number(t.entry||0), x=Number(t.exit||0); if(!e || !x) return acc;
      return acc + (t.side === "sell" ? e - x : x - e);
    },0);
    return { total:(trades||[]).length, closed: total, wins, losses, winRate: total ? (wins/total)*100 : 0, net };
  };
  APP.computeProContext = function (signals) {
    const spread = Math.abs(Number(signals.currentPrice||0) - Number(signals.vwap||0));
    const distance = signals.currentPrice ? (spread / signals.currentPrice) * 100 : 0;
    let mode = "Lateral / aguardar região";
    let reason = "Preço próximo da VWAP. Melhor esperar defesa, oferta ou rompimento validado.";
    let risk = "Moderado";
    if (signals.currentPrice > signals.vwap && signals.dominantFlow === "Comprador") { mode = "Tendência de alta"; reason = "Preço acima da VWAP com fluxo comprador dominante. Priorize pullback em defesa."; risk = "Controlado"; }
    if (signals.currentPrice < signals.vwap && signals.dominantFlow === "Vendedor") { mode = "Pressão vendedora"; reason = "Preço abaixo da VWAP com venda dominante. Evite compra sem exaustão clara."; risk = "Elevado"; }
    if (distance > 2.2) { reason += " Atenção: preço esticado em relação à VWAP."; risk = "Elevado"; }
    return { mode, reason, risk };
  };

  APP.computeProPlus = function (signals) {
    const candles = signals.xrpSeries || [];
    const last = candles[candles.length - 1] || {};
    const prev = candles[candles.length - 2] || last;
    const current = Number(signals.currentPrice || last.close || 0);
    const vwap = Number(signals.vwap || current || 0);
    const recent = candles.slice(-24);
    const avgVolume = recent.length ? APP.sum(recent.map(c => Number(c.volume || 0))) / recent.length : Number(last.volume || 0);
    const lastVolume = Number(last.volume || 0);
    const volumeRatio = avgVolume ? lastVolume / avgVolume : 1;
    const buyQty = Number(signals.buyAggQty || 0);
    const sellQty = Number(signals.sellAggQty || 0);
    const totalFlow = buyQty + sellQty;
    const buyPct = totalFlow ? (buyQty / totalFlow) * 100 : 50;
    const sellPct = totalFlow ? (sellQty / totalFlow) * 100 : 50;
    const delta = buyQty - sellQty;
    const rangeHigh = recent.length ? Math.max(...recent.map(c => Number(c.high || 0))) : current;
    const rangeLow = recent.length ? Math.min(...recent.map(c => Number(c.low || current))) : current;
    const prior = candles.slice(-25, -1);
    const priorHigh = prior.length ? Math.max(...prior.map(c => Number(c.high || 0))) : rangeHigh;
    const priorLow = prior.length ? Math.min(...prior.map(c => Number(c.low || current))) : rangeLow;
    const falseUp = Number(last.high || 0) > priorHigh && current < priorHigh && volumeRatio < 1.15;
    const falseDown = Number(last.low || 0) < priorLow && current > priorLow && volumeRatio < 1.15;
    const absorptionBuy = sellPct > 58 && current >= Number(prev.close || current);
    const absorptionSell = buyPct > 58 && current <= Number(prev.close || current);
    const exhaustion = volumeRatio > 1.35 && Math.abs(Number(last.close || current) - Number(last.open || current)) / (current || 1) * 100 < 0.18;
    const flowState = absorptionBuy ? 'Absorção compradora' : absorptionSell ? 'Absorção vendedora' : delta > 0 ? 'Fluxo comprador' : delta < 0 ? 'Fluxo vendedor' : 'Fluxo equilibrado';
    const liquidityAbove = signals.resistances && signals.resistances[0] ? signals.resistances[0].price : rangeHigh;
    const liquidityBelow = signals.supports && signals.supports[0] ? signals.supports[0].price : rangeLow;
    const nearVwapPct = current ? Math.abs(current - vwap) / current * 100 : 0;
    let score = 0;
    if (volumeRatio >= 1.05) score += 1;
    if (Math.abs(buyPct - sellPct) >= 10) score += 1;
    if ((current >= vwap && delta >= 0) || (current < vwap && delta <= 0)) score += 1;
    if (nearVwapPct <= 1.2 || Math.abs(current - liquidityBelow) / (current || 1) * 100 <= 1.4 || Math.abs(current - liquidityAbove) / (current || 1) * 100 <= 1.4) score += 1;
    if (falseUp || falseDown) score -= 1;
    score = Math.max(0, Math.min(5, score));
    let suggestion = 'NÃO OPERAR';
    let suggestionClass = 'danger';
    let action = 'Aguardar preço chegar em região com confirmação de volume e fluxo.';
    if (score >= 4 && current >= vwap && delta >= 0 && !falseUp) { suggestion = 'COMPRA PLANEJADA'; suggestionClass = 'success'; action = 'Priorizar compra em pullback na defesa/VWAP, evitando perseguir candle esticado.'; }
    else if (score >= 4 && current < vwap && delta <= 0 && !falseDown) { suggestion = 'VENDA / REALIZAÇÃO'; suggestionClass = 'warning'; action = 'Priorizar realização ou venda apenas em repique na oferta, com stop curto.'; }
    else if (score >= 2) { suggestion = 'CUIDADO'; suggestionClass = 'warning'; action = 'Mercado tem sinais mistos. Operar menor ou esperar confirmação clara.'; }
    const timing = volumeRatio >= 1.2 && Math.abs(delta) > (totalFlow * 0.08) ? 'Mercado ativo' : volumeRatio < .75 ? 'Mercado lento' : 'Timing neutro';
    const stopDistance = Math.max(current * 0.012, Math.abs(current - vwap) || current * 0.008);
    const stopBuy = current - stopDistance;
    const stopSell = current + stopDistance;
    const targetBuy = liquidityAbove || current + stopDistance * 1.8;
    const targetSell = liquidityBelow || current - stopDistance * 1.8;
    const riskPlan = { stopBuy, stopSell, targetBuy, targetSell, invalidation: current >= vwap ? stopBuy : stopSell, lotHint: 'Use lote menor quando score < 4 ou volume abaixo da média.' };
    return { current, vwap, avgVolume, lastVolume, volumeRatio, buyPct, sellPct, delta, flowState, absorptionBuy, absorptionSell, exhaustion, falseUp, falseDown, liquidityAbove, liquidityBelow, rangeHigh, rangeLow, score, suggestion, suggestionClass, action, timing, riskPlan, hybridMode: current >= vwap ? 'Swing: viés comprador enquanto sustentar VWAP' : 'Swing: cautela enquanto abaixo da VWAP', scalpMode: timing === 'Mercado ativo' ? 'Scalping: buscar entrada curta com confirmação' : 'Scalping: evitar impulso sem volume' };
  };


  APP.mountLayout = function () {
    const session = APP.requireAuth();
    const userName = session && session.user ? (session.user.name || session.user.username) : "Visitante Demo";
    const modeLabel = APP.getRootUrl() ? "Apps Script + Sheets" : "API pública ao vivo + login local";
    const userNode = document.getElementById("userName");
    const modeNode = document.getElementById("syncMode");
    if (userNode) userNode.textContent = userName;
    if (modeNode) modeNode.textContent = modeLabel;
    const yearNode = document.getElementById("yearNow");
    if (yearNode) yearNode.textContent = new Date().getFullYear();
    const logoutBtn = document.getElementById("logoutBtn");
    if (logoutBtn) logoutBtn.addEventListener("click", APP.logout);
    const mobileMenu = document.getElementById("mobileMenuBtn");
    const sidebar = document.getElementById("sidebar");
    if (mobileMenu && sidebar) mobileMenu.addEventListener("click", () => sidebar.classList.toggle("open"));
  };
  window.APP = APP;
}());