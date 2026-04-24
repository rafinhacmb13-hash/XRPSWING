import { getSession, logout } from "./auth.js";
import { $, inDemoMode } from "./utils.js";

export function mountLayout() {
  const session = getSession();
  if (!session && !inDemoMode()) {
    window.location.href = "./login.html";
    return;
  }

  const userName = session?.user?.name || session?.user?.username || "Visitante Demo";
  const modeLabel = inDemoMode() ? "Modo demo local" : "Apps Script + Sheets";
  const userNode = document.getElementById("userName");
  const modeNode = document.getElementById("syncMode");
  if (userNode) userNode.textContent = userName;
  if (modeNode) modeNode.textContent = modeLabel;

  const yearNode = document.getElementById("yearNow");
  if (yearNode) yearNode.textContent = new Date().getFullYear();

  const logoutBtn = $("#logoutBtn");
  if (logoutBtn) logoutBtn.addEventListener("click", logout);

  const mobileMenu = $("#mobileMenuBtn");
  const sidebar = $("#sidebar");
  if (mobileMenu && sidebar) {
    mobileMenu.addEventListener("click", () => sidebar.classList.toggle("open"));
  }
}
