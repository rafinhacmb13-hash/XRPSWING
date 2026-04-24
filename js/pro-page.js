let proSignals = null;

function money(v){ return 'R$ ' + APP.formatPrice(v || 0); }
function setText(id, value){ const el=document.getElementById(id); if(el) el.textContent=value; }
function readTrades(){ return APP.getTrades(); }
function readAlerts(){ return APP.getAlerts(); }

function renderStats(trades, alerts){
  const stats = APP.computeTradeStats(trades);
  setText('statTotal', stats.total);
  setText('statWinRate', stats.closed ? stats.winRate.toFixed(1) + '%' : '--');
  setText('statWL', stats.wins + ' wins / ' + stats.losses + ' loss');
  setText('statNet', money(stats.net));
  setText('statAlerts', (alerts || []).length);
}

function renderTrades(trades){
  const root=document.getElementById('tradeList'); if(!root) return;
  if(!trades.length){ root.innerHTML='<div class="empty-state">Nenhum trade registrado ainda.</div>'; return; }
  root.innerHTML=trades.slice(0,20).map(t=>{
    const pnl = Number(t.entry&&t.exit ? (t.side==='sell' ? t.entry-t.exit : t.exit-t.entry) : 0);
    return `<div class="position-card pro-row"><div class="position-values"><small>${t.side==='sell'?'Venda':'Compra'} • ${t.result||'Aberto'}</small><b>${t.setup||'Trade'}</b><small>${APP.formatDateTime(t.createdAt)}</small></div><div class="position-values"><small>Entrada / Saída</small><b>${money(t.entry)} → ${t.exit?money(t.exit):'--'}</b><small>${t.note||''}</small></div><button class="ghost-btn small" onclick="deleteTrade('${t.id}')">Excluir</button></div>`;
  }).join('');
}

function renderAlerts(alerts, currentPrice){
  const root=document.getElementById('activeAlertsList'); if(!root) return;
  if(!alerts.length){ root.innerHTML='<div class="empty-state">Nenhum alerta ativo.</div>'; return; }
  root.innerHTML=alerts.map(a=>{
    const hit = a.direction==='below' ? currentPrice <= Number(a.price) : currentPrice >= Number(a.price);
    return `<div class="position-card pro-row ${hit?'alert-hit':''}"><div class="position-values"><small>${a.direction==='below'?'Abaixo ou igual':'Acima ou igual'}</small><b>${money(a.price)}</b><small>${a.label||'Alerta de preço'}</small></div><div class="position-values"><small>Status</small><b>${hit?'Tocou no preço':'Monitorando'}</b><small>${APP.formatDateTime(a.createdAt)}</small></div><button class="ghost-btn small" onclick="deleteAlert('${a.id}')">Excluir</button></div>`;
  }).join('');
}

function checkAlertHits(alerts, currentPrice){
  alerts.forEach(a=>{
    const hit = a.direction==='below' ? currentPrice <= Number(a.price) : currentPrice >= Number(a.price);
    const key='xrp_alert_seen_'+a.id;
    if(hit && !localStorage.getItem(key)){
      localStorage.setItem(key,'1');
      APP.toast('Alerta tocado: '+money(a.price), 'success');
      try{ new Audio('data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAESsAACJWAAACABAAZGF0YQAAAAA=').play().catch(()=>{}); }catch(e){}
    }
  });
}


function renderProPlus(signals){
  const pp = APP.computeProPlus(signals);
  const moneyFmt = (v)=>'R$ '+APP.formatPrice(v||0);
  const set=(id,val)=>{ const el=document.getElementById(id); if(el) el.textContent=val; };
  const cmd=document.getElementById('decisionCommand');
  if(cmd){ cmd.className='decision-command '+(pp.suggestionClass||''); }
  set('ppSuggestion', pp.suggestion);
  set('ppAction', pp.action);
  set('ppScoreText', 'Score: '+pp.score+'/5');
  const scoreBar=document.getElementById('ppScoreBar');
  if(scoreBar) scoreBar.style.width=(pp.score*20)+'%';
  set('ppSwing', pp.hybridMode);
  set('ppScalp', pp.scalpMode);
  set('ppFlow', pp.flowState);
  set('ppFlowDetail', 'Volume atual: '+pp.volumeRatio.toFixed(2)+'x da média');
  set('ppFakeBreak', pp.falseUp ? 'Possível falso rompimento de topo' : pp.falseDown ? 'Possível falso rompimento de fundo' : 'Não detectado');
  set('ppBuyPct', pp.buyPct.toFixed(1)+'%');
  set('ppSellPct', pp.sellPct.toFixed(1)+'%');
  set('ppDelta', 'Delta estimado: '+APP.formatCompact(pp.delta));
  const buyBar=document.getElementById('ppBuyBar');
  const sellBar=document.getElementById('ppSellBar');
  if(buyBar) buyBar.style.width=Math.max(6,pp.buyPct)+'%';
  if(sellBar) sellBar.style.width=Math.max(6,pp.sellPct)+'%';
  set('ppLiqAbove', moneyFmt(pp.liquidityAbove)+' • provável alvo de busca acima');
  set('ppLiqBelow', moneyFmt(pp.liquidityBelow)+' • provável alvo/defesa abaixo');
  const activeLong = pp.current >= pp.vwap;
  set('ppStop', activeLong ? moneyFmt(pp.riskPlan.stopBuy) : moneyFmt(pp.riskPlan.stopSell));
  set('ppTarget', activeLong ? moneyFmt(pp.riskPlan.targetBuy) : moneyFmt(pp.riskPlan.targetSell));
  set('ppRiskHint', pp.riskPlan.lotHint);
}

function loadPro(){
  return Promise.all([APP.getMarketBundle('15m',240), readTrades(), readAlerts()]).then(([market,trades,alerts])=>{
    proSignals = APP.computeSignals(market || {});
    renderProPlus(proSignals);
    setText('proPriceNow', 'Preço: ' + money(proSignals.currentPrice));
    renderStats(trades || [], alerts || []);
    renderTrades(trades || []);
    renderAlerts(alerts || [], proSignals.currentPrice);
    checkAlertHits(alerts || [], proSignals.currentPrice);
  });
}

window.deleteTrade=function(id){ APP.deleteTrade(id).then(loadPro); };
window.deleteAlert=function(id){ APP.deleteAlert(id).then(loadPro); };

document.addEventListener('DOMContentLoaded', function(){
  APP.mountLayout();
  const tradeForm=document.getElementById('tradeForm');
  if(tradeForm) tradeForm.addEventListener('submit', function(e){
    e.preventDefault();
    APP.saveTrade({ side:tradeSide.value, result:tradeResult.value, entry:Number(tradeEntry.value), exit:tradeExit.value?Number(tradeExit.value):'', setup:tradeSetup.value, note:tradeNote.value }).then(()=>{ tradeForm.reset(); APP.toast('Trade salvo no diário.', 'success'); loadPro(); });
  });
  const alertForm=document.getElementById('alertForm');
  if(alertForm) alertForm.addEventListener('submit', function(e){
    e.preventDefault();
    APP.saveAlert({ price:Number(alertPrice.value), direction:alertDirection.value, label:alertLabel.value }).then(()=>{ alertForm.reset(); APP.toast('Alerta ativado.', 'success'); loadPro(); });
  });
  APP.startAutoRefresh(loadPro,{ intervalMs: window.APP_CONFIG.AUTO_REFRESH_MS || 30000, errorMessage:'Falha ao atualizar Diário PRO.' });
});
