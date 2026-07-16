import { ROLE_OPTIONS } from "./constants.js";
import { apiFetch } from "./api.js";

/** @type {Array<{id:number,username:string,role:string,active:boolean}>} */
let users = [];

const $ = (id) => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing #${id}`);
  return el;
};

export function renderUsers() {
  const tbody = $("users-tbody");
  tbody.replaceChildren();

  users.forEach((row, index) => {
    const tr = document.createElement("tr");

    const tdUser = document.createElement("td");
    tdUser.textContent = row.username;

    const tdRole = document.createElement("td");
    const sel = document.createElement("select");
    ROLE_OPTIONS.forEach((r) => {
      const o = document.createElement("option");
      o.value = r;
      o.textContent = r;
      if (r === row.role) o.selected = true;
      sel.appendChild(o);
    });
    sel.addEventListener("change", async () => {
      try {
        const data = await apiFetch(`/api/users/${row.id}`, {
          method: "PATCH",
          body: JSON.stringify({ role: sel.value }),
        });
        users[index] = data.user;
      } catch (error) {
        window.alert(error.message);
        sel.value = row.role;
      }
    });
    tdRole.appendChild(sel);

    const tdActive = document.createElement("td");
    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.checked = row.active;
    cb.addEventListener("change", async () => {
      try {
        const data = await apiFetch(`/api/users/${row.id}`, {
          method: "PATCH",
          body: JSON.stringify({ active: cb.checked }),
        });
        users[index] = data.user;
      } catch (error) {
        window.alert(error.message);
        cb.checked = row.active;
      }
    });
    tdActive.appendChild(cb);

    const tdAct = document.createElement("td");
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "link-action";
    btn.textContent = "Set Password";
    btn.addEventListener("click", async () => {
      const np = window.prompt(`New password for ${row.username}: (min 8 chars)`, "");
      if (np === null) return;
      if (!np || np.length < 8) {
        window.alert("Password must be at least 8 characters.");
        return;
      }
      try {
        await apiFetch(`/api/users/${row.id}/password`, {
          method: "POST",
          body: JSON.stringify({ password: np }),
        });
        window.alert(`Password updated for "${row.username}".`);
      } catch (error) {
        window.alert(error.message);
      }
    });
    tdAct.appendChild(btn);

    tr.append(tdUser, tdRole, tdActive, tdAct);
    tbody.appendChild(tr);
  });
}

export function bindUserForms() {
  $("create-user-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const nu = $("new-username").value.trim();
    const np = $("new-password").value;
    const nr = $("new-role").value;
    if (!nu || !np) {
      window.alert("Enter username and password.");
      return;
    }
    if (np.length < 8) {
      window.alert("Password must be at least 8 characters.");
      return;
    }
    try {
      const payload = await apiFetch("/api/users", {
        method: "POST",
        body: JSON.stringify({ username: nu, password: np, role: nr }),
      });
      users.unshift(payload.user);
      $("new-username").value = "";
      $("new-password").value = "";
      renderUsers();
    } catch (error) {
      window.alert(error.message);
    }
  });

  $("save-users").addEventListener("click", () => window.alert("Changes are saved immediately."));
}

export async function loadUsers() {
  const payload = await apiFetch("/api/users");
  users = payload.users;
  renderUsers();
}
