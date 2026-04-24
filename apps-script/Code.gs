/**
 * XRP/BRL Radar Pro - Backend em Google Apps Script
 * Sheets automáticas:
 * - Users
 * - Sessions
 * - Positions
 * - Annotations
 */

var APP_TITLE = 'XRP/BRL Radar Pro';
var DEFAULT_ADMIN_USER = 'admin';
var DEFAULT_ADMIN_PASSWORD = 'admin123';
var SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7;
var BINANCE_BASE = 'https://data-api.binance.vision/api/v3';
var COINGECKO_BASE = 'https://api.coingecko.com/api/v3';
var NEWS_BASE = 'https://news.google.com/rss/search';
var NEWS_CACHE_SECONDS = 60;

function doGet(e) {
  ensureSetup_();
  var action = (e && e.parameter && e.parameter.action) || 'ping';

  if (action === 'ping') return json_({ ok: true, app: APP_TITLE, now: new Date().toISOString() });
  if (action === 'validate') return handleValidate_(e);
  if (action === 'marketBundle') return handleMarketBundle_(e);
  if (action === 'news') return handleNews_(e);
  if (action === 'positions') return handlePositions_(e);
  if (action === 'annotations') return handleAnnotations_(e);
  if (action === 'trades') return handleTrades_(e);
  if (action === 'alerts') return handleAlerts_(e);

  return json_({ ok: false, error: 'Ação GET não reconhecida.' });
}

function doPost(e) {
  ensureSetup_();
  var payload = parseBody_(e);
  var action = payload.action || '';

  if (action === 'login') return handleLogin_(payload);
  if (action === 'savePosition') return handleSavePosition_(payload);
  if (action === 'deletePosition') return handleDeletePosition_(payload);
  if (action === 'saveAnnotation') return handleSaveAnnotation_(payload);
  if (action === 'deleteAnnotation') return handleDeleteAnnotation_(payload);
  if (action === 'saveTrade') return handleSaveTrade_(payload);
  if (action === 'deleteTrade') return handleDeleteTrade_(payload);
  if (action === 'saveAlert') return handleSaveAlert_(payload);
  if (action === 'deleteAlert') return handleDeleteAlert_(payload);

  return json_({ ok: false, error: 'Ação POST não reconhecida.' });
}

function handleValidate_(e) {
  var session = requireSession_((e.parameter && e.parameter.token) || '');
  if (!session.ok) return json_(session);
  return json_({ ok: true, session: session.session, user: { username: session.session.username, name: session.session.name } });
}

function handleLogin_(payload) {
  var username = String(payload.username || '').trim().toLowerCase();
  var password = String(payload.password || '').trim();

  if (!username || !password) return json_({ ok: false, error: 'Informe usuário e senha.' });

  var user = getUserByUsername_(username);
  if (!user) return json_({ ok: false, error: 'Usuário não encontrado.' });
  if (String(user.enabled) !== 'true') return json_({ ok: false, error: 'Usuário desabilitado.' });

  if (user.passwordHash !== hash_(password)) {
    return json_({ ok: false, error: 'Senha inválida.' });
  }

  cleanupSessions_();

  var token = Utilities.getUuid();
  var expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString();
  var sheet = getSheet_('Sessions');
  sheet.appendRow([token, username, expiresAt, new Date().toISOString()]);

  return json_({
    ok: true,
    token: token,
    user: {
      username: username,
      name: user.name || username
    },
    expiresAt: Date.now() + SESSION_TTL_MS
  });
}

function handlePositions_(e) {
  var session = requireSession_((e.parameter && e.parameter.token) || '');
  if (!session.ok) return json_(session);

  var sheet = getSheet_('Positions');
  var values = rowsAsObjects_(sheet);
  var rows = values
    .filter(function (row) { return row.username === session.session.username; })
    .sort(function (a, b) { return String(b.createdAt).localeCompare(String(a.createdAt)); });

  return json_({ ok: true, items: rows });
}

function handleAnnotations_(e) {
  var session = requireSession_((e.parameter && e.parameter.token) || '');
  if (!session.ok) return json_(session);

  var sheet = getSheet_('Annotations');
  var values = rowsAsObjects_(sheet);
  var rows = values
    .filter(function (row) { return row.username === session.session.username; })
    .sort(function (a, b) { return String(b.createdAt).localeCompare(String(a.createdAt)); });

  return json_({ ok: true, items: rows });
}

function handleSavePosition_(payload) {
  var session = requireSession_(payload.token);
  if (!session.ok) return json_(session);

  var pos = payload.position || {};
  var id = Utilities.getUuid();
  getSheet_('Positions').appendRow([
    id,
    session.session.username,
    String(pos.side || 'buy'),
    Number(pos.entry || 0),
    pos.stop === null || pos.stop === '' || typeof pos.stop === 'undefined' ? '' : Number(pos.stop),
    pos.target === null || pos.target === '' || typeof pos.target === 'undefined' ? '' : Number(pos.target),
    String(pos.label || ''),
    String(pos.time || ''),
    new Date().toISOString()
  ]);

  return json_({ ok: true, item: { id: id } });
}

function handleDeletePosition_(payload) {
  var session = requireSession_(payload.token);
  if (!session.ok) return json_(session);
  deleteByIdAndUsername_('Positions', payload.id, session.session.username);
  return json_({ ok: true });
}

function handleSaveAnnotation_(payload) {
  var session = requireSession_(payload.token);
  if (!session.ok) return json_(session);

  var item = payload.annotation || {};
  var id = Utilities.getUuid();
  getSheet_('Annotations').appendRow([
    id,
    session.session.username,
    Number(item.price || 0),
    String(item.note || ''),
    String(item.time || ''),
    new Date().toISOString()
  ]);

  return json_({ ok: true, item: { id: id } });
}

function handleDeleteAnnotation_(payload) {
  var session = requireSession_(payload.token);
  if (!session.ok) return json_(session);
  deleteByIdAndUsername_('Annotations', payload.id, session.session.username);
  return json_({ ok: true });
}


function handleTrades_(e) {
  var session = requireSession_((e.parameter && e.parameter.token) || '');
  if (!session.ok) return json_(session);
  var rows = rowsAsObjects_(getSheet_('Trades')).filter(function (row) { return row.username === session.session.username; }).sort(function(a,b){ return String(b.createdAt).localeCompare(String(a.createdAt)); });
  return json_({ ok:true, items: rows });
}
function handleAlerts_(e) {
  var session = requireSession_((e.parameter && e.parameter.token) || '');
  if (!session.ok) return json_(session);
  var rows = rowsAsObjects_(getSheet_('Alerts')).filter(function (row) { return row.username === session.session.username; }).sort(function(a,b){ return String(b.createdAt).localeCompare(String(a.createdAt)); });
  return json_({ ok:true, items: rows });
}
function handleSaveTrade_(payload) {
  var session = requireSession_(payload.token); if (!session.ok) return json_(session);
  var t = payload.trade || {}; var id = t.id || Utilities.getUuid();
  getSheet_('Trades').appendRow([id, session.session.username, String(t.side||'buy'), Number(t.entry||0), t.exit === '' || typeof t.exit === 'undefined' ? '' : Number(t.exit), String(t.result||'open'), String(t.setup||''), String(t.note||''), t.createdAt || new Date().toISOString()]);
  return json_({ ok:true, item:{ id:id } });
}
function handleDeleteTrade_(payload) { var session=requireSession_(payload.token); if(!session.ok) return json_(session); deleteByIdAndUsername_('Trades', payload.id, session.session.username); return json_({ok:true}); }
function handleSaveAlert_(payload) {
  var session = requireSession_(payload.token); if (!session.ok) return json_(session);
  var a = payload.alert || {}; var id = a.id || Utilities.getUuid();
  getSheet_('Alerts').appendRow([id, session.session.username, Number(a.price||0), String(a.direction||'above'), String(a.label||''), String(a.active === false ? 'false' : 'true'), a.createdAt || new Date().toISOString()]);
  return json_({ ok:true, item:{ id:id } });
}
function handleDeleteAlert_(payload) { var session=requireSession_(payload.token); if(!session.ok) return json_(session); deleteByIdAndUsername_('Alerts', payload.id, session.session.username); return json_({ok:true}); }

function handleMarketBundle_(e) {
  var cache = CacheService.getScriptCache();
  var interval = (e.parameter && e.parameter.interval) || '15m';
  var limit = Number((e.parameter && e.parameter.limit) || 240);
  var cacheKey = 'marketBundle_' + interval + '_' + limit;
  var cached = cache.get(cacheKey);
  if (cached) return json_(JSON.parse(cached));

  var result = {
    ok: true,
    generatedAt: new Date().toISOString(),
    mode: 'apps-script',
    xrp: getMarketData_('XRPBRL', 'ripple', interval, limit, 'brl'),
    btc: getMarketData_('BTCBRL', 'bitcoin', interval, limit, 'brl'),
    xrpUsd: getMarketData_('XRPUSDT', 'ripple', interval, limit, 'usd'),
    usdBrl: getFxData_()
  };

  cache.put(cacheKey, JSON.stringify(result), 15);
  return json_(result);
}

function handleNews_(e) {
  var query = ((e.parameter && e.parameter.query) || 'XRP Ripple Brasil Bitcoin').trim();
  var cache = CacheService.getScriptCache();
  var cacheKey = 'news_v2_' + Utilities.base64EncodeWebSafe(query).slice(0, 80);
  var cached = cache.get(cacheKey);
  if (cached) return json_(JSON.parse(cached));

  var url = NEWS_BASE + '?q=' + encodeURIComponent(query) + '&hl=pt-BR&gl=BR&ceid=BR:pt-419';
  var xmlText = UrlFetchApp.fetch(url, { muteHttpExceptions: true }).getContentText();
  var doc = XmlService.parse(xmlText);
  var root = doc.getRootElement();
  var channel = root.getChild('channel');
  var items = channel ? channel.getChildren('item') : [];
  var parsed = items.slice(0, 18).map(function (item) {
    var sourceNode = item.getChild('source');
    var rawDescription = item.getChildText('description') || '';
    return {
      title: cleanHtml_(item.getChildText('title') || ''),
      link: item.getChildText('link') || '',
      publishedAt: item.getChildText('pubDate') || '',
      source: sourceNode ? sourceNode.getText() : 'Google News',
      summary: cleanHtml_(rawDescription).slice(0, 220),
      category: 'Mercado'
    };
  }).filter(function (item) { return item.title; });

  var result = { ok: true, mode: 'Google News RSS via Apps Script', generatedAt: new Date().toISOString(), query: query, items: parsed };
  cache.put(cacheKey, JSON.stringify(result), NEWS_CACHE_SECONDS);
  return json_(result);
}

function getMarketData_(symbol, coinId, interval, limit, vsCurrency) {
  var fromBinance = getBinanceData_(symbol, interval, limit);
  if (fromBinance.ok) return fromBinance;
  return getCoinGeckoFallback_(coinId, symbol, limit, vsCurrency);
}

function getFxData_() {
  try {
    var url = 'https://economia.awesomeapi.com.br/json/last/USD-BRL';
    var raw = safeJsonParse_(UrlFetchApp.fetch(url, { muteHttpExceptions: true }).getContentText(), {});
    var item = (raw || {}).USDBRL || {};
    return {
      ok: true,
      source: 'awesomeapi',
      symbol: 'USDBRL',
      interval: '1h',
      candles: [],
      ticker: {
        price: Number(item.bid || 0),
        changePct: Number(item.pctChange || 0),
        bid: Number(item.bid || 0),
        ask: Number(item.ask || item.bid || 0),
        high24h: Number(item.high || item.bid || 0),
        low24h: Number(item.low || item.bid || 0),
        volume24h: 0
      },
      aggTrades: []
    };
  } catch (error) {
    return getMarketData_('USDTBRL', 'tether', '1h', 60, 'brl');
  }
}

function getBinanceData_(symbol, interval, limit) {
  try {
    var klinesUrl = BINANCE_BASE + '/klines?symbol=' + encodeURIComponent(symbol) + '&interval=' + encodeURIComponent(interval) + '&limit=' + encodeURIComponent(limit);
    var tickerUrl = BINANCE_BASE + '/ticker/24hr?symbol=' + encodeURIComponent(symbol);
    var bookUrl = BINANCE_BASE + '/ticker/bookTicker?symbol=' + encodeURIComponent(symbol);
    var tradesUrl = BINANCE_BASE + '/aggTrades?symbol=' + encodeURIComponent(symbol) + '&limit=250';

    var responses = UrlFetchApp.fetchAll([
      { url: klinesUrl, muteHttpExceptions: true },
      { url: tickerUrl, muteHttpExceptions: true },
      { url: bookUrl, muteHttpExceptions: true },
      { url: tradesUrl, muteHttpExceptions: true }
    ]);

    var klinesRaw = JSON.parse(responses[0].getContentText());
    if (!klinesRaw || !klinesRaw.length || klinesRaw.code) throw new Error('Sem klines em Binance para ' + symbol);

    var tickerRaw = safeJsonParse_(responses[1].getContentText(), {});
    var bookRaw = safeJsonParse_(responses[2].getContentText(), {});
    var tradesRaw = safeJsonParse_(responses[3].getContentText(), []);

    return {
      ok: true,
      source: 'binance',
      symbol: symbol,
      interval: interval,
      candles: klinesRaw.map(function (k) {
        return {
          time: Math.floor(Number(k[0]) / 1000),
          open: Number(k[1]),
          high: Number(k[2]),
          low: Number(k[3]),
          close: Number(k[4]),
          volume: Number(k[5])
        };
      }),
      ticker: {
        price: Number(tickerRaw.lastPrice || 0),
        changePct: Number(tickerRaw.priceChangePercent || 0),
        bid: Number(bookRaw.bidPrice || 0),
        ask: Number(bookRaw.askPrice || 0),
        high24h: Number(tickerRaw.highPrice || 0),
        low24h: Number(tickerRaw.lowPrice || 0),
        volume24h: Number(tickerRaw.volume || 0)
      },
      aggTrades: Array.isArray(tradesRaw) ? tradesRaw : []
    };
  } catch (error) {
    return { ok: false, source: 'binance', symbol: symbol, error: String(error) };
  }
}

function getCoinGeckoFallback_(coinId, symbol, limit, vsCurrency) {
  try {
    var currency = (vsCurrency || 'brl').toLowerCase();
    var url = COINGECKO_BASE + '/coins/' + coinId + '/market_chart?vs_currency=' + encodeURIComponent(currency) + '&days=3';
    var raw = safeJsonParse_(UrlFetchApp.fetch(url, { muteHttpExceptions: true }).getContentText(), {});
    var prices = raw.prices || [];
    var volumes = raw.total_volumes || [];
    if (!prices.length) throw new Error('Sem dados em CoinGecko.');

    var candles = [];
    var size = Math.max(1, Math.floor(prices.length / Math.min(limit, 120)));

    for (var i = 0; i < prices.length; i += size) {
      var slice = prices.slice(i, i + size);
      var volumeSlice = volumes.slice(i, i + size);
      if (!slice.length) continue;
      var opens = slice[0][1];
      var closes = slice[slice.length - 1][1];
      var highs = Math.max.apply(null, slice.map(function (p) { return p[1]; }));
      var lows = Math.min.apply(null, slice.map(function (p) { return p[1]; }));
      var volumeSum = volumeSlice.reduce(function (acc, item) { return acc + Number(item[1] || 0); }, 0);
      candles.push({
        time: Math.floor(Number(slice[slice.length - 1][0]) / 1000),
        open: Number(opens),
        high: Number(highs),
        low: Number(lows),
        close: Number(closes),
        volume: Number(volumeSum)
      });
    }

    candles = candles.slice(-limit);

    var last = candles[candles.length - 1];
    var prev = candles[candles.length - 2] || last;

    return {
      ok: true,
      source: 'coingecko-fallback',
      symbol: symbol,
      interval: 'fallback',
      candles: candles,
      ticker: {
        price: last.close,
        changePct: Number((((last.close / prev.close) - 1) * 100).toFixed(2)),
        bid: last.close * 0.999,
        ask: last.close * 1.001,
        high24h: Math.max.apply(null, candles.slice(-24).map(function (c) { return c.high; })),
        low24h: Math.min.apply(null, candles.slice(-24).map(function (c) { return c.low; })),
        volume24h: candles.slice(-24).reduce(function (acc, c) { return acc + c.volume; }, 0)
      },
      aggTrades: []
    };
  } catch (error) {
    return { ok: false, source: 'coingecko-fallback', symbol: symbol, error: String(error) };
  }
}

function requireSession_(token) {
  cleanupSessions_();
  token = String(token || '').trim();
  if (!token) return { ok: false, error: 'Sessão inválida.' };

  var rows = rowsAsObjects_(getSheet_('Sessions'));
  var session = rows.filter(function (row) { return row.token === token; })[0];
  if (!session) return { ok: false, error: 'Sessão não encontrada.' };

  if (new Date(session.expiresAt).getTime() < Date.now()) {
    return { ok: false, error: 'Sessão expirada.' };
  }

  var user = getUserByUsername_(session.username);
  session.name = user ? user.name : session.username;
  return { ok: true, session: session };
}

function cleanupSessions_() {
  var sheet = getSheet_('Sessions');
  var values = sheet.getDataRange().getValues();
  if (values.length <= 1) return;
  for (var i = values.length; i >= 2; i--) {
    var expiresAt = values[i - 1][2];
    if (expiresAt && new Date(expiresAt).getTime() < Date.now()) {
      sheet.deleteRow(i);
    }
  }
}

function deleteByIdAndUsername_(sheetName, id, username) {
  var sheet = getSheet_(sheetName);
  var values = sheet.getDataRange().getValues();
  for (var i = values.length; i >= 2; i--) {
    if (String(values[i - 1][0]) === String(id) && String(values[i - 1][1]) === String(username)) {
      sheet.deleteRow(i);
      break;
    }
  }
}

function getUserByUsername_(username) {
  var rows = rowsAsObjects_(getSheet_('Users'));
  return rows.filter(function (row) { return String(row.username).toLowerCase() === String(username).toLowerCase(); })[0] || null;
}

function parseBody_(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) return {};
    return JSON.parse(e.postData.contents);
  } catch (error) {
    return {};
  }
}

function json_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function hash_(text) {
  var digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, text, Utilities.Charset.UTF_8);
  return digest.map(function (b) {
    var v = (b < 0 ? b + 256 : b).toString(16);
    return v.length === 1 ? '0' + v : v;
  }).join('');
}

function ensureSetup_() {
  ensureSheet_('Users', ['username', 'passwordHash', 'name', 'enabled', 'createdAt']);
  ensureSheet_('Sessions', ['token', 'username', 'expiresAt', 'createdAt']);
  ensureSheet_('Positions', ['id', 'username', 'side', 'entry', 'stop', 'target', 'label', 'time', 'createdAt']);
  ensureSheet_('Annotations', ['id', 'username', 'price', 'note', 'time', 'createdAt']);
  ensureSheet_('Trades', ['id', 'username', 'side', 'entry', 'exit', 'result', 'setup', 'note', 'createdAt']);
  ensureSheet_('Alerts', ['id', 'username', 'price', 'direction', 'label', 'active', 'createdAt']);

  var users = rowsAsObjects_(getSheet_('Users'));
  if (!users.length) {
    getSheet_('Users').appendRow([
      DEFAULT_ADMIN_USER,
      hash_(DEFAULT_ADMIN_PASSWORD),
      'Administrador',
      true,
      new Date().toISOString()
    ]);
  }
}

function ensureSheet_(name, headers) {
  var sheet = getSheet_(name);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(headers);
    sheet.setFrozenRows(1);
  }
}

function getSheet_(name) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(name);
  if (!sheet) sheet = ss.insertSheet(name);
  return sheet;
}

function rowsAsObjects_(sheet) {
  var values = sheet.getDataRange().getValues();
  if (values.length <= 1) return [];
  var headers = values[0];
  return values.slice(1).filter(function (row) {
    return row.join('') !== '';
  }).map(function (row) {
    var obj = {};
    headers.forEach(function (key, index) {
      obj[key] = row[index];
    });
    return obj;
  });
}

function safeJsonParse_(text, fallback) {
  try {
    return JSON.parse(text);
  } catch (error) {
    return fallback;
  }
}

function cleanHtml_(text) {
  return String(text || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}
