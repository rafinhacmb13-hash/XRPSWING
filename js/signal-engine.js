import { clamp } from "./utils.js";

function sum(arr) {
  return arr.reduce((acc, item) => acc + item, 0);
}

function average(arr) {
  return arr.length ? sum(arr) / arr.length : 0;
}

function stdDev(arr) {
  const avg = average(arr);
  const variance = average(arr.map((n) => (n - avg) ** 2));
  return Math.sqrt(variance);
}

export function computeVWAP(candles) {
  let pv = 0;
  let v = 0;
  const points = [];
  for (const candle of candles) {
    const typical = (candle.high + candle.low + candle.close) / 3;
    pv += typical * candle.volume;
    v += candle.volume;
    points.push({
      time: candle.time,
      value: v ? Number((pv / v).toFixed(6)) : candle.close
    });
  }
  return points;
}

export function detectDefenseLevels(candles) {
  if (!candles?.length) return [];
  const volumes = candles.map((c) => c.volume);
  const volMean = average(volumes);
  const volStd = stdDev(volumes) || 1;

  const candidates = candles.map((c, index) => {
    const range = Math.max(c.high - c.low, 0.0000001);
    const body = Math.abs(c.close - c.open);
    const lowerWick = Math.min(c.open, c.close) - c.low;
    const upperWick = c.high - Math.max(c.open, c.close);
    const volScore = (c.volume - volMean) / volStd;
    const bullishRejection = lowerWick / range;
    const bearishRejection = upperWick / range;
    const swingLow = index > 0 && index < candles.length - 1
      ? c.low <= candles[index - 1].low && c.low <= candles[index + 1].low
      : false;
    const swingHigh = index > 0 && index < candles.length - 1
      ? c.high >= candles[index - 1].high && c.high >= candles[index + 1].high
      : false;

    return {
      ...c,
      volScore,
      supportScore: bullishRejection * 2.8 + (swingLow ? 1.5 : 0) + clamp(volScore, -1, 3) - body / range,
      resistanceScore: bearishRejection * 2.8 + (swingHigh ? 1.5 : 0) + clamp(volScore, -1, 3) - body / range
    };
  });

  const supports = candidates
    .filter((c) => c.supportScore > 2.1)
    .sort((a, b) => b.supportScore - a.supportScore)
    .slice(0, 4)
    .map((c) => ({
      time: c.time,
      price: Number(c.low.toFixed(6)),
      strength: Number(c.supportScore.toFixed(2)),
      type: "support"
    }));

  const resistances = candidates
    .filter((c) => c.resistanceScore > 2.1)
    .sort((a, b) => b.resistanceScore - a.resistanceScore)
    .slice(0, 4)
    .map((c) => ({
      time: c.time,
      price: Number(c.high.toFixed(6)),
      strength: Number(c.resistanceScore.toFixed(2)),
      type: "resistance"
    }));

  return { supports, resistances };
}

export function analyzeAggression(trades, candles) {
  if (!trades?.length) {
    return {
      totalBuyQty: 0,
      totalSellQty: 0,
      buyClusters: [],
      sellClusters: [],
      dominantSide: "neutro"
    };
  }

  const refPrice = candles?.length ? candles[candles.length - 1].close : Number(trades[trades.length - 1].p);
  const bucketSize = refPrice > 1000 ? 100 : refPrice > 100 ? 10 : refPrice > 10 ? 0.05 : 0.005;
  const group = new Map();

  for (const trade of trades) {
    const price = Number(trade.p);
    const qty = Number(trade.q);
    const side = trade.m ? "sell" : "buy"; // buyer is maker => agressão vendedora
    const bucket = (Math.round(price / bucketSize) * bucketSize).toFixed(refPrice > 100 ? 2 : 6);
    const key = `${side}_${bucket}`;
    const current = group.get(key) || {
      side,
      price: Number(bucket),
      qty: 0,
      trades: 0
    };
    current.qty += qty;
    current.trades += 1;
    group.set(key, current);
  }

  const rows = [...group.values()];
  const buyClusters = rows.filter((r) => r.side === "buy").sort((a, b) => b.qty - a.qty).slice(0, 4);
  const sellClusters = rows.filter((r) => r.side === "sell").sort((a, b) => b.qty - a.qty).slice(0, 4);

  const totalBuyQty = rows.filter((r) => r.side === "buy").reduce((acc, r) => acc + r.qty, 0);
  const totalSellQty = rows.filter((r) => r.side === "sell").reduce((acc, r) => acc + r.qty, 0);

  let dominantSide = "neutro";
  if (totalBuyQty > totalSellQty * 1.12) dominantSide = "compradora";
  else if (totalSellQty > totalBuyQty * 1.12) dominantSide = "vendedora";

  return {
    totalBuyQty,
    totalSellQty,
    buyClusters,
    sellClusters,
    dominantSide
  };
}

export function buildTradePlan(candles, defenses, aggression) {
  const last = candles[candles.length - 1];
  const currentPrice = last.close;
  const vwapPoints = computeVWAP(candles);
  const vwap = vwapPoints[vwapPoints.length - 1]?.value || currentPrice;
  const avgRange = average(candles.slice(-30).map((c) => c.high - c.low)) || currentPrice * 0.01;

  const nearestSupport = [...defenses.supports]
    .sort((a, b) => Math.abs(currentPrice - a.price) - Math.abs(currentPrice - b.price))
    .find((s) => s.price <= currentPrice) || defenses.supports[0];

  const nearestResistance = [...defenses.resistances]
    .sort((a, b) => Math.abs(currentPrice - a.price) - Math.abs(currentPrice - b.price))
    .find((r) => r.price >= currentPrice) || defenses.resistances[0];

  const bestBuy = nearestSupport
    ? Number((nearestSupport.price + avgRange * 0.15).toFixed(6))
    : Number((Math.min(currentPrice, vwap) - avgRange * 0.35).toFixed(6));

  const bestSell = nearestResistance
    ? Number((nearestResistance.price - avgRange * 0.12).toFixed(6))
    : Number((Math.max(currentPrice, vwap) + avgRange * 0.35).toFixed(6));

  const sentimentScore = clamp(
    ((aggression.totalBuyQty - aggression.totalSellQty) / Math.max(aggression.totalBuyQty + aggression.totalSellQty, 1)) * 100,
    -100,
    100
  );

  const bias = sentimentScore > 10 && currentPrice >= vwap
    ? "compra em pullback"
    : sentimentScore < -10 && currentPrice <= vwap
      ? "venda em repique"
      : "aguardar confirmação";

  return {
    currentPrice,
    vwap: Number(vwap.toFixed(6)),
    bestBuy,
    bestSell,
    bias,
    avgRange: Number(avgRange.toFixed(6)),
    sentimentScore: Number(sentimentScore.toFixed(2))
  };
}

export function buildSignalPackage(candles, trades = []) {
  const defenses = detectDefenseLevels(candles);
  const aggression = analyzeAggression(trades, candles);
  const plan = buildTradePlan(candles, defenses, aggression);
  return {
    defenses,
    aggression,
    plan,
    vwap: computeVWAP(candles)
  };
}
