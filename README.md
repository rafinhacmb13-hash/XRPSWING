# XRP/BRL Radar Pro

Site pessoal para acompanhar **XRP/BRL** com:

- dashboard principal
- notícias
- gráfico com marcações
- registro de posições
- correlação com BTC/BRL
- sincronização com **Google Sheets + Apps Script**
- modo demo local para testar sem backend

## Estrutura
- `login.html` — login
- `index.html` — dashboard
- `chart.html` — gráfico + marcações
- `news.html` — notícias
- `styles.css` — visual do site
- `config.js` — configuração principal
- `js/` — scripts do front-end
- `data/` — dados demo locais
- `apps-script/` — backend para Google Apps Script

## Como testar rápido
1. Abra `login.html`
2. Entre com:
   - usuário: `demo`
   - senha: `demo123`

## Como publicar no GitHub Pages
1. Suba todos os arquivos mantendo a mesma estrutura de pastas.
2. Ative GitHub Pages no repositório.
3. Edite `config.js` e coloque a URL do seu Apps Script.
4. Ajuste:
   ```js
   APPS_SCRIPT_URL: "SUA_URL_DO_WEB_APP",
   DEMO_MODE: false
   ```

## Observação
As leituras de melhor ponto de compra, melhor ponto de venda, defesa e agressão são analíticas e servem como apoio visual. Não representam recomendação financeira.

## Compatibilidade local
Esta revisão foi ajustada para abrir também por arquivo local no navegador, sem depender de servidor local, usando dados demo embutidos.

## Nova página profissional de swing
- `swing.html`: mesa dedicada para montagem de posição, entradas em etapas, invalidação e redução parcial.


## Versão PRO+ Híbrida

Esta versão adiciona um módulo de decisão para swing + scalping:
- Score operacional de 0 a 5.
- Leitura de força compradora/vendedora e delta estimado.
- Detecção de possível falso rompimento.
- Mapa de liquidez acima/abaixo.
- Sugestão automática: compra planejada, venda/realização, cuidado ou não operar.
- Gestão de risco com stop e alvo técnico sugeridos.
- Atualização automática sem precisar apertar F5.

Observação: os sinais são ferramentas de apoio e não recomendação financeira. Use sempre gestão de risco.
