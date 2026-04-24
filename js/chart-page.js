let chart;
let volumeChart;
let candleSeries;
let btcSeries;
let selectedPrice = null;
let selectedTime = null;
let chartSignals = null;
let planLines = [];

function clearPlanLines() {
  if (!candleSeries || !planLines.length) return;
  planLines.forEach(function (line) {
    try { candleSeries.removePriceLine(line); } catch (e) { /* ignore */ }
  });
  planLines = [];
}

document.addEventListener("DOMContentLoaded", function () {
  APP.mountLayout();
  bindForms(0);
  APP.startAutoRefresh(loadChartData, {
    intervalMs: window.APP_CONFIG.AUTO_REFRESH_MS,
    errorMessage: "Falha ao atualizar o gráfico. Tentarei novamente automaticamente."
  });
  setInterval(function () { APP.getPositions().then(renderPositions); APP.getAnnotations().then(renderAnnotations); }, window.APP_CONFIG.POSITIONS_REFRESH_MS || 10000);
});

function loadChartData() {
  return Promise.all([APP.getMarketBundle("15m", 240), APP.getPositions(), APP.getAnnotations()]).then(function (results) {
    chartSignals = APP.computeSignals(results[0] || {});
    if (!chart) initCharts(chartSignals);
    else updateCharts(chartSignals);
    renderChartPlans(chartSignals);
    renderPositions(results[1] || []);
    renderAnnotations(results[2] || []);
  });
}

function initCharts(signals) {
  const chartRoot = document.getElementById("xrpChart");
  const volumeRoot = document.getElementById("btcChart");
  if (!chartRoot || !volumeRoot || !window.LightweightCharts) return;
  chart = LightweightCharts.createChart(chartRoot, { width: chartRoot.clientWidth || 900, height: chartRoot.clientHeight || 460, layout: { background: { color: "#07111f" }, textColor: "#dbe7ff" }, grid: { vertLines: { color: "rgba(255,255,255,0.05)" }, horzLines: { color: "rgba(255,255,255,0.05)" } }, timeScale: { timeVisible: true, secondsVisible: false }, rightPriceScale: { borderColor: "rgba(255,255,255,0.12)" }, crosshair: { mode: LightweightCharts.CrosshairMode.Normal } });
  candleSeries = chart.addCandlestickSeries({ upColor: "#1bcf9a", downColor: "#ff6875", wickUpColor: "#1bcf9a", wickDownColor: "#ff6875", borderVisible: false });
  volumeChart = LightweightCharts.createChart(volumeRoot, { width: volumeRoot.clientWidth || 900, height: volumeRoot.clientHeight || 220, layout: { background: { color: "#07111f" }, textColor: "#dbe7ff" }, grid: { vertLines: { color: "rgba(255,255,255,0.05)" }, horzLines: { color: "rgba(255,255,255,0.05)" } }, timeScale: { timeVisible: true, secondsVisible: false }, rightPriceScale: { borderColor: "rgba(255,255,255,0.12)" } });
  btcSeries = volumeChart.addLineSeries({ color: "#f6c453", lineWidth: 2 });
  updateCharts(signals);
  chart.timeScale().fitContent(); volumeChart.timeScale().fitContent();
  chart.timeScale().subscribeVisibleLogicalRangeChange(function (range) { volumeChart.timeScale().setVisibleLogicalRange(range); });
  chart.subscribeCrosshairMove(function (param) {
    if (!param || typeof param.time === "undefined") return;
    const price = param.seriesPrices.get(candleSeries); if (!price) return;
    selectedPrice = Number(price.close || price.value || 0); selectedTime = param.time;
    const label = document.getElementById("crosshairInfo"); if (label) label.textContent = "Selecionado: R$ " + APP.formatPrice(selectedPrice);
  });
  const useBtn = document.getElementById("useSelectedPriceBtn");
  if (useBtn) useBtn.addEventListener("click", function () {
    if (!selectedPrice) { APP.toast("Clique no gráfico para selecionar um preço.", "error"); return; }
    const entry = document.querySelector('#positionForm input[name="entry"]'); const mark = document.querySelector('#annotationForm input[name="price"]');
    if (entry) entry.value = selectedPrice.toFixed(6); if (mark) mark.value = selectedPrice.toFixed(6); APP.toast("Preço selecionado aplicado no formulário.");
  });
  window.addEventListener("resize", function () { chart.applyOptions({ width: chartRoot.clientWidth, height: chartRoot.clientHeight }); volumeChart.applyOptions({ width: volumeRoot.clientWidth, height: volumeRoot.clientHeight }); });
}

function updateCharts(signals) {
  if (!candleSeries || !btcSeries) return;
  candleSeries.setData(signals.xrpSeries || []);
  btcSeries.setData(signals.btcSeries || []);
  clearPlanLines();
  addHorizontalLine(signals.bestBuy, "#1bcf9a", "Compra");
  addHorizontalLine(signals.bestSell, "#ff6875", "Venda");
  addHorizontalLine(signals.vwap, "#4b9cff", "VWAP");
  const inline = document.getElementById("lastPriceInline"); if (inline) inline.textContent = "R$ " + APP.formatPrice(signals.currentPrice);
}

function addHorizontalLine(price, color, title) {
  if (!candleSeries || !price) return;
  const line = candleSeries.createPriceLine({ price: Number(price), color: color, lineWidth: 2, lineStyle: 2, axisLabelVisible: true, title: title, lineVisible: true });
  planLines.push(line);
}
function renderChartPlans(signals) {
  const root = document.getElementById("chartPlan"); if (!root) return;
  root.innerHTML = [{ title: "Melhor compra", value: signals.bestBuy, cls: "buy" }, { title: "Melhor venda", value: signals.bestSell, cls: "sell" }, { title: "VWAP", value: signals.vwap, cls: "" }].map(function (item) {
    return '<div class="mini-card ' + item.cls + '"><div class="mini-card-top"><span>' + item.title + '</span><strong>R$ ' + APP.formatPrice(item.value) + '</strong></div></div>';
  }).join("");
}
function bindForms(lastPrice) {
  const posForm = document.getElementById("positionForm"); const annForm = document.getElementById("annotationForm");
  if (posForm) posForm.addEventListener("submit", function (event) {
    event.preventDefault(); const fd = new FormData(posForm);
    const refPrice = chartSignals ? chartSignals.currentPrice : lastPrice;
    const payload = { side: String(fd.get("side") || "buy"), label: String(fd.get("label") || "").trim(), entry: Number(fd.get("entry") || selectedPrice || refPrice || 0), stop: fd.get("stop") ? Number(fd.get("stop")) : "", target: fd.get("target") ? Number(fd.get("target")) : "", time: selectedTime ? APP.formatTime(selectedTime) : new Date().toISOString() };
    APP.savePosition(payload).then(function (result) { if (!result.ok) { APP.toast(result.error || "Falha ao salvar posição.", "error"); return; } APP.toast("Posição salva com sucesso."); posForm.reset(); APP.getPositions().then(renderPositions); });
  });
  if (annForm) annForm.addEventListener("submit", function (event) {
    event.preventDefault(); const fd = new FormData(annForm);
    const refPrice = chartSignals ? chartSignals.currentPrice : lastPrice;
    const payload = { price: Number(fd.get("price") || selectedPrice || refPrice || 0), note: String(fd.get("note") || "").trim(), time: selectedTime ? APP.formatTime(selectedTime) : new Date().toISOString() };
    APP.saveAnnotation(payload).then(function (result) { if (!result.ok) { APP.toast(result.error || "Falha ao salvar marcação.", "error"); return; } APP.toast("Marcação salva com sucesso."); annForm.reset(); APP.getAnnotations().then(renderAnnotations); });
  });
}
function renderPositions(items) {
  const root = document.getElementById("savedPositions"); if (!root) return;
  root.innerHTML = items.length ? "" : '<div class="empty-state">Nenhuma posição salva ainda.</div>';
  items.forEach(function (item) {
    const row = document.createElement("div"); row.className = "saved-row";
    row.innerHTML = '<div><span>' + (item.side === "sell" ? "Venda" : "Compra") + '</span><b>' + (item.label || "Posição") + '</b><span>Entrada R$ ' + APP.formatPrice(item.entry) + '</span></div><div style="display:flex;gap:8px;align-items:center"><span>' + APP.formatDateTime(item.createdAt || item.time) + '</span><button class="ghost-btn small">Excluir</button></div>';
    row.querySelector("button").addEventListener("click", function () { APP.deletePosition(item.id).then(function () { APP.toast("Posição removida."); APP.getPositions().then(renderPositions); }); });
    root.appendChild(row);
  });
  if (candleSeries && items.length) {
    const baseTime = chartSignals && chartSignals.xrpSeries && chartSignals.xrpSeries.length ? chartSignals.xrpSeries[chartSignals.xrpSeries.length - 1].time : Math.floor(Date.now() / 1000);
    candleSeries.setMarkers(items.slice(0, 30).map(function (item) { return { time: baseTime, position: item.side === "sell" ? "aboveBar" : "belowBar", color: item.side === "sell" ? "#ff6875" : "#1bcf9a", shape: item.side === "sell" ? "arrowDown" : "arrowUp", text: (item.label || (item.side === "sell" ? "Venda" : "Compra")) + " @" + Number(item.entry).toFixed(4) }; }));
  } else if (candleSeries) {
    candleSeries.setMarkers([]);
  }
}
function renderAnnotations(items) {
  const root = document.getElementById("savedAnnotations"); if (!root) return;
  root.innerHTML = items.length ? "" : '<div class="empty-state">Nenhuma marcação salva ainda.</div>';
  items.forEach(function (item) {
    const row = document.createElement("div"); row.className = "saved-row";
    row.innerHTML = '<div><span>Preço</span><b>R$ ' + APP.formatPrice(item.price) + '</b><span>' + (item.note || "Sem observação") + '</span></div><div style="display:flex;gap:8px;align-items:center"><span>' + APP.formatDateTime(item.createdAt || item.time) + '</span><button class="ghost-btn small">Excluir</button></div>';
    row.querySelector("button").addEventListener("click", function () { APP.deleteAnnotation(item.id).then(function () { APP.toast("Marcação removida."); APP.getAnnotations().then(renderAnnotations); }); });
    root.appendChild(row);
  });
}
