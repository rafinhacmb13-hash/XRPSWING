let newsItemsCache = [];

function escapeHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function getNewsQuery() {
  const input = document.getElementById("newsQuery");
  const value = input ? input.value.trim() : "";
  return value || (window.APP_CONFIG && window.APP_CONFIG.NEWS_QUERY) || "XRP Ripple Bitcoin Brasil";
}

function setNewsUiStatus(text, type) {
  const status = document.getElementById("newsStatus");
  if (!status) return;
  status.textContent = text;
  status.className = type ? "news-status " + type : "news-status";
}

function renderNewsSkeleton() {
  const root = document.getElementById("newsList");
  if (!root) return;
  root.innerHTML = '<div class="news-skeleton"></div><div class="news-skeleton"></div><div class="news-skeleton"></div>';
}

function classifyImpact(item) {
  const text = ((item.title || '') + ' ' + (item.summary || '')).toLowerCase();
  if (/sec|etf|processo|justiça|regulação|fed|juros|inflação|hack|liquidação|queda forte|alta forte/.test(text)) return { label:'Alto impacto', cls:'high' };
  if (/bitcoin|btc|ripple|banco|parceria|mercado|preço|volume/.test(text)) return { label:'Médio impacto', cls:'medium' };
  return { label:'Baixo impacto', cls:'low' };
}

function normalizeNewsResponse(news) {
  const items = Array.isArray(news && news.items) ? news.items : [];
  const seen = new Set();
  return items
    .filter(function (item) { return item && item.title; })
    .map(function (item) {
      return {
        title: item.title || "",
        link: item.link || "#",
        source: item.source || "Google News",
        summary: item.summary || "Clique para abrir a matéria completa e validar o contexto antes de tomar decisão.",
        publishedAt: item.publishedAt || item.pubDate || item.date || "",
        category: item.category || "Mercado",
        impact: classifyImpact(item)
      };
    })
    .filter(function (item) {
      const key = String(item.title).trim().toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

function renderNewsList(items) {
  const root = document.getElementById("newsList");
  if (!root) return;

  const count = document.getElementById("newsCount");
  if (count) count.textContent = items.length + (items.length === 1 ? " notícia" : " notícias");

  if (!items.length) {
    root.innerHTML = '<div class="empty-state">Nenhuma notícia encontrada agora. Tente outro termo ou confira se o Apps Script está publicado com acesso à internet.</div>';
    return;
  }

  root.innerHTML = items.map(function (item, index) {
    const link = item.link || "#";
    const target = link === "#" ? "" : ' target="_blank" rel="noreferrer"';
    return '' +
      '<article class="news-card large professional-news-card">' +
        '<a href="' + escapeHtml(link) + '"' + target + '>' +
          '<span class="news-impact ' + escapeHtml((item.impact && item.impact.cls) || 'low') + '">' + escapeHtml((item.impact && item.impact.label) || 'Baixo impacto') + '</span>' +
          '<div class="news-card-meta">' +
            '<span>' + escapeHtml(item.source || "Mercado") + '</span>' +
            '<span>' + escapeHtml(APP.formatDateTime(item.publishedAt)) + '</span>' +
          '</div>' +
          '<div class="news-rank">#' + String(index + 1).padStart(2, "0") + '</div>' +
          '<h3>' + escapeHtml(item.title) + '</h3>' +
          '<p>' + escapeHtml(item.summary || "Abrir notícia para leitura completa.") + '</p>' +
          '<span class="inline-link">Abrir matéria</span>' +
        '</a>' +
      '</article>';
  }).join("");
}

function updateNewsMeta(news, items) {
  const updatedAt = document.getElementById("newsUpdatedAt");
  const source = document.getElementById("newsSourceLabel");
  const now = new Date();
  if (updatedAt) updatedAt.textContent = now.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
  if (source) {
    const mode = news && news.mode ? news.mode : (APP.getRootUrl() ? "Apps Script" : "Demo/local");
    source.textContent = mode + " • " + items.length + " itens carregados";
  }
}

function loadNewsPage(options) {
  const opts = options || {};
  if (!opts.silent) {
    setNewsUiStatus("Buscando notícias atualizadas...", "loading");
    if (!newsItemsCache.length) renderNewsSkeleton();
  }
  return APP.getNews(getNewsQuery()).then(function (news) {
    const items = normalizeNewsResponse(news);
    newsItemsCache = items;
    renderNewsList(items);
    updateNewsMeta(news, items);
    setNewsUiStatus("Notícias atualizadas automaticamente.", "success");
  }).catch(function (error) {
    console.error(error);
    setNewsUiStatus("Falha ao atualizar notícias. Mantive a última lista carregada.", "error");
    if (newsItemsCache.length) renderNewsList(newsItemsCache);
    throw error;
  });
}

document.addEventListener("DOMContentLoaded", function () {
  APP.mountLayout();

  const quick = document.getElementById("newsQuickFilter");
  const query = document.getElementById("newsQuery");
  const refreshBtn = document.getElementById("refreshNewsBtn");

  if (quick && query) {
    quick.addEventListener("change", function () {
      query.value = quick.value;
      loadNewsPage({ silent: false });
    });
  }

  let searchTimer = null;
  if (query) {
    query.addEventListener("input", function () {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(function () { loadNewsPage({ silent: false }); }, 700);
    });
  }

  if (refreshBtn) {
    refreshBtn.addEventListener("click", function () {
      refreshBtn.disabled = true;
      refreshBtn.textContent = "Atualizando...";
      Promise.resolve(loadNewsPage({ silent: false }))
        .finally(function () {
          refreshBtn.disabled = false;
          refreshBtn.textContent = "Atualizar notícias";
        });
    });
  }

  APP.startAutoRefresh(function () {
    return loadNewsPage({ silent: true });
  }, {
    intervalMs: window.APP_CONFIG.NEWS_REFRESH_MS || 120000,
    errorMessage: "Não foi possível atualizar as notícias."
  });
});
