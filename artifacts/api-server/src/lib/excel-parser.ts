import * as XLSX from "xlsx";
import { existsSync, readdirSync, statSync } from "fs";
import { join, resolve } from "path";

export interface MaintenanceRecord {
  taskId: string;
  date: Date | null;
  hour: string;
  technicianRaw: string; // full name, may include " - Removido"
  technicianName: string; // cleaned name
  isRemoved: boolean;
  clientName: string;
  clientId: string;
  address: string;
  priority: string;
  finalizada: "Concluída" | "Não Finalizada";
  checkInDate: Date | null;
  checkOutDate: Date | null;
  duration: string;
  pendencias: string;
  orientacao: string;
}

const WORKSPACE_ROOT = resolve("/home/runner/workspace");
const ASSETS_DIR = join(WORKSPACE_ROOT, "attached_assets");
const UPLOADED_PATH = join(ASSETS_DIR, "current_data.xls");

function findExcelFile(): string {
  if (existsSync(UPLOADED_PATH)) return UPLOADED_PATH;

  const files = readdirSync(ASSETS_DIR)
    .filter((f) => f.endsWith(".xls") || f.endsWith(".xlsx"))
    .map((f) => ({ name: f, mtime: statSync(join(ASSETS_DIR, f)).mtime }))
    .sort((a, b) => b.mtime.getTime() - a.mtime.getTime());

  if (!files.length) throw new Error("No Excel file found in attached_assets");
  return join(ASSETS_DIR, files[0].name);
}

function parseExcelDate(raw: unknown): Date | null {
  if (!raw) return null;
  if (raw instanceof Date) return raw;
  if (typeof raw === "number") {
    // Excel serial date
    const d = XLSX.SSF.parse_date_code(raw);
    if (d) return new Date(d.y, d.m - 1, d.d);
    return null;
  }
  if (typeof raw === "string") {
    const str = raw.trim();
    // DD/MM/YYYY or DD/MM/YYYY HH:mm:ss
    const match = str.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
    if (match) {
      const [, day, month, year] = match;
      return new Date(Number(year), Number(month) - 1, Number(day));
    }
  }
  return null;
}

function slugify(str: string): string {
  return str
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
}

let _cache: MaintenanceRecord[] | null = null;
let _cacheTime = 0;
const CACHE_TTL = 30_000; // 30 seconds

export function clearCache(): void {
  _cache = null;
  _cacheTime = 0;
}

// ─── New format: read removed technicians from the "Técnicos" sheet ──────────
// Row 6: headers (POS., TÉCNICO, TOTAL, CONCLUÍDAS, PENDENTES, ATRASOS, TEMPO MÉD., EFICIÊNCIA, STATUS)
// Rows 7+: data — STATUS column (col 8) is "❌ Removido" for removed technicians
function getRemovedTechnicians(wb: XLSX.WorkBook): Set<string> {
  const removed = new Set<string>();
  const ws = wb.Sheets["Técnicos"];
  if (!ws) return removed;
  const range = XLSX.utils.decode_range(ws["!ref"] ?? "A1:A1");
  for (let r = 7; r <= range.e.r; r++) {
    const nameCell = ws[XLSX.utils.encode_cell({ r, c: 1 })];
    const statusCell = ws[XLSX.utils.encode_cell({ r, c: 8 })];
    if (!nameCell || !statusCell) continue;
    const status = String(statusCell.v).toLowerCase();
    if (status.includes("removido")) {
      removed.add(String(nameCell.v).trim());
    }
  }
  return removed;
}

// ─── New format: workbook contains a "BASE_DADOS" sheet ──────────────────────
// Headers at row 6 (0-indexed), data starts at row 7
// Col 0: CÓDIGO, 1: DATA, 2: TÉCNICO, 3: CLIENTE, 4: STATUS TAREFA,
// Col 5: FIN., 6: PRIORIDADE, 7: DURAÇÃO, 8: BAIRRO, 9: PENDÊNCIAS, 10: ENDEREÇO
function loadFromNewFormat(ws: XLSX.WorkSheet, removedTechnicians: Set<string>): MaintenanceRecord[] {
  const range = XLSX.utils.decode_range(ws["!ref"] ?? "A1:A1");
  const DATA_START = 7; // row index after header at row 6

  const records: MaintenanceRecord[] = [];

  for (let r = DATA_START; r <= range.e.r; r++) {
    const get = (c: number): unknown => {
      const cell = ws[XLSX.utils.encode_cell({ r, c })];
      return cell ? cell.v : undefined;
    };

    const taskId = String(get(0) ?? "").trim();
    if (!taskId || taskId === "undefined") continue;

    const clientName = String(get(3) ?? "").trim();
    if (!clientName) continue;

    const technicianRaw = String(get(2) ?? "").trim();
    const cleanedName = technicianRaw.replace(/\s*-\s*Removido/i, "").trim();
    const isRemoved = technicianRaw.toLowerCase().includes("removido") || removedTechnicians.has(cleanedName);
    const technicianName = cleanedName;

    const statusRaw = String(get(4) ?? "").trim();
    const finalizada: "Concluída" | "Não Finalizada" =
      statusRaw === "Concluída" ? "Concluída" : "Não Finalizada";

    const durationRaw = String(get(7) ?? "").trim();
    // Convert HH:MM:SS duration string to minutes label, keep raw if not parsable
    const duration = durationRaw === "—" ? "" : durationRaw;

    const pendenciasRaw = String(get(9) ?? "").trim();
    const pendencias = pendenciasRaw === "—" ? "" : pendenciasRaw;

    records.push({
      taskId,
      date: parseExcelDate(get(1)),
      hour: "",
      technicianRaw,
      technicianName,
      isRemoved,
      clientName,
      clientId: slugify(clientName) || taskId,
      address: String(get(10) ?? "").trim(),
      priority: String(get(6) ?? "").trim(),
      finalizada,
      checkInDate: null,
      checkOutDate: null,
      duration,
      pendencias,
      orientacao: "",
    });
  }

  return records;
}

// ─── Old format: single sheet, header at row 5, data at row 6 ────────────────
function loadFromOldFormat(ws: XLSX.WorkSheet): MaintenanceRecord[] {
  const range = XLSX.utils.decode_range(ws["!ref"] ?? "A1:A1");
  const DATA_START = 6;

  const records: MaintenanceRecord[] = [];

  for (let r = DATA_START; r <= range.e.r; r++) {
    const get = (c: number): unknown => {
      const cell = ws[XLSX.utils.encode_cell({ r, c })];
      return cell ? cell.v : undefined;
    };

    const taskId = String(get(0) ?? "");
    if (!taskId || taskId === "undefined") continue;

    const technicianRaw = String(get(7) ?? "");
    const isRemoved = technicianRaw.includes("- Removido") || technicianRaw.includes("Removido");
    const technicianName = technicianRaw.replace(/\s*-\s*Removido/i, "").trim();

    const finalizadaRaw = String(get(19) ?? "").toLowerCase().trim();
    const finalizada: "Concluída" | "Não Finalizada" =
      finalizadaRaw === "sim" ? "Concluída" : "Não Finalizada";

    records.push({
      taskId,
      date: parseExcelDate(get(3)),
      hour: String(get(4) ?? ""),
      technicianRaw,
      technicianName,
      isRemoved,
      clientName: String(get(10) ?? ""),
      clientId: String(get(11) ?? ""),
      address: String(get(16) ?? ""),
      priority: String(get(17) ?? ""),
      finalizada,
      checkInDate: parseExcelDate(get(22)),
      checkOutDate: parseExcelDate(get(25)),
      duration: String(get(28) ?? ""),
      pendencias: String(get(39) ?? ""),
      orientacao: String(get(15) ?? ""),
    });
  }

  return records;
}

export function loadMaintenanceRecords(): MaintenanceRecord[] {
  const now = Date.now();
  if (_cache && now - _cacheTime < CACHE_TTL) return _cache;

  const filePath = findExcelFile();
  const wb = XLSX.readFile(filePath, { cellDates: false });

  let records: MaintenanceRecord[];

  if (wb.SheetNames.includes("BASE_DADOS")) {
    // New multi-sheet format (Fuza dashboard workbook)
    const removed = getRemovedTechnicians(wb);
    records = loadFromNewFormat(wb.Sheets["BASE_DADOS"], removed);
  } else {
    // Old single-sheet raw export
    const ws = wb.Sheets[wb.SheetNames[0]];
    records = loadFromOldFormat(ws);
  }

  _cache = records;
  _cacheTime = now;
  return records;
}
