document.addEventListener("DOMContentLoaded", function () {
  const helper = document.getElementById("loginHelper");
  if (helper) helper.textContent = (APP.inDemoMode() || APP.isFileMode()) ? "Modo demo/local ativo. Use demo / demo123." : "Entre com o usuário salvo no Google Sheets.";
  const existing = APP.getSession();
  if (existing && existing.expiresAt > Date.now()) { window.location.href = "./index.html"; return; }
  const form = document.getElementById("loginForm");
  if (!form) return;
  form.addEventListener("submit", function (event) {
    event.preventDefault();
    const fd = new FormData(form);
    APP.login(String(fd.get("username") || "").trim(), String(fd.get("password") || "").trim())
      .then(function (result) {
        if (!result.ok) { APP.toast(result.error || "Falha ao entrar.", "error"); return; }
        APP.toast("Login realizado com sucesso.");
        setTimeout(function () { window.location.href = "./index.html"; }, 280);
      })
      .catch(function () { APP.toast("Não foi possível processar o login.", "error"); });
  });
});