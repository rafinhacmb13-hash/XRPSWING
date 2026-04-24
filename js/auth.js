import { clearStorage, getRootUrl, inDemoMode, readStorage, uid, writeStorage } from "./utils.js";

const SESSION_KEY = window.APP_CONFIG.STORAGE_KEYS.session;

async function postJSON(payload) {
  const url = getRootUrl();
  const response = await fetch(url, {
    method: "POST",
    body: JSON.stringify(payload)
  });
  return response.json();
}

export async function login(username, password) {
  if (inDemoMode()) {
    if (
      username === window.APP_CONFIG.DEMO_CREDENTIALS.username &&
      password === window.APP_CONFIG.DEMO_CREDENTIALS.password
    ) {
      const session = {
        token: uid("demo"),
        user: {
          username,
          name: "Usuário Demo",
          mode: "demo"
        },
        mode: "demo",
        expiresAt: Date.now() + 1000 * 60 * 60 * 24 * 30
      };
      writeStorage(SESSION_KEY, session);
      return { ok: true, ...session };
    }
    return { ok: false, error: "Usuário ou senha inválidos no modo demo." };
  }

  const data = await postJSON({ action: "login", username, password });
  if (data?.ok) writeStorage(SESSION_KEY, data);
  return data;
}

export function getSession() {
  const session = readStorage(SESSION_KEY);
  if (!session) return null;
  if (session.expiresAt && session.expiresAt < Date.now()) {
    clearStorage(SESSION_KEY);
    return null;
  }
  return session;
}

export function logout() {
  clearStorage(SESSION_KEY);
  window.location.href = "./login.html";
}

export async function validateSession() {
  const session = getSession();
  if (!session) return { ok: false };
  if (session.mode === "demo" || inDemoMode()) return { ok: true, session };
  const url = `${getRootUrl()}?action=validate&token=${encodeURIComponent(session.token)}`;
  const response = await fetch(url);
  const data = await response.json();
  if (!data?.ok) clearStorage(SESSION_KEY);
  return data;
}
