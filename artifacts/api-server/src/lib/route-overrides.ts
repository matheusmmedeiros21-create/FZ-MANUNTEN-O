import { readFileSync, writeFileSync, existsSync } from "fs";
import { join } from "path";

export interface RouteOverride {
  clientId: string;
  technicianId?: string | null;
  notes?: string | null;
  scheduledDate?: string | null;
  manualPriority?: boolean | null;
  updatedAt: string;
  updatedBy: string;
}

export type RouteOverridesMap = Record<string, RouteOverride>;

const OVERRIDES_FILE = join(
  process.cwd(),
  "..",
  "..",
  "attached_assets",
  "route-overrides.json",
);

export function loadOverrides(): RouteOverridesMap {
  try {
    if (!existsSync(OVERRIDES_FILE)) return {};
    const raw = readFileSync(OVERRIDES_FILE, "utf-8");
    return JSON.parse(raw) as RouteOverridesMap;
  } catch {
    return {};
  }
}

export function saveOverrides(overrides: RouteOverridesMap): void {
  writeFileSync(OVERRIDES_FILE, JSON.stringify(overrides, null, 2), "utf-8");
}

export function setOverride(
  clientId: string,
  data: Omit<RouteOverride, "clientId" | "updatedAt" | "updatedBy">,
  updatedBy: string,
): RouteOverride {
  const overrides = loadOverrides();
  const override: RouteOverride = {
    clientId,
    technicianId: data.technicianId ?? null,
    notes: data.notes ?? null,
    scheduledDate: data.scheduledDate ?? null,
    manualPriority: data.manualPriority ?? null,
    updatedAt: new Date().toISOString(),
    updatedBy,
  };
  overrides[clientId] = override;
  saveOverrides(overrides);
  return override;
}

export function deleteOverride(clientId: string): void {
  const overrides = loadOverrides();
  delete overrides[clientId];
  saveOverrides(overrides);
}
