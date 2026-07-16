import { DARK_KEY } from "./constants.js";

const VALID_SECTIONS = new Set([
  "dashboard",
  "reports",
  "grading",
  "pack-assembly",
  "pack-testing",
  "analytics",
  "agent-control",
  "system-settings",
  "users",
]);

function activateSection(section) {
  document.querySelectorAll(".nav-item").forEach((btn) => {
    btn.classList.toggle("active", btn.getAttribute("data-section") === section);
  });
  document.querySelectorAll(".section").forEach((el) => {
    el.classList.add("section-hidden");
  });
  const target = document.getElementById(`section-${section}`);
  if (target) target.classList.remove("section-hidden");
}

function getRouteSection() {
  const hash = window.location.hash.replace(/^#/, "");
  if (VALID_SECTIONS.has(hash)) return hash;
  return "dashboard";
}

export function bindNavigation() {
  document.querySelectorAll(".nav-item").forEach((btn) => {
    btn.addEventListener("click", () => {
      const section = btn.getAttribute("data-section");
      if (!section) return;
      window.location.hash = section;
    });
  });

  const updateRoute = () => {
    const section = getRouteSection();
    activateSection(section);
    window.dispatchEvent(new CustomEvent("app:sectionchange", { detail: { section } }));
  };

  window.addEventListener("hashchange", updateRoute);
  updateRoute();
}

export function bindSidebarToggle() {
  document.getElementById("toggle-sidebar")?.addEventListener("click", () => {
    document.body.classList.toggle("sidebar-collapsed");
  });
}

function applyTheme(dark) {
  document.documentElement.classList.toggle("dark", dark);
  try {
    localStorage.setItem(DARK_KEY, dark ? "1" : "0");
  } catch {
    /* ignore */
  }
}

export function initTheme() {
  try {
    if (localStorage.getItem(DARK_KEY) === "1") applyTheme(true);
  } catch {
    /* ignore */
  }
  document.getElementById("toggle-theme")?.addEventListener("click", () => {
    applyTheme(!document.documentElement.classList.contains("dark"));
  });
}
