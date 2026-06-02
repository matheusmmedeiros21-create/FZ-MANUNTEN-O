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

let _cache: MaintenanceRecord[] | null = null;
let _cacheTime = 0;
const CACHE_TTL = 30_000; // 30 seconds

export function clearCache(): void {
  _cache = null;
  _cacheTime = 0;
}

export function loadMaintenanceRecords(): MaintenanceRecord[] {
  const now = Date.now();
  if (_cache && now - _cacheTime < CACHE_TTL) return _cache;

  const filePath = findExcelFile();
  const wb = XLSX.readFile(filePath, { cellDates: false });
  const sheetName = wb.SheetNames[0];
  const ws = wb.Sheets[sheetName];
  const range = XLSX.utils.decode_range(ws["!ref"] ?? "A1:A1");

  // Row 5 (index) = headers, data starts at row 6
  const HEADER_ROW = 5;
  const DATA_START = 6;

  const records: MaintenanceRecord[] = [];

  for (let r = DATA_START; r <= range.e.r; r++) {
    const get = (c: number): unknown => {
      const cell = ws[XLSX.utils.encode_cell({ r, c })];
      return cell ? cell.v : undefined;
    };

    const taskId = String(get(0) ?? "");
    if (!taskId || taskId === "undefined") continue;

    const rawDate = get(3);
    const date = parseExcelDate(rawDate);

    const technicianRaw = String(get(7) ?? "");
    const isRemoved = technicianRaw.includes("- Removido") || technicianRaw.includes("Removido");
    const technicianName = technicianRaw.replace(/\s*-\s*Removido/i, "").trim();

    const finalizadaRaw = String(get(19) ?? "").toLowerCase().trim();
    const finalizada: "Concluída" | "Não Finalizada" =
      finalizadaRaw === "sim" ? "Concluída" : "Não Finalizada";

    records.push({
      taskId,
      date,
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

  _cache = records;
  _cacheTime = now;
  return records;
}
