import "./styles/main.css";
import { readSession, showApp, showLogin, bindLoginForm, bindLogout, validateSession } from "./auth.js";
import { bindNavigation, bindSidebarToggle, initTheme } from "./shell.js";
import { bindUserForms, loadUsers } from "./users.js";
import { bindReports, loadReports } from "./reports.js";
import { bindOperations, loadOperations } from "./operations.js";
import { bindDashboard, loadDashboard } from "./dashboard.js";

async function bootstrap() {
  initTheme();
  bindNavigation();
  bindSidebarToggle();
  bindLoginForm();
  bindLogout();
  bindUserForms();
  bindDashboard();
  bindReports();
  bindOperations();

  const session = readSession();
  if (session) {
    const verifiedUser = await validateSession();
    if (verifiedUser) {
      showApp(verifiedUser);
      await loadDashboard();
    } else showLogin();
  } else {
    showLogin();
  }

  try {
    await loadUsers();
  } catch {
    /* ignore until login */
  }
  try {
    await loadReports();
  } catch {
    /* ignore until login */
  }
  await loadOperations();

  window.addEventListener("app:loggedin", async () => {
    await Promise.allSettled([loadUsers(), loadDashboard(), loadReports(1), loadOperations()]);
  });

  window.addEventListener("app:sectionchange", async (event) => {
    if (!readSession()) return;
    const route = event.detail?.section;
    if (route === "dashboard") {
      await loadDashboard();
    }
  });
}

bootstrap();
