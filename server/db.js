import fs from "node:fs/promises";
import path from "node:path";
import bcrypt from "bcryptjs";
import { open } from "sqlite";
import sqlite3 from "sqlite3";

const DATA_DIR = path.resolve("server", "data");
const DB_PATH = path.join(DATA_DIR, "app.db");

const seedReports = [
  ["120274", "N120274", "36V 10.4AH", "BAK 2.9", "NAVYUG NAMDHARI", 40, 11.488, 19, "5(3.5800-3.5850V) IR (19-20)", "2026-05-08T12:03:27.000Z", "2026-05-09T02:56:29.000Z"],
  ["120273", "N120273", "36V 10.4AH", "BAK 2.9", "NAVYUG NAMDHARI", 40, 11.4528, 19, "5(3.5800-3.5850V) IR (19-20)", "2026-05-08T13:22:15.000Z", "2026-05-09T01:48:10.000Z"],
  ["120272", "N120272", "36V 10.4AH", "BAK 2.9", "NAVYUG NAMDHARI", 40, 11.4256, 18, "5(3.5800-3.5850V) IR (18-20)", "2026-05-08T15:05:10.000Z", "2026-05-09T03:31:02.000Z"],
  ["120270", "N120270", "36V10.4AH", "BAK 2.9", "NAVYUG NAMDHARI", 40, 11.4212, 18, "5(3.5800-3.5850V)", "2026-05-08T11:17:00.000Z", "2026-05-09T00:31:20.000Z"],
  ["120268", "N120268", "36V10.4AH", "BAK 2.9", "NAVYUG NAMDHARI", 40, 11.4488, 19, "3(3.5700-3.5750V)", "2026-05-08T10:20:00.000Z", "2026-05-08T21:38:40.000Z"],
  ["120265", "N120265", "36V10.4AH", "BAK 2.9", "NAVYUG NAMDHARI", 40, 11.4585, 60, "3(3.5700-3.5750V)", "2026-05-08T09:05:00.000Z", "2026-05-08T20:08:00.000Z"],
];

const seedGrading = [
  ["2026-05-12T12:00:37.000Z", "E21434163", 15127, 48836, 2450, 4504, 3441, 3230, 201.5, -3752, 132.98, -32.98, "18b1bb80b21111e9a9b2e49ea9c42400", "celltesting2"],
  ["2026-05-12T12:00:37.000Z", "E21434190", 15135, 48862, 2420, 2994, 3434, 3230, 203.4, -3788, 133.38, -33.38, "18b1bb80b21111e9a9b2e49ea9c42400", "celltesting2"],
  ["2026-05-12T12:00:37.000Z", "E21434159", 15124, 48791, 2475, 4503, 3433, 3227, 201.5, -3734, 132.78, -32.78, "18b1bb80b21111e9a9b2e49ea9c42400", "celltesting2"],
];

const seedAssembly = [
  [1, "2026-05-12T13:15:47.000Z", "HERO METRO", "141674", "36V10.4AH", "N141674", "DMEGC 2.6", 40, "5(3.5750-3.5800V) IR(14.5-15.5)", "d4bfb600b21211e9967594a430f92400", "packassembly3"],
  [2, "2026-05-12T13:14:37.000Z", "HERO METRO", "141673", "36V10.4AH", "N141673", "DMEGC 2.6", 40, "5(3.5750-3.5800V) IR(14.5-15.5)", "d4bfb600b21211e9967594a430f92400", "packassembly3"],
  [3, "2026-05-12T11:20:34.000Z", "NAVYUG NAMDHARI", "120362", "36V10.4AH", "N120362", "BAK 2.9", 40, "5(3.5800-3.5850V) IR(19-20)", "d4bfb600b21211e9967594a430f92400", "packassembly3"],
];

const seedPackTesting = [
  ["120437", "CC DChg", "01:08:54", "2026-05-09T19:52:53.000Z", "2026-05-09T21:01:47.000Z", 11.4748, 407.8178, 40.647, 23.973, "2026-05-10T11:30:52.000Z"],
  ["120436", "CC DChg", "01:08:18", "2026-05-09T19:50:56.000Z", "2026-05-09T20:59:15.000Z", 11.3722, 403.9545, 40.93, 23.995, "2026-05-10T11:30:46.000Z"],
  ["120435", "CC DChg", "01:08:39", "2026-05-09T23:53:51.000Z", "2026-05-10T01:02:30.000Z", 11.4354, 405.644, 40.498, 23.988, "2026-05-10T11:30:38.000Z"],
];

function minutesBetween(startIso, endIso) {
  const ms = new Date(endIso).getTime() - new Date(startIso).getTime();
  return Math.max(1, Math.round(ms / 60000));
}

export async function initDb() {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const db = await open({ filename: DB_PATH, driver: sqlite3.Database });
  await db.exec("PRAGMA foreign_keys = ON;");

  await db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('admin', 'operator', 'pack_operator', 'cell_operator')),
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS battery_reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      battery_serial TEXT NOT NULL,
      bms_sno TEXT NOT NULL,
      battery_spec TEXT NOT NULL,
      cell_spec TEXT NOT NULL,
      company TEXT NOT NULL,
      cells INTEGER NOT NULL,
      pack_test_capacity_ah REAL NOT NULL,
      diff_mah INTEGER NOT NULL,
      gear_no TEXT NOT NULL,
      assembled_at TEXT NOT NULL,
      tested_at TEXT NOT NULL,
      time_taken_minutes INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS grading_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      test_timestamp TEXT NOT NULL,
      cell_barcode TEXT NOT NULL,
      measured_capacity_mah INTEGER NOT NULL,
      measured_energy_mwh INTEGER NOT NULL,
      end_v_mv INTEGER NOT NULL,
      end_i_ma INTEGER NOT NULL,
      open_v_mv INTEGER NOT NULL,
      ave_v_mv INTEGER NOT NULL,
      test_duration_min REAL NOT NULL,
      capacity_loss_mah INTEGER NOT NULL,
      discharge_eff_pct REAL NOT NULL,
      loss_rate_pct REAL NOT NULL,
      machine TEXT NOT NULL,
      operator TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS assembly_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sr_no INTEGER NOT NULL,
      created_at TEXT NOT NULL,
      company TEXT NOT NULL,
      battery_barcode TEXT NOT NULL,
      battery_spec TEXT NOT NULL,
      bms_sno TEXT NOT NULL,
      cells_spec TEXT NOT NULL,
      cells INTEGER NOT NULL,
      gear_no TEXT NOT NULL,
      machine TEXT NOT NULL,
      operator TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS pack_test_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      battery_serial TEXT NOT NULL,
      step_type TEXT NOT NULL,
      step_time TEXT NOT NULL,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      capacity_ah REAL NOT NULL,
      energy_wh REAL NOT NULL,
      start_v REAL NOT NULL,
      end_v REAL NOT NULL,
      uploaded_at TEXT NOT NULL
    );
  `);

  const usersCount = await db.get("SELECT COUNT(*) AS count FROM users");
  if (!usersCount || usersCount.count === 0) {
    const adminHash = await bcrypt.hash(process.env.SEED_ADMIN_PASSWORD || "stefen@123", 12);
    await db.run(
      "INSERT INTO users (username, password_hash, role, active) VALUES (?, ?, 'admin', 1)",
      process.env.SEED_ADMIN_USERNAME || "vinit",
      adminHash
    );
  }

  const reportsCount = await db.get("SELECT COUNT(*) AS count FROM battery_reports");
  if (!reportsCount || reportsCount.count === 0) {
    const stmt = await db.prepare(`
      INSERT INTO battery_reports (
        battery_serial, bms_sno, battery_spec, cell_spec, company, cells,
        pack_test_capacity_ah, diff_mah, gear_no, assembled_at, tested_at, time_taken_minutes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const r of seedReports) {
      const mins = minutesBetween(r[9], r[10]);
      await stmt.run(...r, mins);
    }
    await stmt.finalize();
  }

  const gradingCount = await db.get("SELECT COUNT(*) AS count FROM grading_records");
  if (!gradingCount || gradingCount.count === 0) {
    const stmt = await db.prepare(`
      INSERT INTO grading_records (
        test_timestamp, cell_barcode, measured_capacity_mah, measured_energy_mwh, end_v_mv,
        end_i_ma, open_v_mv, ave_v_mv, test_duration_min, capacity_loss_mah, discharge_eff_pct,
        loss_rate_pct, machine, operator
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const r of seedGrading) await stmt.run(...r);
    await stmt.finalize();
  }

  const assemblyCount = await db.get("SELECT COUNT(*) AS count FROM assembly_records");
  if (!assemblyCount || assemblyCount.count === 0) {
    const stmt = await db.prepare(`
      INSERT INTO assembly_records (
        sr_no, created_at, company, battery_barcode, battery_spec, bms_sno,
        cells_spec, cells, gear_no, machine, operator
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const r of seedAssembly) await stmt.run(...r);
    await stmt.finalize();
  }

  const packTestCount = await db.get("SELECT COUNT(*) AS count FROM pack_test_records");
  if (!packTestCount || packTestCount.count === 0) {
    const stmt = await db.prepare(`
      INSERT INTO pack_test_records (
        battery_serial, step_type, step_time, start_date, end_date,
        capacity_ah, energy_wh, start_v, end_v, uploaded_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const r of seedPackTesting) await stmt.run(...r);
    await stmt.finalize();
  }

  return db;
}
