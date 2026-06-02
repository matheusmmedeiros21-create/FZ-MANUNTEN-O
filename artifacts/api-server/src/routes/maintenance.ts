import { Router, type IRouter } from "express";
import {
  GetMaintenanceSummaryQueryParams,
  GetMaintenanceAlertsResponse,
  GetOperationalRouteQueryParams,
  GetTechniciansQueryParams,
  GetClientsQueryParams,
  GetMaintenanceCalendarQueryParams,
  GetMaintenancePlanningResponse,
  GetCriticalClientsResponse,
  GetFilterOptionsResponse,
  GetMaintenanceSummaryResponse,
  GetOperationalRouteResponse,
  GetTechniciansResponse,
  GetClientsResponse,
  GetMaintenanceCalendarResponse,
} from "@workspace/api-zod";
import { loadOverrides, setOverride, deleteOverride } from "../lib/route-overrides.js";
import { getUserById } from "../lib/users.js";
import {
  getMaintenanceSummary,
  getAlerts,
  getOperationalRoute,
  getTechnicians,
  getClients,
  getCalendar,
  getPlanning,
  getCriticalClients,
  getFilterOptions,
} from "../lib/maintenance-logic.js";

const router: IRouter = Router();

router.get("/maintenance/summary", async (req, res): Promise<void> => {
  const params = GetMaintenanceSummaryQueryParams.safeParse(req.query);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  try {
    const data = getMaintenanceSummary(params.data);
    res.json(GetMaintenanceSummaryResponse.parse(data));
  } catch (err) {
    req.log.error({ err }, "Failed to get maintenance summary");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/maintenance/alerts", async (req, res): Promise<void> => {
  try {
    const data = getAlerts();
    res.json(GetMaintenanceAlertsResponse.parse(data));
  } catch (err) {
    req.log.error({ err }, "Failed to get alerts");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/maintenance/operational-route", async (req, res): Promise<void> => {
  const params = GetOperationalRouteQueryParams.safeParse(req.query);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  try {
    const data = getOperationalRoute(params.data);
    res.json(GetOperationalRouteResponse.parse(data));
  } catch (err) {
    req.log.error({ err }, "Failed to get operational route");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/maintenance/technicians", async (req, res): Promise<void> => {
  const params = GetTechniciansQueryParams.safeParse(req.query);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  try {
    const data = getTechnicians(params.data);
    res.json(GetTechniciansResponse.parse(data));
  } catch (err) {
    req.log.error({ err }, "Failed to get technicians");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/maintenance/clients", async (req, res): Promise<void> => {
  const params = GetClientsQueryParams.safeParse(req.query);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  try {
    const data = getClients(params.data);
    res.json(GetClientsResponse.parse(data));
  } catch (err) {
    req.log.error({ err }, "Failed to get clients");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/maintenance/calendar", async (req, res): Promise<void> => {
  const params = GetMaintenanceCalendarQueryParams.safeParse(req.query);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  try {
    const data = getCalendar(params.data);
    res.json(GetMaintenanceCalendarResponse.parse(data));
  } catch (err) {
    req.log.error({ err }, "Failed to get calendar");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/maintenance/planning", async (req, res): Promise<void> => {
  try {
    const data = getPlanning();
    res.json(GetMaintenancePlanningResponse.parse(data));
  } catch (err) {
    req.log.error({ err }, "Failed to get planning");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/maintenance/route-overrides", async (req, res): Promise<void> => {
  const overrides = loadOverrides();
  res.json(overrides);
});

router.put("/maintenance/route-overrides/:clientId", async (req, res): Promise<void> => {
  const user = getUserById(req.session?.userId ?? "");
  if (!user || (user.role !== "admin" && user.role !== "coordenador")) {
    res.status(403).json({ error: "Acesso negado" });
    return;
  }
  const { clientId } = req.params;
  const { technicianId, notes, scheduledDate, manualPriority } = req.body as {
    technicianId?: string | null;
    notes?: string | null;
    scheduledDate?: string | null;
    manualPriority?: boolean | null;
  };
  setOverride(clientId, { technicianId, notes, scheduledDate, manualPriority }, user.username);
  res.json({ success: true, message: "Roteiro atualizado" });
});

router.delete("/maintenance/route-overrides/:clientId", async (req, res): Promise<void> => {
  const user = getUserById(req.session?.userId ?? "");
  if (!user || (user.role !== "admin" && user.role !== "coordenador")) {
    res.status(403).json({ error: "Acesso negado" });
    return;
  }
  deleteOverride(req.params.clientId);
  res.json({ success: true, message: "Override removido" });
});

router.get("/maintenance/critical-clients", async (req, res): Promise<void> => {
  try {
    const data = getCriticalClients();
    res.json(GetCriticalClientsResponse.parse(data));
  } catch (err) {
    req.log.error({ err }, "Failed to get critical clients");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/maintenance/filters", async (req, res): Promise<void> => {
  try {
    const data = getFilterOptions();
    res.json(GetFilterOptionsResponse.parse(data));
  } catch (err) {
    req.log.error({ err }, "Failed to get filter options");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
