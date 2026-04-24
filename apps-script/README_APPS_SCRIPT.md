# Apps Script - como publicar

1. Crie uma planilha nova no Google Sheets.
2. Abra **Extensões > Apps Script**.
3. Apague o conteúdo padrão e cole o arquivo `Code.gs`.
4. No editor, crie também o arquivo `appsscript.json` e substitua pelo conteúdo enviado.
5. Salve o projeto.
6. Clique em **Implantar > Nova implantação > Aplicativo da web**.
7. Execute como **você**.
8. Quem tem acesso: **Qualquer pessoa com o link**.
9. Copie a URL final do Web App.
10. No arquivo `config.js` do site, preencha:
   ```js
   APPS_SCRIPT_URL: "SUA_URL_AQUI",
   DEMO_MODE: false,
   ```
11. No primeiro uso, o script cria automaticamente as abas:
   - Users
   - Sessions
   - Positions
   - Annotations

## Login inicial
- Usuário: `admin`
- Senha: `admin123`

Depois do primeiro teste, altere a senha manualmente na aba **Users** trocando a hash ou me peça depois que eu te entrego uma versão com troca de senha pelo painel.

## Observações
- O front-end já funciona em modo demo local mesmo sem Apps Script.
- Com o Apps Script ativo, posições e marcações ficam sincronizadas no Google Sheets.
- Notícias são buscadas por RSS do Google News.
- Dados de mercado tentam usar Binance público; se falhar, entram em fallback por CoinGecko.
