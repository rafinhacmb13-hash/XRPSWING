APP.mountLayout();

const currency = (v) => "R$ " + APP.formatPrice(v || 0);
const usd = (v) => "US$ " + APP.formatPrice(v || 0);

function emaFromCandles(candles, period) {
  const arr = (candles || []).map(c => Number(c.close || 0)).filter(Boolean);
  if (!arr.length) return 0;
  const k = 2 / (period + 1);
  let ema = arr[0];
  for (let i = 1; i < arr.length; i += 1) ema = (arr[i] * k) + (ema * (1 - k));
  return ema;
}

function maxHigh(candles, count) {
  return Math.max(...(candles || []).slice(-count).map(c => Number(c.high || 0)).filter(Boolean), 0);
}

function minLow(candles, count) {
  const values = (candles || []).slice(-count).map(c => Number(c.low || 0)).filter(Boolean);
  return values.length ? Math.min(...values) : 0;
}

function getSupports(candles, currentPrice, count) {
  return APP.pickLevels(candles, currentPrice).support.slice(0, count).map(item => Number(item.price));
}

function getResistances(candles, currentPrice, count) {
  return APP.pickLevels(candles, currentPrice).resistance.slice(0, count).map(item => Number(item.price));
}

function resolveRegime(price, ema20, ema50) {
  if (price > ema20 && ema20 > ema50) return "Tendência primária de alta";
  if (price < ema20 && ema20 > ema50) return "Correção dentro de alta";
  if (price < ema20 && ema20 < ema50) return "Tendência primária de baixa";
  if (price > ema20 && ema20 < ema50) return "Recuperação / transição";
  return "Mercado neutro";
}

function buildSwingPlan(bundle4h, bundle1d) {
  const sig4h = APP.computeSignals(bundle4h);
  const sig1d = APP.computeSignals(bundle1d);

  const price = Number(sig4h.currentPrice || sig1d.currentPrice || 0);
  const dayCandles = (bundle1d.xrp || {}).candles || [];
  const h4Candles = (bundle4h.xrp || {}).candles || [];
  const btc4h = (bundle4h.btc || {}).candles || [];

  const ema20d = emaFromCandles(dayCandles, 20);
  const ema50d = emaFromCandles(dayCandles, 50);
  const ema20h4 = emaFromCandles(h4Candles, 20);
  const ema50h4 = emaFromCandles(h4Candles, 50);

  const regime1d = resolveRegime(price, ema20d, ema50d);
  const regime4h = resolveRegime(price, ema20h4, ema50h4);

  const support4h = getSupports(h4Candles, price, 3);
  const support1d = getSupports(dayCandles, price, 3);
  const resist1d = getResistances(dayCandles, price, 3);

  const zone1 = Number(support4h[0] || sig4h.bestBuy || price * 0.97);
  const zone2 = Number(support4h[1] || support1d[0] || price * 0.93);
  const zone3 = Number(support1d[1] || ema50d || price * 0.88);

  const target1 = Number(resist1d[0] || sig1d.bestSell || price * 1.10);
  const target2 = Number(resist1d[1] || price * 1.18);
  const target3 = Number(resist1d[2] || maxHigh(dayCandles, 40) || price * 1.28);

  const swingLow = minLow(dayCandles, 18) || Math.min(zone1, zone2, zone3);
  const invalidation = Math.min(zone3 * 0.975, swingLow * 0.99);
  const avgReference = ((zone1 * 0.4) + (zone2 * 0.35) + (zone3 * 0.25));

  const btcPrice = Number((((bundle4h.btc || {}).ticker) || {}).price || 0);
  const xrpUsd = Number((((bundle4h.xrpUsd || {}).ticker) || {}).price || 0);
  const usdBrl = Number((((bundle4h.usdBrl || {}).ticker) || {}).price || 0);

  const changePct = Number(sig4h.change || 0);
  const btcTrend = btc4h.length >= 2 && Number(btc4h[btc4h.length - 1].close || 0) >= Number(btc4h[0].close || 0)
    ? "BTC/BRL sustentando tendência de alta no recorte 4H."
    : "BTC/BRL sem impulso claro ou em correção no recorte 4H.";

  const summary = regime1d.includes("alta")
    ? "Estrutura maior ainda favorece montagem por pullback. Prioridade é comprar em etapas, não perseguir candle esticado."
    : regime1d.includes("Correção")
      ? "Momento de correção dentro de tendência maior. Exige paciência e entradas mais técnicas em zonas de defesa."
      : "Estrutura mais frágil. Montagem só faz sentido com tamanho reduzido e invalidação respeitada.";

  const headline = regime1d.includes("alta")
    ? "Plano de acumulação com viés construtivo"
    : regime1d.includes("Correção")
      ? "Plano de montagem em correção controlada"
      : "Plano defensivo para montar posição com cautela";

  return {
    price,
    xrpUsd,
    usdBrl,
    convertedBrl: xrpUsd && usdBrl ? (xrpUsd * usdBrl) : price,
    changePct,
    zone1,
    zone2,
    zone3,
    target1,
    target2,
    target3,
    invalidation,
    avgReference,
    regime1d,
    regime4h,
    summary,
    headline,
    btcPrice,
    btcTrend,
    ema20d,
    ema50d,
    ema20h4,
    ema50h4,
    dailyVWAP: sig1d.vwap,
    h4VWAP: sig4h.vwap,
    dominantFlow: sig4h.dominantFlow,
    buyAggQty: sig4h.buyAggQty,
    sellAggQty: sig4h.sellAggQty
  };
}

function profileWeights(profile) {
  if (profile === "conservador") return [0.45, 0.35, 0.20];
  if (profile === "agressivo") return [0.30, 0.35, 0.35];
  return [0.40, 0.35, 0.25];
}

function renderPlanBox(title, subtitle, price, cls) {
  return `
    <article class="plan-box ${cls}">
      <h4>${title}</h4>
      <p>${subtitle}</p>
      <strong>${currency(price)}</strong>
    </article>
  `;
}

function fillHtml(id, html) {
  const el = document.getElementById(id);
  if (el) el.innerHTML = html;
}

function fillText(id, text, cls) {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = text;
  if (cls) el.className = cls;
}

function buildPositionTable(plan) {
  const capital = Math.max(0, Number(document.getElementById("capitalInput").value || 0));
  const profile = document.getElementById("profileInput").value;
  const [w1, w2, w3] = profileWeights(profile);
  const slices = [
    { name: "Entrada 1", weight: w1, price: plan.zone1 },
    { name: "Entrada 2", weight: w2, price: plan.zone2 },
    { name: "Entrada 3", weight: w3, price: plan.zone3 }
  ].map((item) => {
    const capitalPart = capital * item.weight;
    const qty = item.price ? capitalPart / item.price : 0;
    return { ...item, capitalPart, qty };
  });

  const totalQty = slices.reduce((acc, item) => acc + item.qty, 0);
  const avg = totalQty ? slices.reduce((acc, item) => acc + (item.qty * item.price), 0) / totalQty : 0;
  const riskPct = avg ? ((avg - plan.invalidation) / avg) * 100 : 0;
  const upside1 = avg ? ((plan.target1 - avg) / avg) * 100 : 0;
  const upside2 = avg ? ((plan.target2 - avg) / avg) * 100 : 0;

  fillHtml("builderOutput", `
    <table class="builder-table">
      <thead>
        <tr>
          <th>Etapa</th>
          <th>Capital</th>
          <th>Preço</th>
          <th>Qtd. XRP</th>
        </tr>
      </thead>
      <tbody>
        ${slices.map((item) => `
          <tr>
            <td><strong>${item.name}</strong><br><small>${Math.round(item.weight * 100)}% da posição</small></td>
            <td>${currency(item.capitalPart)}</td>
            <td>${currency(item.price)}</td>
            <td>${item.qty.toFixed(2)}</td>
          </tr>
        `).join("")}
      </tbody>
    </table>
    <div class="kpi-stack" style="margin-top:14px">
      <div class="kpi-line"><span>Preço médio estimado</span><strong>${currency(avg)}</strong></div>
      <div class="kpi-line"><span>Qtd. total estimada</span><strong>${totalQty.toFixed(2)} XRP</strong></div>
      <div class="kpi-line"><span>Risco até invalidação</span><strong>${riskPct.toFixed(2)}%</strong></div>
      <div class="kpi-line"><span>Upside até alvo 1</span><strong>${upside1.toFixed(2)}%</strong></div>
      <div class="kpi-line"><span>Upside até alvo 2</span><strong>${upside2.toFixed(2)}%</strong></div>
    </div>
  `);
}

function renderSavedPositions(items) {
  const node = document.getElementById("savedPositionsSwing");
  if (!node) return;
  if (!items.length) {
    node.innerHTML = '<div class="empty-state small">Nenhuma posição salva ainda.</div>';
    return;
  }
  node.innerHTML = items.slice(0, 5).map((item) => `
    <div class="saved-row">
      <div>
        <strong>${item.side || "Posição"}</strong>
        <span>${currency(item.entryPrice || 0)} · stop ${currency(item.stopPrice || 0)} · alvo ${currency(item.targetPrice || 0)}</span>
      </div>
      <b>${item.createdAt ? new Date(item.createdAt).toLocaleDateString("pt-BR") : "-"}</b>
    </div>
  `).join("");
}

function applyPlan(plan) {
  fillText("regimeBadge", plan.regime1d);
  fillText("trend4hBadge", "4H · " + plan.regime4h);
  fillText("trend1dBadge", "Diário · " + plan.regime1d);
  fillText("swingHeadline", plan.headline);
  fillText("swingSummary", plan.summary);
  fillText("swingCurrentPrice", currency(plan.price));
  fillText("swingChange", (plan.changePct >= 0 ? "+" : "") + plan.changePct.toFixed(2) + "%");
  document.getElementById("swingChange").className = plan.changePct >= 0 ? "positive" : "negative";
  fillText("swingUsdPrice", usd(plan.xrpUsd));
  fillText("swingFxInfo", "USD/BRL " + currency(plan.usdBrl) + " · conv. " + currency(plan.convertedBrl));
  fillText("zoneMain", currency(plan.zone1));
  fillText("invalidPrice", currency(plan.invalidation));

  fillHtml("entryGrid", [
    renderPlanBox("Entrada 1", "Primeiro lote em defesa mais próxima", plan.zone1, "buy"),
    renderPlanBox("Entrada 2", "Segundo lote em recuo mais profundo", plan.zone2, "buy"),
    renderPlanBox("Entrada 3", "Lote final para stress de mercado", plan.zone3, "neutral")
  ].join(""));

  fillText("entryNote", "Preço médio de referência da montagem balanceada: " + currency(plan.avgReference) + ". Evite entrar de uma vez se o mercado estiver longe das zonas.");

  fillHtml("riskList", `
    <div class="plan-row">
      <div><span>Alvo 1</span><b>${currency(plan.target1)}</b></div>
      <div><span>Primeira redução</span><b>25% a 35%</b></div>
    </div>
    <div class="plan-row">
      <div><span>Alvo 2</span><b>${currency(plan.target2)}</b></div>
      <div><span>Redução adicional</span><b>20% a 30%</b></div>
    </div>
    <div class="plan-row">
      <div><span>Alvo 3</span><b>${currency(plan.target3)}</b></div>
      <div><span>Gestão final</span><b>Trailing / parcial final</b></div>
    </div>
    <div class="plan-row">
      <div><span>Invalidação</span><b>${currency(plan.invalidation)}</b></div>
      <div><span>Ação</span><b>Reavaliar tese</b></div>
    </div>
  `);

  fillHtml("checkList", `
    <div class="check-item"><strong>Estrutura maior</strong><span>${plan.regime1d}</span></div>
    <div class="check-item"><strong>Estrutura tática 4H</strong><span>${plan.regime4h}</span></div>
    <div class="check-item"><strong>BTC como referência</strong><span>${plan.btcTrend} BTC/BRL em ${currency(plan.btcPrice)}.</span></div>
    <div class="check-item"><strong>Fluxo dominante</strong><span>${plan.dominantFlow} · agressão compradora ${APP.formatCompact(plan.buyAggQty)} vs vendedora ${APP.formatCompact(plan.sellAggQty)}.</span></div>
  `);

  fillHtml("contextStack", `
    <div class="kpi-line"><span>EMA 20 diária</span><strong>${currency(plan.ema20d)}</strong></div>
    <div class="kpi-line"><span>EMA 50 diária</span><strong>${currency(plan.ema50d)}</strong></div>
    <div class="kpi-line"><span>VWAP diária</span><strong>${currency(plan.dailyVWAP)}</strong></div>
    <div class="kpi-line"><span>EMA 20 no 4H</span><strong>${currency(plan.ema20h4)}</strong></div>
    <div class="kpi-line"><span>EMA 50 no 4H</span><strong>${currency(plan.ema50h4)}</strong></div>
    <div class="kpi-line"><span>VWAP no 4H</span><strong>${currency(plan.h4VWAP)}</strong></div>
  `);

  fillText("execObjective", "Montar posição em etapas buscando preço médio melhor que o preço atual, sem concentrar tudo em um único nível.");
  fillText("execAccelerate", "Quando o preço respeitar defesa relevante, BTC/BRL sustentar contexto e o 4H mostrar retomada acima da média curta.");
  fillText("execReduce", "Em aproximação de oferta relevante, alvos diários ou quando o preço ficar muito esticado acima da referência média.");
  fillText("execDefensive", "Se perder a invalidação ou se o BTC deteriorar o contexto e o fluxo comprador desaparecer.");
}

let latestPlan = null;

function loadSwingPage() {
  return Promise.all([
    APP.getMarketBundle("4h", 220),
    APP.getMarketBundle("1d", 220),
    APP.getPositions()
  ]).then(([bundle4h, bundle1d, positions]) => {
    latestPlan = buildSwingPlan(bundle4h, bundle1d);
    applyPlan(latestPlan);
    renderSavedPositions(positions || []);
    buildPositionTable(latestPlan);
  });
}

APP.startAutoRefresh(loadSwingPage, {
  intervalMs: window.APP_CONFIG.AUTO_REFRESH_MS,
  errorMessage: "Não foi possível atualizar o plano swing agora."
});

document.getElementById("buildPlanBtn").addEventListener("click", () => {
  if (!latestPlan) return;
  buildPositionTable(latestPlan);
});
