let latestDashboard = null;

document.addEventListener("DOMContentLoaded", function () {
  APP.mountLayout();
  APP.startAutoRefresh(loadDashboard, {
    intervalMs: window.APP_CONFIG.AUTO_REFRESH_MS,
    errorMessage: "Erro ao sincronizar o painel. Tentarei novamente automaticamente."
  });
});

function loadDashboard() {
  return Promise.all([APP.getMarketBundle("15m", 240), APP.getNews(), APP.getPositions()]).then(function (results) {
    latestDashboard = results[0] || {};
    const signals = APP.computeSignals(latestDashboard);
    fillMetrics(signals);
    renderLevels("defenseList", signals.supports, "Defesa");
    renderLevels("offerList", signals.resistances, "Oferta");
    renderAggression("buyAggList", signals.buyAggressions, "Compra");
    renderAggression("sellAggList", signals.sellAggressions, "Venda");
    renderNews((results[1] && results[1].items) || []);
    renderPositions(results[2] || []);
    return Promise.all([APP.getTrades(), APP.getAlerts()]).then(function(extra){ renderProDashboard(signals, extra[0] || [], extra[1] || []); });
  });
}

function fillMetrics(signals) {
  const map = {
    priceMain: "R$ " + APP.formatPrice(signals.currentPrice),
    xrpUsdNow: "US$ " + APP.formatPrice(signals.xrpUsdPrice || 0),
    usdBrlNow: "R$ " + APP.formatPrice(signals.usdBrlPrice || 0),
    convertedBrlNow: "R$ " + APP.formatPrice(signals.convertedBrlPrice || signals.currentPrice),
    btcReference: "R$ " + APP.formatCompact(signals.btcPrice),
    bestBuyValue: "R$ " + APP.formatPrice(signals.bestBuy),
    bestSellValue: "R$ " + APP.formatPrice(signals.bestSell),
    marketInsight: signals.marketInsight,
    vwapValue: "R$ " + APP.formatPrice(signals.vwap),
    biasValue: signals.bias,
    dominantFlow: signals.dominantFlow,
    buyAggQty: APP.formatCompact(signals.buyAggQty),
    sellAggQty: APP.formatCompact(signals.sellAggQty)
  };
  Object.keys(map).forEach(function (id) { const el = document.getElementById(id); if (el) el.textContent = map[id]; });
  const changeMain = document.getElementById("changeMain");
  if (changeMain) { changeMain.textContent = APP.formatPercent(signals.change); changeMain.className = signals.change >= 0 ? "positive" : "negative"; }
  const grid = document.getElementById("buySellGrid");
  if (grid) grid.innerHTML = [
    { title: "Melhor compra", value: signals.bestBuy, cls: "buy", note: "Defesa mais próxima do preço atual." },
    { title: "Melhor venda", value: signals.bestSell, cls: "sell", note: "Oferta mais próxima do preço atual." },
    { title: "VWAP", value: signals.vwap, cls: "", note: "Preço médio ponderado para leitura do contexto." },
    { title: "XRP/USD → BRL", value: signals.convertedBrlPrice || signals.currentPrice, cls: "", note: "Conversão ao vivo usando XRP/USD e dólar." }
  ].map(function (item) {
    return '<div class="mini-card ' + item.cls + '"><div class="mini-card-top"><span>' + item.title + '</span><strong>R$ ' + APP.formatPrice(item.value) + '</strong></div><p>' + item.note + '</p></div>';
  }).join("");
}
function renderLevels(id, items, label) {
  const root = document.getElementById(id);
  if (!root) return;
  root.innerHTML = items.length ? items.map(function (item) {
    return '<div class="level-row"><div><span>' + label + '</span><b>R$ ' + APP.formatPrice(item.price) + '</b></div><div><span>Força</span><b>' + APP.formatCompact(item.strength) + '</b></div></div>';
  }).join("") : '<div class="empty-state small">Sem níveis relevantes no momento.</div>';
}
function renderAggression(id, items, label) {
  const root = document.getElementById(id);
  if (!root) return;
  root.innerHTML = items.length ? items.map(function (item) {
    return '<div class="level-row"><div><span>' + label + '</span><b>R$ ' + APP.formatPrice(item.price) + '</b></div><div><span>Qtd</span><b>' + APP.formatCompact(item.qty) + '</b></div></div>';
  }).join("") : '<div class="empty-state small">Sem agressões agregadas disponíveis.</div>';
}
function renderNews(items) {
  const root = document.getElementById("newsPreview");
  if (!root) return;
  if (!items.length) { root.innerHTML = '<div class="empty-state small">Nenhuma notícia carregada ainda.</div>'; return; }
  root.innerHTML = "";
  items.slice(0, 4).forEach(function (item) {
    const card = document.createElement("a");
    card.className = "news-card"; card.href = item.link || "#"; card.target = "_blank"; card.rel = "noreferrer";
    card.innerHTML = '<div class="news-card-meta"><span>' + (item.source || "Mercado") + '</span><span>' + APP.formatDateTime(item.publishedAt) + '</span></div><h4>' + item.title + '</h4><p>' + (item.summary || "Clique para abrir a notícia.") + '</p>';
    root.appendChild(card);
  });
}
function renderPositions(items) {
  const root = document.getElementById("positionsPreview");
  if (!root) return;
  root.innerHTML = items.length ? items.slice(0, 4).map(function (item) {
    return '<div class="position-card"><div class="position-values"><small>' + (item.side === "sell" ? "Venda" : "Compra") + '</small><b>' + (item.label || "Posição") + '</b><small>' + APP.formatDateTime(item.createdAt || item.time) + '</small></div><div class="position-values"><small>Entrada</small><b>R$ ' + APP.formatPrice(item.entry) + '</b></div></div>';
  }).join("") : '<div class="empty-state">Nenhuma posição salva ainda. Abra o gráfico para marcar sua entrada, stop e alvo.</div>';
}

function renderProDashboard(signals, trades, alerts){
  const context = APP.computeProContext(signals);
  const stats = APP.computeTradeStats(trades || []);
  const activeAlerts = alerts || [];
  const nearest = activeAlerts.map(a => ({...a, dist: Math.abs(Number(a.price||0)-Number(signals.currentPrice||0))})).sort((a,b)=>a.dist-b.dist)[0];
  const set=(id,val)=>{ const el=document.getElementById(id); if(el) el.textContent=val; };
  set('contextMode', context.mode); set('contextReason', context.reason); set('riskBadge', 'Risco: '+context.risk);
  set('nearestAlert', nearest ? 'R$ '+APP.formatPrice(nearest.price) : '--');
  set('tradeWinRate', stats.closed ? stats.winRate.toFixed(1)+'%' : '--');
  set('tradeStatsText', stats.wins+' wins / '+stats.losses+' loss');
  const stack=document.getElementById('decisionStack');
  if(stack) stack.innerHTML = [
    ['Compra planejada','Aguardar pullback perto de R$ '+APP.formatPrice(signals.bestBuy)],
    ['Venda/realização','Observar rejeição perto de R$ '+APP.formatPrice(signals.bestSell)],
    ['Confirmação','Fluxo dominante: '+signals.dominantFlow+' • Viés: '+signals.bias]
  ].map(i=>'<div class="decision-item"><strong>'+i[0]+'</strong><span>'+i[1]+'</span></div>').join('');
  const alertsRoot=document.getElementById('alertsPreview');
  if(alertsRoot) alertsRoot.innerHTML = activeAlerts.length ? activeAlerts.slice(0,3).map(a=>'<div class="level-row"><div><span>'+ (a.direction==='below'?'Abaixo':'Acima') +'</span><b>R$ '+APP.formatPrice(a.price)+'</b></div><div><span>Status</span><b>Ativo</b></div></div>').join('') : '<div class="empty-state small">Nenhum alerta ativo.</div>';
}

document.addEventListener('DOMContentLoaded', function(){
  const form=document.getElementById('quickAlertForm');
  if(form) form.addEventListener('submit', function(e){
    e.preventDefault();
    const price=Number(document.getElementById('quickAlertPrice').value||0);
    const direction=document.getElementById('quickAlertDirection').value;
    if(!price){ APP.toast('Informe o preço do alerta.', 'error'); return; }
    APP.saveAlert({ price, direction, label:'Alerta criado no Dashboard' }).then(function(){ APP.toast('Alerta criado.', 'success'); document.getElementById('quickAlertPrice').value=''; loadDashboard(); });
  });
});
