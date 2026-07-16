import { apiFetch } from "./api.js";

function byId(id) {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing #${id}`);
  return el;
}

function updatePager(prefix, pagination, label) {
  byId(`${prefix}-total`).textContent = String(pagination.total);
  byId(`${prefix}-page-label`).textContent = `${pagination.page} / ${pagination.totalPages}`;
  byId(`${prefix}-page-label`).dataset.page = String(pagination.page);
  byId(`${prefix}-page-label`).dataset.totalPages = String(pagination.totalPages);
  byId(`${prefix}-total-label`).textContent = label;
}

function pageState(prefix) {
  const label = byId(`${prefix}-page-label`);
  return {
    page: Number(label.dataset.page || 1),
    totalPages: Number(label.dataset.totalPages || 1),
  };
}

function renderRows(tbodyId, rows, columns) {
  const tbody = byId(tbodyId);
  tbody.replaceChildren();
  for (const row of rows) {
    const tr = document.createElement("tr");
    tr.innerHTML = columns.map((c) => `<td>${row[c] ?? ""}</td>`).join("");
    tbody.appendChild(tr);
  }
}

async function loadGrading(page = 1) {
  const from = byId("grading-from").value;
  const to = byId("grading-to").value;
  const params = new URLSearchParams({ page: String(page), pageSize: "15" });
  if (from) params.set("from", from);
  if (to) params.set("to", to);
  const data = await apiFetch(`/api/grading?${params.toString()}`);
  renderRows("grading-tbody", data.items, [
    "test_timestamp", "cell_barcode", "measured_capacity_mah", "measured_energy_mwh", "end_v_mv",
    "end_i_ma", "open_v_mv", "ave_v_mv", "test_duration_min", "capacity_loss_mah",
    "discharge_eff_pct", "loss_rate_pct", "machine", "operator",
  ]);
  updatePager("grading", data.pagination, "rows");
}

async function loadAssembly(page = 1) {
  const from = byId("assembly-from").value;
  const to = byId("assembly-to").value;
  const search = byId("assembly-search").value.trim();
  const params = new URLSearchParams({ page: String(page), pageSize: "15" });
  if (from) params.set("from", from);
  if (to) params.set("to", to);
  if (search) params.set("search", search);
  const data = await apiFetch(`/api/assembly?${params.toString()}`);
  renderRows("assembly-tbody", data.items, [
    "sr_no", "created_at", "company", "battery_barcode", "battery_spec", "bms_sno",
    "cells_spec", "cells", "gear_no", "machine", "operator",
  ]);
  updatePager("assembly", data.pagination, "packs");
}

async function loadPackTesting(page = 1) {
  const from = byId("packtest-from").value;
  const to = byId("packtest-to").value;
  const serial = byId("packtest-serial").value.trim();
  const params = new URLSearchParams({ page: String(page), pageSize: "15" });
  if (from) params.set("from", from);
  if (to) params.set("to", to);
  if (serial) params.set("serial", serial);
  const data = await apiFetch(`/api/pack-testing?${params.toString()}`);
  renderRows("packtest-tbody", data.items, [
    "battery_serial", "step_type", "step_time", "start_date", "end_date", "capacity_ah",
    "energy_wh", "start_v", "end_v", "uploaded_at",
  ]);
  updatePager("packtest", data.pagination, "records");
}

function bindPager(prefix, loader) {
  byId(`${prefix}-prev`).addEventListener("click", () => {
    const { page } = pageState(prefix);
    if (page > 1) loader(page - 1);
  });
  byId(`${prefix}-next`).addEventListener("click", () => {
    const { page, totalPages } = pageState(prefix);
    if (page < totalPages) loader(page + 1);
  });
}

export function bindOperations() {
  byId("grading-apply").addEventListener("click", () => loadGrading(1));
  byId("assembly-apply").addEventListener("click", () => loadAssembly(1));
  byId("packtest-apply").addEventListener("click", () => loadPackTesting(1));
  bindPager("grading", loadGrading);
  bindPager("assembly", loadAssembly);
  bindPager("packtest", loadPackTesting);
}

export async function loadOperations() {
  await Promise.allSettled([loadGrading(1), loadAssembly(1), loadPackTesting(1)]);
}
