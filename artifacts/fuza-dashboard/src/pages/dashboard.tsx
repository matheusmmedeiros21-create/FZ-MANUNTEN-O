import { useGetMaintenanceSummary, useGetFilterOptions } from "@workspace/api-client-react";
import { getGetMaintenanceSummaryQueryKey, getGetFilterOptionsQueryKey } from "@workspace/api-client-react";
import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend
} from "recharts";
import { Users, CheckCircle2, Clock, AlertTriangle, TrendingUp, Calendar, Activity, Target } from "lucide-react";

const MONTH_ABBR = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
const STATUS_COLORS: Record<string, string> = {
  "Concluída": "#16a34a",
  "Não Finalizada": "#d97706",
};

function KpiCard({ title, value, sub, icon: Icon, color }: {
  title: string; value: string | number; sub?: string;
  icon: React.ElementType; color: string;
}) {
  return (
    <Card className="border border-border">
      <CardContent className="p-4">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">{title}</p>
            <p className="text-2xl font-bold mt-1" style={{ color }}>{value}</p>
            {sub && <p className="text-xs text-muted-foreground mt-0.5">{sub}</p>}
          </div>
          <div className="w-9 h-9 rounded-lg flex items-center justify-center" style={{ backgroundColor: `${color}15` }}>
            <Icon size={18} style={{ color }} />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export default function DashboardPage() {
  const [monthFilter, setMonthFilter] = useState<string>("all");
  const [yearFilter, setYearFilter] = useState<string>(String(new Date().getFullYear()));

  const { data: filters } = useGetFilterOptions({
    query: { queryKey: getGetFilterOptionsQueryKey() },
  });

  const params = {
    month: monthFilter !== "all" ? Number(monthFilter) : undefined,
    year: yearFilter !== "all" ? Number(yearFilter) : undefined,
  };

  const { data, isLoading } = useGetMaintenanceSummary(params, {
    query: { queryKey: getGetMaintenanceSummaryQueryKey(params) },
  });

  const chartData = (data?.monthlyEvolution ?? [])
    .filter((m) => m.total > 0 || m.month <= new Date().getMonth() + 1)
    .map((m) => ({
      name: MONTH_ABBR[m.month - 1],
      Concluídas: m.done,
      Pendentes: m.pending,
    }));

  const pieData = (data?.statusDistribution ?? []).map((s) => ({
    name: s.status,
    value: s.count,
  }));

  const techData = (data?.technicianDistribution ?? []).map((t) => ({
    name: t.technician,
    total: t.count,
  }));

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      {/* Header + Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold">Dashboard Executivo</h1>
          <p className="text-sm text-muted-foreground">Visão geral das manutenções preventivas</p>
        </div>
        <div className="flex gap-2">
          <Select value={monthFilter} onValueChange={setMonthFilter}>
            <SelectTrigger className="w-36 h-8 text-xs" data-testid="select-month">
              <SelectValue placeholder="Mês" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os meses</SelectItem>
              {MONTH_ABBR.map((m, i) => (
                <SelectItem key={i} value={String(i + 1)}>{m}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={yearFilter} onValueChange={setYearFilter}>
            <SelectTrigger className="w-28 h-8 text-xs" data-testid="select-year">
              <SelectValue placeholder="Ano" />
            </SelectTrigger>
            <SelectContent>
              {(filters?.years ?? [new Date().getFullYear()]).map((y) => (
                <SelectItem key={y} value={String(y)}>{y}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* KPI Cards */}
      {isLoading ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-xl" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <KpiCard title="Total de Clientes" value={data?.totalClients ?? 0} icon={Users} color="#3b82f6" />
          <KpiCard title="Manutenções no Ano" value={data?.totalMaintenancesYear ?? 0} icon={Activity} color="#6366f1" />
          <KpiCard title="Concluídas" value={data?.maintenancesDone ?? 0} icon={CheckCircle2} color="#16a34a" />
          <KpiCard title="Em Andamento" value={data?.maintenancesInProgress ?? 0} icon={Clock} color="#d97706" />
          <KpiCard title="Em Dia" value={data?.clientsOnTime ?? 0} sub="clientes" icon={Target} color="#16a34a" />
          <KpiCard title="Atenção" value={data?.clientsAttention ?? 0} sub="clientes" icon={Calendar} color="#d97706" />
          <KpiCard title="Atrasados" value={data?.clientsDelayed ?? 0} sub="clientes" icon={AlertTriangle} color="#ea580c" />
          <KpiCard
            title="Urgentes"
            value={data?.clientsUrgent ?? 0}
            sub="clientes"
            icon={AlertTriangle}
            color="#dc2626"
          />
        </div>
      )}

      {/* Completion bar */}
      {!isLoading && data && (
        <Card className="border border-border">
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium">Conclusão do mês atual</span>
              <span className="text-sm font-bold text-green-600">{data.completionPercentageMonth}%</span>
            </div>
            <div className="h-2 bg-muted rounded-full overflow-hidden">
              <div
                className="h-full bg-green-500 rounded-full transition-all duration-700"
                style={{ width: `${Math.min(data.completionPercentageMonth, 100)}%` }}
              />
            </div>
          </CardContent>
        </Card>
      )}

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Monthly evolution */}
        <Card className="lg:col-span-2 border border-border">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">Evolução Mensal</CardTitle>
          </CardHeader>
          <CardContent className="h-56">
            {isLoading ? <Skeleton className="h-full" /> : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip contentStyle={{ fontSize: 12 }} />
                  <Bar dataKey="Concluídas" fill="#16a34a" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="Pendentes" fill="#d97706" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Status distribution */}
        <Card className="border border-border">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">Status das Manutenções</CardTitle>
          </CardHeader>
          <CardContent className="h-56">
            {isLoading ? <Skeleton className="h-full" /> : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={pieData} dataKey="value" nameKey="name" cx="50%" cy="45%" outerRadius={70} labelLine={false}>
                    {pieData.map((entry) => (
                      <Cell key={entry.name} fill={STATUS_COLORS[entry.name] ?? "#6b7280"} />
                    ))}
                  </Pie>
                  <Legend iconSize={10} wrapperStyle={{ fontSize: 11 }} />
                  <Tooltip contentStyle={{ fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Technician distribution */}
      {techData.length > 0 && (
        <Card className="border border-border">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">Produtividade por Técnico</CardTitle>
          </CardHeader>
          <CardContent className="h-44">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={techData} layout="vertical" margin={{ top: 0, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 11 }} />
                <YAxis type="category" dataKey="name" tick={{ fontSize: 11 }} width={80} />
                <Tooltip contentStyle={{ fontSize: 12 }} />
                <Bar dataKey="total" fill="#3b82f6" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
