import { type MaintenanceRecord, loadMaintenanceRecords } from "./excel-parser.js";

export type ClientStatus = "Em Dia" | "Atenção" | "Atrasado" | "Urgente";

const MONTH_NAMES = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
];

export interface ClientSummary {
  clientId: string;
  clientName: string;
  address: string;
  technicianName: string;
  lastMaintenance: Date | null;
  daysWithoutMaintenance: number;
  status: ClientStatus;
  totalThisYear: number;
  pendencies: number;
  monthsWithMaintenance: number[];
}

function today(): Date {
  return new Date();
}

function daysDiff(from: Date, to: Date): number {
  return Math.floor((to.getTime() - from.getTime()) / (1000 * 60 * 60 * 24));
}

function classifyStatus(
  lastDate: Date | null,
  hasMaintenanceThisMonth: boolean
): ClientStatus {
  if (hasMaintenanceThisMonth) return "Em Dia";
  if (!lastDate) return "Urgente";
  const days = daysDiff(lastDate, today());
  if (days > 35) return "Urgente";
  if (days > 30) return "Atrasado";
  return "Atenção";
}

function buildClientSummaries(records: MaintenanceRecord[]): ClientSummary[] {
  const now = today();
  const currentMonth = now.getMonth();
  const currentYear = now.getFullYear();

  // Group by clientId
  const map = new Map<string, MaintenanceRecord[]>();
  for (const r of records) {
    if (!r.clientId || r.clientName === "") continue;
    const key = r.clientId || r.clientName;
    if (!map.has(key)) map.set(key, []);
    map.get(key)!.push(r);
  }

  const summaries: ClientSummary[] = [];

  for (const [, clientRecords] of map) {
    const sorted = clientRecords
      .filter((r) => r.date !== null)
      .sort((a, b) => (b.date!.getTime()) - (a.date!.getTime()));

    const last = sorted[0] ?? null;
    const lastDate = last?.date ?? null;

    const hasThisMonth = sorted.some(
      (r) => r.date && r.date.getMonth() === currentMonth && r.date.getFullYear() === currentYear
    );

    const totalThisYear = sorted.filter(
      (r) => r.date && r.date.getFullYear() === currentYear
    ).length;

    const daysWithout = lastDate ? daysDiff(lastDate, now) : 999;

    const pendencies = clientRecords.filter(
      (r) => r.pendencias && r.pendencias !== "" && r.pendencias !== "undefined"
    ).length;

    // Months that have at least one maintenance this year
    const monthsWithMaintenance = [
      ...new Set(
        sorted
          .filter((r) => r.date && r.date.getFullYear() === currentYear)
          .map((r) => r.date!.getMonth())
      ),
    ];

    // Best technician = last technician assigned (active preferred)
    const activeTech = sorted.find((r) => !r.isRemoved);
    const techName = activeTech?.technicianName ?? last?.technicianName ?? "";

    summaries.push({
      clientId: clientRecords[0].clientId || clientRecords[0].clientName,
      clientName: clientRecords[0].clientName,
      address: clientRecords[0].address,
      technicianName: techName,
      lastMaintenance: lastDate,
      daysWithoutMaintenance: daysWithout,
      status: classifyStatus(lastDate, hasThisMonth),
      totalThisYear,
      pendencies,
      monthsWithMaintenance,
    });
  }

  return summaries;
}

// ── Exports ──────────────────────────────────────────────────────────────────

export function getMaintenanceSummary(filters: {
  month?: number | null;
  year?: number | null;
  technicianId?: string | null;
  clientId?: string | null;
  status?: string | null;
}) {
  let records = loadMaintenanceRecords();
  const now = today();
  const currentMonth = now.getMonth() + 1; // 1-based
  const currentYear = now.getFullYear();

  if (filters.month) {
    records = records.filter((r) => r.date && r.date.getMonth() + 1 === filters.month);
  }
  if (filters.year) {
    records = records.filter((r) => r.date && r.date.getFullYear() === filters.year);
  }
  if (filters.technicianId) {
    records = records.filter((r) => r.technicianName === filters.technicianId);
  }
  if (filters.clientId) {
    records = records.filter((r) => r.clientId === filters.clientId || r.clientName === filters.clientId);
  }

  const clients = buildClientSummaries(records);

  const clientsOnTime = clients.filter((c) => c.status === "Em Dia").length;
  const clientsAttention = clients.filter((c) => c.status === "Atenção").length;
  const clientsDelayed = clients.filter((c) => c.status === "Atrasado").length;
  const clientsUrgent = clients.filter((c) => c.status === "Urgente").length;

  const done = records.filter((r) => r.finalizada === "Concluída").length;
  const inProgress = records.filter((r) => r.finalizada === "Não Finalizada").length;

  // Monthly evolution
  const monthlyMap = new Map<number, { done: number; pending: number }>();
  for (const r of records) {
    if (!r.date) continue;
    const m = r.date.getMonth() + 1;
    if (!monthlyMap.has(m)) monthlyMap.set(m, { done: 0, pending: 0 });
    const entry = monthlyMap.get(m)!;
    if (r.finalizada === "Concluída") entry.done++;
    else entry.pending++;
  }
  const monthlyEvolution = Array.from({ length: 12 }, (_, i) => {
    const m = i + 1;
    const entry = monthlyMap.get(m) ?? { done: 0, pending: 0 };
    return {
      month: m,
      monthName: MONTH_NAMES[i],
      total: entry.done + entry.pending,
      done: entry.done,
      pending: entry.pending,
    };
  });

  // Status distribution
  const statusDistribution = [
    { status: "Concluída", count: done },
    { status: "Não Finalizada", count: inProgress },
  ];

  // Technician distribution (active only)
  const techMap = new Map<string, number>();
  for (const r of records.filter((r) => !r.isRemoved)) {
    const k = r.technicianName;
    techMap.set(k, (techMap.get(k) ?? 0) + 1);
  }
  const technicianDistribution = Array.from(techMap.entries())
    .map(([technician, count]) => ({ technician, count }))
    .sort((a, b) => b.count - a.count);

  // % completion this month
  const thisMonthClients = clients.filter((c) =>
    c.monthsWithMaintenance.includes(now.getMonth())
  ).length;
  const completionPct = clients.length > 0 ? (thisMonthClients / clients.length) * 100 : 0;

  return {
    totalClients: clients.length,
    totalMaintenancesYear: records.filter(
      (r) => r.date && r.date.getFullYear() === currentYear
    ).length,
    maintenancesDone: done,
    maintenancesInProgress: inProgress,
    maintenancesPending: 0,
    clientsOnTime,
    clientsDelayed,
    clientsUrgent,
    clientsAttention,
    completionPercentageMonth: Math.round(completionPct * 10) / 10,
    monthlyEvolution,
    statusDistribution,
    technicianDistribution,
  };
}

export function getAlerts() {
  const records = loadMaintenanceRecords();
  const clients = buildClientSummaries(records);

  const toAlert = (c: ClientSummary) => ({
    clientId: c.clientId,
    clientName: c.clientName,
    address: c.address,
    daysWithoutMaintenance: c.daysWithoutMaintenance,
    status: c.status,
    lastMaintenance: c.lastMaintenance?.toISOString().split("T")[0] ?? null,
    technician: c.technicianName,
  });

  const urgentes = clients.filter((c) => c.status === "Urgente").sort((a, b) => b.daysWithoutMaintenance - a.daysWithoutMaintenance).map(toAlert);
  const atrasados = clients.filter((c) => c.status === "Atrasado").sort((a, b) => b.daysWithoutMaintenance - a.daysWithoutMaintenance).map(toAlert);
  const atencao = clients.filter((c) => c.status === "Atenção").sort((a, b) => b.daysWithoutMaintenance - a.daysWithoutMaintenance).map(toAlert);

  return {
    urgentes,
    atrasados,
    atencao,
    totalUrgentes: urgentes.length,
    totalAtrasados: atrasados.length,
    totalAtencao: atencao.length,
  };
}

export function getOperationalRoute(filters: {
  technicianId?: string | null;
  clientId?: string | null;
  region?: string | null;
}) {
  const records = loadMaintenanceRecords();
  let clients = buildClientSummaries(records);

  if (filters.technicianId) {
    clients = clients.filter((c) => c.technicianName === filters.technicianId);
  }
  if (filters.clientId) {
    clients = clients.filter((c) => c.clientId === filters.clientId || c.clientName === filters.clientId);
  }

  const priorityOrder: Record<ClientStatus, number> = {
    Urgente: 1,
    Atrasado: 2,
    Atenção: 3,
    "Em Dia": 4,
  };

  return clients
    .filter((c) => c.status !== "Em Dia")
    .sort((a, b) => {
      const pd = priorityOrder[a.status] - priorityOrder[b.status];
      if (pd !== 0) return pd;
      return b.daysWithoutMaintenance - a.daysWithoutMaintenance;
    })
    .map((c, i) => ({
      clientId: c.clientId,
      clientName: c.clientName,
      address: c.address,
      region: extractRegion(c.address),
      technician: c.technicianName,
      lastMaintenance: c.lastMaintenance?.toISOString().split("T")[0] ?? null,
      daysWithoutMaintenance: c.daysWithoutMaintenance,
      status: c.status,
      priority: priorityOrder[c.status],
    }));
}

function extractRegion(address: string): string {
  // Try to extract neighborhood from address
  const parts = address.split(",");
  if (parts.length >= 2) return parts[1].trim();
  return "";
}

export function getTechnicians(filters: { month?: number | null; year?: number | null }) {
  let records = loadMaintenanceRecords().filter((r) => !r.isRemoved);
  const now = today();
  const currentYear = now.getFullYear();
  const targetYear = filters.year ?? currentYear;

  if (filters.month) {
    records = records.filter((r) => r.date && r.date.getMonth() + 1 === filters.month);
  }
  if (filters.year) {
    records = records.filter((r) => r.date && r.date.getFullYear() === filters.year);
  }

  const techNames = [...new Set(records.map((r) => r.technicianName))].filter(Boolean);
  const clients = buildClientSummaries(loadMaintenanceRecords());

  const techs = techNames.map((name) => {
    const techRecords = records.filter((r) => r.technicianName === name);
    const done = techRecords.filter((r) => r.finalizada === "Concluída").length;
    const inProgress = techRecords.filter((r) => r.finalizada === "Não Finalizada").length;
    const delayed = clients.filter(
      (c) => c.technicianName === name && (c.status === "Atrasado" || c.status === "Urgente")
    ).length;

    return {
      id: name,
      name,
      totalDone: done,
      percentageDone: techRecords.length > 0 ? Math.round((done / techRecords.length) * 1000) / 10 : 0,
      totalDelayed: delayed,
      totalInProgress: inProgress,
      productivityRank: 0,
      monthlyRank: 0,
    };
  });

  // Rank by totalDone desc
  techs.sort((a, b) => b.totalDone - a.totalDone);
  techs.forEach((t, i) => { t.productivityRank = i + 1; });

  // Monthly history for all active technicians
  const allActiveRecords = loadMaintenanceRecords().filter(
    (r) => !r.isRemoved && r.date && r.date.getFullYear() === targetYear
  );
  const monthlyHistory: { technicianId: string; technicianName: string; month: number; monthName: string; count: number }[] = [];

  for (const name of techNames) {
    for (let m = 1; m <= 12; m++) {
      const count = allActiveRecords.filter(
        (r) => r.technicianName === name && r.date && r.date.getMonth() + 1 === m
      ).length;
      monthlyHistory.push({
        technicianId: name,
        technicianName: name,
        month: m,
        monthName: MONTH_NAMES[m - 1],
        count,
      });
    }
  }

  return { technicians: techs, monthlyHistory };
}

export function getClients(filters: { status?: string | null; search?: string | null }) {
  const records = loadMaintenanceRecords();
  let clients = buildClientSummaries(records);

  if (filters.status) {
    clients = clients.filter((c) => c.status === filters.status);
  }
  if (filters.search) {
    const q = filters.search.toLowerCase();
    clients = clients.filter(
      (c) => c.clientName.toLowerCase().includes(q) || c.address.toLowerCase().includes(q)
    );
  }

  const now = today();
  return clients.map((c) => {
    const nextExpected = c.lastMaintenance
      ? new Date(c.lastMaintenance.getFullYear(), c.lastMaintenance.getMonth() + 1, c.lastMaintenance.getDate())
      : null;

    return {
      clientId: c.clientId,
      clientName: c.clientName,
      address: c.address,
      region: extractRegion(c.address),
      technician: c.technicianName,
      lastMaintenance: c.lastMaintenance?.toISOString().split("T")[0] ?? null,
      nextExpected: nextExpected?.toISOString().split("T")[0] ?? null,
      totalThisYear: c.totalThisYear,
      pendencies: c.pendencies,
      status: c.status,
      daysWithoutMaintenance: c.daysWithoutMaintenance,
    };
  });
}

export function getCalendar(filters: { year?: number | null; clientId?: string | null }) {
  const records = loadMaintenanceRecords();
  const now = today();
  const year = filters.year ?? now.getFullYear();

  const yearRecords = records.filter((r) => r.date && r.date.getFullYear() === year);

  // Group by clientId
  const clientMap = new Map<string, { name: string; records: MaintenanceRecord[] }>();
  for (const r of yearRecords) {
    const key = r.clientId || r.clientName;
    if (!clientMap.has(key)) clientMap.set(key, { name: r.clientName, records: [] });
    clientMap.get(key)!.records.push(r);
  }

  let clients = Array.from(clientMap.entries()).map(([id, { name, records }]) => ({ id, name, records }));
  if (filters.clientId) {
    clients = clients.filter((c) => c.id === filters.clientId || c.name === filters.clientId);
  }

  const calendarClients = clients.map(({ id, name, records: clientRecords }) => {
    const monthlyStatus = Array.from({ length: 12 }, (_, i) => {
      const m = i;
      const monthRecs = clientRecords.filter((r) => r.date && r.date.getMonth() === m);
      const done = monthRecs.find((r) => r.finalizada === "Concluída");
      const inProgress = monthRecs.find((r) => r.finalizada === "Não Finalizada");

      let status = "Não Realizado";
      let date: string | null = null;
      if (done) { status = "Realizado"; date = done.date?.toISOString().split("T")[0] ?? null; }
      else if (inProgress) { status = "Em Andamento"; date = inProgress.date?.toISOString().split("T")[0] ?? null; }
      else if (m > now.getMonth() || year > now.getFullYear()) status = "Futuro";

      return { month: m + 1, status, date };
    });

    return { clientId: id, clientName: name, monthlyStatus };
  });

  return {
    year,
    clients: calendarClients,
    months: MONTH_NAMES,
  };
}

export function getPlanning() {
  const records = loadMaintenanceRecords();
  const clients = buildClientSummaries(records);
  const now = today();

  const buildPeriod = (days: number) => {
    const clientsInPeriod = clients.filter((c) => {
      if (c.status === "Em Dia") return false;
      const daysTillDue = 30 - c.daysWithoutMaintenance;
      return daysTillDue <= days;
    });

    const techCounts = new Map<string, number>();
    for (const c of clientsInPeriod) {
      techCounts.set(c.technicianName, (techCounts.get(c.technicianName) ?? 0) + 1);
    }

    return {
      totalExpected: clientsInPeriod.length,
      clients: clientsInPeriod.map((c) => {
        const expectedDate = new Date(now.getTime() + Math.max(0, 30 - c.daysWithoutMaintenance) * 86400000);
        return {
          clientId: c.clientId,
          clientName: c.clientName,
          expectedDate: expectedDate.toISOString().split("T")[0],
          technician: c.technicianName,
          status: c.status,
        };
      }),
      technicians: Array.from(techCounts.entries()).map(([technicianId, expectedCount]) => ({
        technicianId,
        technicianName: technicianId,
        expectedCount,
      })),
    };
  };

  return {
    next30: buildPeriod(30),
    next60: buildPeriod(60),
    next90: buildPeriod(90),
  };
}

export function getCriticalClients() {
  const records = loadMaintenanceRecords();
  const clients = buildClientSummaries(records);

  return clients
    .filter((c) => c.status === "Urgente" || c.status === "Atrasado" || c.pendencies > 0)
    .map((c) => {
      const score = c.daysWithoutMaintenance * 0.7 + c.pendencies * 15;
      return {
        clientId: c.clientId,
        clientName: c.clientName,
        address: c.address,
        technician: c.technicianName,
        recurringDelays: Math.max(0, 12 - c.monthsWithMaintenance.length),
        openPendencies: c.pendencies,
        daysWithoutMaintenance: c.daysWithoutMaintenance,
        lastMaintenance: c.lastMaintenance?.toISOString().split("T")[0] ?? null,
        criticalityScore: Math.round(score * 10) / 10,
        status: c.status,
      };
    })
    .sort((a, b) => b.criticalityScore - a.criticalityScore);
}

export function getFilterOptions() {
  const records = loadMaintenanceRecords();
  const now = today();
  const currentYear = now.getFullYear();

  const clients = [
    ...new Map(
      records.map((r) => [r.clientId || r.clientName, { id: r.clientId || r.clientName, name: r.clientName }])
    ).values(),
  ].sort((a, b) => a.name.localeCompare(b.name));

  const technicians = [
    ...new Map(
      records.filter((r) => !r.isRemoved).map((r) => [r.technicianName, { id: r.technicianName, name: r.technicianName }])
    ).values(),
  ].sort((a, b) => a.name.localeCompare(b.name));

  const years = [...new Set(records.filter((r) => r.date).map((r) => r.date!.getFullYear()))].sort((a, b) => b - a);

  const regions = [...new Set(records.map((r) => extractRegion(r.address)).filter(Boolean))].sort();

  return {
    clients,
    technicians,
    regions,
    years,
    statuses: ["Em Dia", "Atenção", "Atrasado", "Urgente"],
  };
}
