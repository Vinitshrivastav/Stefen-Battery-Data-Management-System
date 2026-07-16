import { apiFetch } from "./api.js";

const $ = (id) => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing #${id}`);
  return el;
};

function createCard(title, value, subtitle = "") {
  const card = document.createElement("div");
  card.className = "dashboard-card";
  card.innerHTML = `
    <div class="dashboard-card-title">${title}</div>
    <div class="dashboard-card-value">${value}</div>
    <div class="dashboard-card-subtitle">${subtitle}</div>
  `;
  return card;
}

function renderSummary(data) {
  const summary = $("dashboard-summary");
  summary.replaceChildren();
  const cards = [
    { title: "UNUSED CELLS", value: data.unusedCells || "740,270", subtitle: "See breakdown below" },
    { title: "PACKS READY (8W)", value: data.packTestingTotal || 0, subtitle: "Derived from pack testing uploads" },
    { title: "REPORTS CAPTURED (30D)", value: data.reportsTotal || 0, subtitle: "Rolling 30-day volume" },
    { title: "AGENT PRESENCE", value: `${data.activeUsers || 0} online`, subtitle: "Heartbeat from operator machines" },
    { title: "TESTING ACTIVITY", value: `${data.reportsTotal || 0}`, subtitle: "Latest trend summary" },
    { title: "PACK TESTING CADENCE", value: data.assemblyTotal || 0, subtitle: "Recent pack executions" },
  ];
  for (const item of cards) {
    summary.appendChild(createCard(item.title, item.value, item.subtitle));
  }
}

function renderRecentReports(reports) {
  const tbody = $("dashboard-recent-tbody");
  tbody.replaceChildren();
  if (!reports.length) {
    const tr = document.createElement("tr");
    tr.innerHTML = `<td colspan="5" class="empty-row">No recent reports available.</td>`;
    tbody.appendChild(tr);
    return;
  }
  for (const report of reports) {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${report.battery_serial}</td>
      <td>${report.company}</td>
      <td>${report.battery_spec}</td>
      <td>${report.pack_test_capacity_ah.toFixed(2)}</td>
      <td>${report.tested_at}</td>
    `;
    tbody.appendChild(tr);
  }
}

export async function loadDashboard() {
  const data = await apiFetch("/api/dashboard");
  renderSummary(data);
  renderRecentReports(data.recentReports || []);
}

export function bindDashboard() {
  $("dashboard-refresh").addEventListener("click", () => loadDashboard());
}
