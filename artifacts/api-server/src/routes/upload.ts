import { Router, type IRouter } from "express";
import multer from "multer";
import { join, resolve } from "path";
import { renameSync } from "fs";
import { clearCache } from "../lib/excel-parser.js";
import { loadMaintenanceRecords } from "../lib/excel-parser.js";

const WORKSPACE_ROOT = resolve("/home/runner/workspace");
const ASSETS_DIR = join(WORKSPACE_ROOT, "attached_assets");
const UPLOADED_PATH = join(ASSETS_DIR, "current_data.xls");

const upload = multer({
  dest: ASSETS_DIR,
  limits: { fileSize: 50 * 1024 * 1024 }, // 50MB
  fileFilter: (req, file, cb) => {
    const ok = file.originalname.match(/\.(xls|xlsx)$/i);
    cb(null, !!ok);
  },
});

const router: IRouter = Router();

router.post("/upload/excel", upload.single("file"), async (req, res): Promise<void> => {
  if (!req.file) {
    res.status(400).json({ error: "Nenhum arquivo enviado ou formato inválido. Use .xls ou .xlsx" });
    return;
  }

  try {
    // Move temp file to known path
    renameSync(req.file.path, UPLOADED_PATH);

    // Clear cache so next request reloads from new file
    clearCache();

    // Load records to count
    const records = loadMaintenanceRecords();

    res.json({
      success: true,
      recordsImported: records.length,
      fileName: req.file.originalname,
      message: `${records.length} registros importados com sucesso`,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to process uploaded file");
    res.status(500).json({ error: "Falha ao processar o arquivo" });
  }
});

router.post("/upload/refresh", async (req, res): Promise<void> => {
  try {
    clearCache();
    const records = loadMaintenanceRecords();
    res.json({ success: true, records: records.length, message: `${records.length} registros carregados` });
  } catch (err) {
    req.log.error({ err }, "Failed to refresh data");
    res.status(500).json({ error: "Falha ao atualizar dados" });
  }
});

export default router;
