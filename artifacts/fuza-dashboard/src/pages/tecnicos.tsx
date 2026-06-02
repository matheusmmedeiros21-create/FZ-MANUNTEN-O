import { useState } from "react";
import { useGetTechnicians } from "@workspace/api-client-react";
import { getGetTechniciansQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend
} from "recharts";
import { Trophy, CheckCircle2, AlertTriangle, Clock } from "lucide-react";

const MONTH_ABBR = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
const COLORS = ["#3b82f6", "#16a34a", "#d97706", "#8b5cf6"];

const CURRENT_YEAR = new Date().getFullYear();
const YEARS = [CURRENT_YEAR, CURRENT_YEAR - 1];

export default function TecnicosPage() {
  const [year, setYear] = useState(String(CURRENT_YEAR));
  const [month, setMonth] = useState<string>("all");

  const params = {
    year: Number(year),
    month: month !== "all" ? Number(month) : undefined,
  };

  const { data, isLoading } = useGetTechnicians(params, {
    query: { queryKey: getGetTechniciansQueryKey(params) },
  });

  const techs = data?.technicians ?? [];

  // Build chart data: months × technicians
  const chartData = MONTH_ABBR.map((name, i) => {
    const m = i + 1;
    const row: Record<string, number | string> = { name };
    for (const t of techs) {
      const hist = data?.monthlyHistory?.find((h) => h.technicianName === t.name && h.month === m);
      row[t.name] = hist?.count ?? 0;
    }
    return row;
  });

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold">Técnicos</h1>
          <p className="text-sm text-muted-foreground">Apenas técnicos ativos — removidos não são exibidos</p>
        </div>
        <div className="flex gap-2">
          <Select value={month} onValueChange={setMonth}>
            <SelectTrigger className="w-36 h-8 text-xs">
              <SelectValue placeholder="Mês" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os meses</SelectItem>
              {MONTH_ABBR.map((m, i) => (
                <SelectItem key={i} value={String(i + 1)}>{m}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={year} onValueChange={setYear}>
            <SelectTrigger className="w-24 h-8 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {YEARS.map((y) => (
                <SelectItem key={y} value={String(y)}>{y}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Ranking */}
      {isLoading ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-36 rounded-xl" />)}
        </div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {techs.sort((a, b) => a.productivityRank - b.productivityRank).map((t, i) => (
            <Card key={t.id} className="border border-border">
              <CardContent className="p-4">
                <div className="flex items-start justify-between mb-3">
                  <div className="w-8 h-8 rounded-full flex items-center justify-center text-white text-sm font-bold"
                    style={{ backgroundColor: COLORS[i % COLORS.length] }}>
                    {t.name.charAt(0)}
                  </div>
                  {t.productivityRank <= 1 && <Trophy size={14} className="text-amber-500" />}
                </div>
                <p className="font-semibold text-sm">{t.name}</p>
                <div className="mt-3 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1 text-muted-foreground">
                      <CheckCircle2 size={10} className="text-green-600" />
                      Concluídas
                    </span>
                    <span className="font-medium">{t.totalDone}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1 text-muted-foreground">
                      <Clock size={10} className="text-amber-600" />
                      Em andamento
                    </span>
                    <span className="font-medium">{t.totalInProgress}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1 text-muted-foreground">
                      <AlertTriangle size={10} className="text-red-600" />
                      Em atraso
                    </span>
                    <span className="font-medium">{t.totalDelayed}</span>
                  </div>
                </div>
                <div className="mt-3">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs text-muted-foreground">Eficiência</span>
                    <span className="text-xs font-bold text-green-600">{t.percentageDone}%</span>
                  </div>
                  <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                    <div
                      className="h-full bg-green-500 rounded-full"
                      style={{ width: `${Math.min(t.percentageDone, 100)}%` }}
                    />
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Monthly history chart */}
      <Card className="border border-border">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold">Histórico Mensal por Técnico</CardTitle>
        </CardHeader>
        <CardContent className="h-64">
          {isLoading ? <Skeleton className="h-full" /> : (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip contentStyle={{ fontSize: 12 }} />
                <Legend iconSize={10} wrapperStyle={{ fontSize: 11 }} />
                {techs.map((t, i) => (
                  <Line
                    key={t.id}
                    type="monotone"
                    dataKey={t.name}
                    stroke={COLORS[i % COLORS.length]}
                    strokeWidth={2}
                    dot={{ r: 3 }}
                    activeDot={{ r: 5 }}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
