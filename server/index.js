import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import bcrypt from "bcryptjs";
import XLSX from "xlsx";
import { initDb } from "./db.js";
import { issueToken, requireAuth, requireAdmin } from "./auth.js";

const app = express();
const PORT = Number(process.env.API_PORT || 8787);
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || "http://localhost:5173";

app.use(helmet({ crossOriginResourcePolicy: false }));
app.use(
  cors({
    origin: CLIENT_ORIGIN,
    methods: ["GET", "POST", "PATCH"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);
app.use(express.json({ limit: "1mb" }));

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many login attempts. Try again later." },
});

const roleWhitelist = new Set(["admin", "operator", "pack_operator", "cell_operator"]);

function normalizeDateRange(from, to) {
  const fromDate = from ? new Date(from) : null;
  const toDate = to ? new Date(to) : null;
  if (fromDate && Number.isNaN(fromDate.getTime())) throw new Error("Invalid from date");
  if (toDate && Number.isNaN(toDate.getTime())) throw new Error("Invalid to date");
  return {
    fromIso: fromDate ? fromDate.toISOString() : null,
    toIso: toDate ? toDate.toISOString() : null,
  };
}

function minutesToHuman(totalMinutes) {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${h}h ${m}m`;
}

const db = await initDb();

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

app.post("/api/auth/login", loginLimiter, async (req, res) => {
  const username = String(req.body?.username || "").trim();
  const password = String(req.body?.password || "");
  if (!username || !password) {
    return res.status(400).json({ message: "Username and password are required." });
  }

  const user = await db.get(
    "SELECT id, username, password_hash, role, active FROM users WHERE username = ?",
    username
  );
  if (!user || !user.active) {
    return res.status(401).json({ message: "Invalid credentials." });
  }

  const ok = await bcrypt.compare(password, user.password_hash);
  if (!ok) return res.status(401).json({ message: "Invalid credentials." });

  const token = issueToken({ sub: user.id, username: user.username, role: user.role });
  return res.json({
    token,
    user: { id: user.id, username: user.username, role: user.role },
  });
});

app.get("/api/auth/me", requireAuth, async (req, res) => {
  const user = await db.get(
    "SELECT id, username, role, active FROM users WHERE id = ?",
    req.user.sub
  );
  if (!user || !user.active) return res.status(401).json({ message: "Session expired." });
  return res.json({ user });
});

app.get("/api/users", requireAuth, requireAdmin, async (_req, res) => {
  const users = await db.all(
    "SELECT id, username, role, active, created_at FROM users ORDER BY created_at DESC"
  );
  return res.json({ users: users.map((u) => ({ ...u, active: !!u.active })) });
});

app.post("/api/users", requireAuth, requireAdmin, async (req, res) => {
  const username = String(req.body?.username || "").trim();
  const password = String(req.body?.password || "");
  const role = String(req.body?.role || "");
  if (!username || !password || !roleWhitelist.has(role)) {
    return res.status(400).json({ message: "Invalid username/password/role." });
  }
  if (password.length < 8) {
    return res.status(400).json({ message: "Password must be at least 8 characters." });
  }

  const exists = await db.get("SELECT id FROM users WHERE username = ?", username);
  if (exists) return res.status(409).json({ message: "Username already exists." });

  const passwordHash = await bcrypt.hash(password, 12);
  const result = await db.run(
    "INSERT INTO users (username, password_hash, role, active) VALUES (?, ?, ?, 1)",
    username,
    passwordHash,
    role
  );
  const created = await db.get(
    "SELECT id, username, role, active, created_at FROM users WHERE id = ?",
    result.lastID
  );
  return res.status(201).json({ user: { ...created, active: !!created.active } });
});

app.patch("/api/users/:id", requireAuth, requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  if (!id) return res.status(400).json({ message: "Invalid user id." });
  const role = req.body?.role ? String(req.body.role) : null;
  const active = typeof req.body?.active === "boolean" ? (req.body.active ? 1 : 0) : null;
  if (!role && active === null) return res.status(400).json({ message: "No update fields." });
  if (role && !roleWhitelist.has(role)) return res.status(400).json({ message: "Invalid role." });

  const target = await db.get("SELECT id FROM users WHERE id = ?", id);
  if (!target) return res.status(404).json({ message: "User not found." });

  await db.run(
    "UPDATE users SET role = COALESCE(?, role), active = COALESCE(?, active) WHERE id = ?",
    role,
    active,
    id
  );
  const updated = await db.get("SELECT id, username, role, active, created_at FROM users WHERE id = ?", id);
  return res.json({ user: { ...updated, active: !!updated.active } });
});

app.post("/api/users/:id/password", requireAuth, requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  const password = String(req.body?.password || "");
  if (!id || password.length < 8) {
    return res.status(400).json({ message: "Password must be at least 8 characters." });
  }
  const target = await db.get("SELECT id FROM users WHERE id = ?", id);
  if (!target) return res.status(404).json({ message: "User not found." });
  const passwordHash = await bcrypt.hash(password, 12);
  await db.run("UPDATE users SET password_hash = ? WHERE id = ?", passwordHash, id);
  return res.json({ ok: true });
});

app.get("/api/reports", requireAuth, async (req, res) => {
  const company = String(req.query.company || "").trim();
  const from = String(req.query.from || "").trim();
  const to = String(req.query.to || "").trim();
  const packIdFrom = String(req.query.packIdFrom || "").trim();
  const packIdTo = String(req.query.packIdTo || "").trim();
  const page = Math.max(1, Number(req.query.page || 1));
  const pageSize = Math.min(100, Math.max(1, Number(req.query.pageSize || 15)));
  const { fromIso, toIso } = normalizeDateRange(from, to);
  const where = [];
  const params = [];
  if (company) {
    where.push("company LIKE ?");
    params.push(`%${company}%`);
  }
  if (fromIso) {
    where.push("tested_at >= ?");
    params.push(fromIso);
  }
  if (toIso) {
    where.push("tested_at <= ?");
    params.push(toIso);
  }
  if (packIdFrom) {
    where.push("CAST(battery_serial AS INTEGER) >= CAST(? AS INTEGER)");
    params.push(packIdFrom);
  }
  if (packIdTo) {
    where.push("CAST(battery_serial AS INTEGER) <= CAST(? AS INTEGER)");
    params.push(packIdTo);
  }
  const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";
  const countRow = await db.get(`SELECT COUNT(*) AS total FROM battery_reports ${whereSql}`, ...params);
  const offset = (page - 1) * pageSize;
  const rows = await db.all(
    `SELECT * FROM battery_reports ${whereSql} ORDER BY tested_at DESC LIMIT ? OFFSET ?`,
    ...params,
    pageSize,
    offset
  );
  const reports = rows.map((r) => ({
    ...r,
    assembled_at: new Date(r.assembled_at).toLocaleString(),
    tested_at: new Date(r.tested_at).toLocaleString(),
    time_taken: minutesToHuman(r.time_taken_minutes),
  }));

  return res.json({
    reports,
    pagination: { page, pageSize, total: countRow.total, totalPages: Math.max(1, Math.ceil(countRow.total / pageSize)) },
  });
});

app.get("/api/reports/export", requireAuth, async (req, res) => {
  const company = String(req.query.company || "").trim();
  const from = String(req.query.from || "").trim();
  const to = String(req.query.to || "").trim();
  const packIdFrom = String(req.query.packIdFrom || "").trim();
  const packIdTo = String(req.query.packIdTo || "").trim();
  const { fromIso, toIso } = normalizeDateRange(from, to);
  const where = [];
  const params = [];
  if (company) {
    where.push("company LIKE ?");
    params.push(`%${company}%`);
  }
  if (fromIso) {
    where.push("tested_at >= ?");
    params.push(fromIso);
  }
  if (toIso) {
    where.push("tested_at <= ?");
    params.push(toIso);
  }
  if (packIdFrom) {
    where.push("CAST(battery_serial AS INTEGER) >= CAST(? AS INTEGER)");
    params.push(packIdFrom);
  }
  if (packIdTo) {
    where.push("CAST(battery_serial AS INTEGER) <= CAST(? AS INTEGER)");
    params.push(packIdTo);
  }
  const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";
  const rows = await db.all(`SELECT * FROM battery_reports ${whereSql} ORDER BY tested_at DESC`, ...params);

  const workbook = XLSX.utils.book_new();
  const exportRows = rows.map((r) => ({
    "Battery Serial": r.battery_serial,
    "BMS S.No.": r.bms_sno,
    "Battery Spec": r.battery_spec,
    "Cell Spec": r.cell_spec,
    Company: r.company,
    Cells: r.cells,
    "Pack Test Capacity (Ah)": r.pack_test_capacity_ah,
    "Diff. mAh": r.diff_mah,
    "Gear No.": r.gear_no,
    Assembled: new Date(r.assembled_at).toLocaleString(),
    Tested: new Date(r.tested_at).toLocaleString(),
    "Time Taken": minutesToHuman(r.time_taken_minutes),
  }));
  const sheet = XLSX.utils.json_to_sheet(exportRows);
  XLSX.utils.book_append_sheet(workbook, sheet, "Reports");
  const fileBuffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" });

  res.setHeader(
    "Content-Disposition",
    `attachment; filename="battery-reports-${Date.now()}.xlsx"`
  );
  res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  return res.send(fileBuffer);
});

app.get("/api/dashboard", requireAuth, async (_req, res) => {
  const [reportsRow, gradingRow, assemblyRow, packTestRow, usersRow] = await Promise.all([
    db.get("SELECT COUNT(*) AS total, MAX(tested_at) AS latest FROM battery_reports"),
    db.get("SELECT COUNT(*) AS total FROM grading_records"),
    db.get("SELECT COUNT(*) AS total FROM assembly_records"),
    db.get("SELECT COUNT(*) AS total FROM pack_test_records"),
    db.get("SELECT COUNT(*) AS total FROM users WHERE active = 1"),
  ]);

  const recentReports = await db.all(
    `SELECT battery_serial, company, battery_spec, pack_test_capacity_ah, tested_at
      FROM battery_reports
      ORDER BY tested_at DESC
      LIMIT 5`
  );

  return res.json({
    reportsTotal: reportsRow.total,
    gradingTotal: gradingRow.total,
    assemblyTotal: assemblyRow.total,
    packTestingTotal: packTestRow.total,
    activeUsers: usersRow.total,
    latestUpdatedAt: reportsRow.latest ? new Date(reportsRow.latest).toLocaleString() : null,
    recentReports: recentReports.map((r) => ({
      ...r,
      tested_at: new Date(r.tested_at).toLocaleString(),
    })),
  });
});

app.get("/api/grading", requireAuth, async (req, res) => {
  const from = String(req.query.from || "").trim();
  const to = String(req.query.to || "").trim();
  const page = Math.max(1, Number(req.query.page || 1));
  const pageSize = Math.min(100, Math.max(1, Number(req.query.pageSize || 15)));
  const { fromIso, toIso } = normalizeDateRange(from, to);
  const where = [];
  const params = [];
  if (fromIso) {
    where.push("test_timestamp >= ?");
    params.push(fromIso);
  }
  if (toIso) {
    where.push("test_timestamp <= ?");
    params.push(toIso);
  }
  const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";
  const countRow = await db.get(`SELECT COUNT(*) AS total FROM grading_records ${whereSql}`, ...params);
  const offset = (page - 1) * pageSize;
  const rows = await db.all(
    `SELECT * FROM grading_records ${whereSql} ORDER BY test_timestamp DESC LIMIT ? OFFSET ?`,
    ...params,
    pageSize,
    offset
  );
  const items = rows.map((r) => ({ ...r, test_timestamp: new Date(r.test_timestamp).toLocaleString() }));
  return res.json({
    items,
    pagination: { page, pageSize, total: countRow.total, totalPages: Math.max(1, Math.ceil(countRow.total / pageSize)) },
  });
});

app.get("/api/assembly", requireAuth, async (req, res) => {
  const from = String(req.query.from || "").trim();
  const to = String(req.query.to || "").trim();
  const search = String(req.query.search || "").trim();
  const page = Math.max(1, Number(req.query.page || 1));
  const pageSize = Math.min(100, Math.max(1, Number(req.query.pageSize || 15)));
  const { fromIso, toIso } = normalizeDateRange(from, to);
  const where = [];
  const params = [];
  if (fromIso) {
    where.push("created_at >= ?");
    params.push(fromIso);
  }
  if (toIso) {
    where.push("created_at <= ?");
    params.push(toIso);
  }
  if (search) {
    where.push("(battery_barcode LIKE ? OR company LIKE ? OR battery_spec LIKE ?)");
    params.push(`%${search}%`, `%${search}%`, `%${search}%`);
  }
  const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";
  const countRow = await db.get(`SELECT COUNT(*) AS total FROM assembly_records ${whereSql}`, ...params);
  const offset = (page - 1) * pageSize;
  const rows = await db.all(
    `SELECT * FROM assembly_records ${whereSql} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
    ...params,
    pageSize,
    offset
  );
  const items = rows.map((r) => ({ ...r, created_at: new Date(r.created_at).toLocaleString() }));
  return res.json({
    items,
    pagination: { page, pageSize, total: countRow.total, totalPages: Math.max(1, Math.ceil(countRow.total / pageSize)) },
  });
});

app.get("/api/pack-testing", requireAuth, async (req, res) => {
  const from = String(req.query.from || "").trim();
  const to = String(req.query.to || "").trim();
  const serial = String(req.query.serial || "").trim();
  const page = Math.max(1, Number(req.query.page || 1));
  const pageSize = Math.min(100, Math.max(1, Number(req.query.pageSize || 15)));
  const { fromIso, toIso } = normalizeDateRange(from, to);
  const where = [];
  const params = [];
  if (fromIso) {
    where.push("start_date >= ?");
    params.push(fromIso);
  }
  if (toIso) {
    where.push("end_date <= ?");
    params.push(toIso);
  }
  if (serial) {
    where.push("battery_serial LIKE ?");
    params.push(`%${serial}%`);
  }
  const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";
  const countRow = await db.get(`SELECT COUNT(*) AS total FROM pack_test_records ${whereSql}`, ...params);
  const offset = (page - 1) * pageSize;
  const rows = await db.all(
    `SELECT * FROM pack_test_records ${whereSql} ORDER BY uploaded_at DESC LIMIT ? OFFSET ?`,
    ...params,
    pageSize,
    offset
  );
  const items = rows.map((r) => ({
    ...r,
    start_date: new Date(r.start_date).toLocaleString(),
    end_date: new Date(r.end_date).toLocaleString(),
    uploaded_at: new Date(r.uploaded_at).toLocaleString(),
  }));
  return res.json({
    items,
    pagination: { page, pageSize, total: countRow.total, totalPages: Math.max(1, Math.ceil(countRow.total / pageSize)) },
  });
});

app.use((err, _req, res, _next) => {
  console.error(err);
  return res.status(500).json({ message: "Internal server error." });
});

app.listen(PORT, () => {
  console.log(`API listening on http://localhost:${PORT}`);
});
