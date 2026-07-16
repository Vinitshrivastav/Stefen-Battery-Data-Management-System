import { SESSION_KEY } from "./constants.js";
import { apiFetch, setToken } from "./api.js";

const $ = (id) => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing #${id}`);
  return el;
};

function initials(name) {
  const parts = (name || "U").trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function readSession() {
  try {
    return sessionStorage.getItem(SESSION_KEY);
  } catch {
    return null;
  }
}

export function persistSession(user, token) {
  try {
    sessionStorage.setItem(SESSION_KEY, user);
    setToken(token);
  } catch {
    /* ignore */
  }
}

export function clearSession() {
  try {
    sessionStorage.removeItem(SESSION_KEY);
    setToken(null);
  } catch {
    /* ignore */
  }
}

/**
 * @param {string | null} sessionUser
 */
export function showApp(sessionUser) {
  $("login-screen").style.display = "none";
  $("app").classList.add("visible");
  $("display-name").textContent = sessionUser || "Admin";
  $("avatar-initials").textContent = initials(sessionUser || "Admin");
  const settingsUser = document.getElementById("settings-user-name");
  if (settingsUser) settingsUser.textContent = sessionUser || "Admin";
  window.dispatchEvent(new CustomEvent("app:loggedin"));
}

export function showLogin() {
  $("app").classList.remove("visible");
  $("login-screen").style.display = "";
  const err = $("login-error");
  err.textContent = "";
  window.dispatchEvent(new CustomEvent("app:loggedout"));
}

export function bindLoginForm() {
  $("login-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const loginError = $("login-error");
    loginError.textContent = "";
    const u = $("login-user").value.trim();
    const p = $("login-pass").value;
    try {
      const payload = await apiFetch("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ username: u, password: p }),
      });
      persistSession(payload.user.username, payload.token);
      showApp(payload.user.username);
    } catch (error) {
      loginError.textContent = error.message || "Invalid username or password.";
    }
  });
}

export function bindLogout() {
  $("logout-btn").addEventListener("click", () => {
    clearSession();
    showLogin();
    $("login-user").value = "";
    $("login-pass").value = "";
  });
}

export async function validateSession() {
  try {
    const payload = await apiFetch("/api/auth/me");
    return payload.user?.username || null;
  } catch {
    clearSession();
    return null;
  }
}
