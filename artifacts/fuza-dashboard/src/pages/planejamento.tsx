import { useGetMaintenancePlanning } from "@workspace/api-client-react";
import { getGetMaintenancePlanningQueryKey } from "@workspace/api-client-react";
import type { PlanningPeriod } from "@workspace/api-client-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/StatusBadge";
import { Skeleton } from "@/components/ui/skeleton";
import { CalendarDays, Users, Building2, BarChart3 } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";

interface PlanningTabProps { period: PlanningPeriod | undefined; isLoading: boolean }

function PlanningTab({ period, isLoading }: PlanningTabProps) {
  if (isLoading) return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        {Array.from({ length: 2 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)}
      </div>
      {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-12 rounded-lg" />)}
    </div>
  );

  if (!period) return null;

  const techData = period.technicians.map((t) => ({ name: t.technicianName, previstos: t.expectedCount }));

  return (
    <div className="space-y-5">
      {/* Summary cards */}
      <div className="grid grid-cols-2 gap-3">
        <Card className="border border-border">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-blue-50 flex items-center justify-center">
                <Building2 size={18} className="text-blue-600" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Clientes previstos</p>
                <p className="text-2xl font-bold">{period.totalExpected}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="border border-border">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-purple-50 flex items-center justify-center">
                <Users size={18} className="text-purple-600" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Técnicos envolvidos</p>
                <p className="text-2xl font-bold">{period.technicians.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Technician workload */}
      {techData.length > 0 && (
        <Card className="border border-border">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">Carga por Técnico</CardTitle>
          </CardHeader>
          <CardContent className="h-40">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={techData} margin={{ top: 0, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip contentStyle={{ fontSize: 12 }} />
                <Bar dataKey="previstos" fill="#6366f1" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}

      {/* Client list */}
      {period.clients.length > 0 && (
        <div>
          <h3 className="text-sm font-semibold mb-2">Clientes envolvidos</h3>
          <div className="border border-border rounded-lg overflow-hidden">
            <div className="grid grid-cols-12 bg-muted/50 px-4 py-2 text-xs font-medium text-muted-foreground border-b border-border">
              <div className="col-span-5">Cliente</div>
              <div className="col-span-3">Técnico</div>
              <div className="col-span-2">Data prevista</div>
              <div className="col-span-2 text-right">Status</div>
            </div>
            <div className="divide-y divide-border max-h-64 overflow-y-auto">
              {period.clients.map((c) => (
                <div key={c.clientId} className="grid grid-cols-12 px-4 py-2.5 items-center text-sm hover:bg-muted/30">
                  <div className="col-span-5 font-medium truncate">{c.clientName}</div>
                  <div className="col-span-3 text-xs text-muted-foreground truncate">{c.technician}</div>
                  <div className="col-span-2 text-xs text-muted-foreground">{c.expectedDate}</div>
                  <div className="col-span-2 flex justify-end">
                    {c.status && <StatusBadge status={c.status} />}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function PlanejamentoPage() {
  const { data, isLoading } = useGetMaintenancePlanning({
    query: { queryKey: getGetMaintenancePlanningQueryKey() },
  });

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-5">
      <div>
        <h1 className="text-xl font-bold">Planejamento Futuro</h1>
        <p className="text-sm text-muted-foreground">Previsão automática com base nos clientes cadastrados</p>
      </div>

      <Tabs defaultValue="30">
        <TabsList className="grid w-full grid-cols-3 max-w-sm">
          <TabsTrigger value="30" data-testid="tab-30">Próximos 30 dias</TabsTrigger>
          <TabsTrigger value="60" data-testid="tab-60">60 dias</TabsTrigger>
          <TabsTrigger value="90" data-testid="tab-90">90 dias</TabsTrigger>
        </TabsList>
        <div className="mt-5">
          <TabsContent value="30"><PlanningTab period={data?.next30} isLoading={isLoading} /></TabsContent>
          <TabsContent value="60"><PlanningTab period={data?.next60} isLoading={isLoading} /></TabsContent>
          <TabsContent value="90"><PlanningTab period={data?.next90} isLoading={isLoading} /></TabsContent>
        </div>
      </Tabs>
    </div>
  );
}
