import { apiFetch } from "./api.js";

let currentPage = 1;
let totalPages = 1;

const $ = (id) => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing #${id}`);
  return el;
};

function queryString(page) {
  const params = new URLSearchParams();
  const pageSize = $("reports-rows-per-page").value || "15";
  params.set("page", String(page));
  params.set("pageSize", pageSize);
  const company = $("filter-company").value.trim();
  const from = $("filter-from").value;
  const to = $("filter-to").value;
  const packFrom = $("filter-pack-from").value.trim();
  const packTo = $("filter-pack-to").value.trim();
  if (company) params.set("company", company);
  if (from) params.set("from", from);
  if (to) params.set("to", to);
  if (packFrom) params.set("packIdFrom", packFrom);
  if (packTo) params.set("packIdTo", packTo);
  return params.toString();
}

function renderRows(rows) {
  const tbody = $("reports-tbody");
  tbody.replaceChildren();
  for (const row of rows) {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${row.battery_serial}</td>
      <td>${row.bms_sno}</td>
      <td>${row.battery_spec}</td>
      <td>${row.cell_spec}</td>
      <td>${row.company}</td>
      <td>${row.cells}</td>
      <td>${row.pack_test_capacity_ah.toFixed(4)}</td>
      <td>${row.diff_mah}</td>
      <td>${row.gear_no}</td>
      <td>${row.assembled_at}</td>
      <td>${row.tested_at}</td>
      <td>${row.time_taken}</td>
    `;
    tbody.appendChild(tr);
  }
}

export async function loadReports(page = 1) {
  const payload = await apiFetch(`/api/reports?${queryString(page)}`);
  renderRows(payload.reports);
  currentPage = payload.pagination.page;
  totalPages = payload.pagination.totalPages;
  $("reports-page-label").textContent = `${currentPage} / ${totalPages}`;
  $("reports-total").textContent = String(payload.pagination.total);
}

export function bindReports() {
  $("reports-apply").addEventListener("click", () => loadReports(1));
  $("reports-prev").addEventListener("click", () => {
    if (currentPage > 1) loadReports(currentPage - 1);
  });
  $("reports-next").addEventListener("click", () => {
    if (currentPage < totalPages) loadReports(currentPage + 1);
  });
  $("reports-download").addEventListener("click", async () => {
    const response = await apiFetch(`/api/reports/export?${queryString(1)}`);
    const blob = await response.blob();
    const href = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = href;
    a.download = `battery-reports-${Date.now()}.xlsx`;
    a.click();
    URL.revokeObjectURL(href);
  });
}
