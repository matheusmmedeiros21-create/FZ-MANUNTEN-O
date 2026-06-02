import { useState } from "react";
import { useGetMaintenanceCalendar, useGetFilterOptions } from "@workspace/api-client-react";
import { getGetMaintenanceCalendarQueryKey, getGetFilterOptionsQueryKey } from "@workspace/api-client-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Search } from "lucide-react";

const MONTH_ABBR = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

const STATUS_STYLE: Record<string, { bg: string; text: string; label: string }> = {
  "Realizado":    { bg: "bg-green-100",  text: "text-green-700",  label: "R" },
  "Em Andamento": { bg: "bg-blue-100",   text: "text-blue-700",   label: "A" },
  "Não Realizado":{ bg: "bg-red-100",    text: "text-red-700",    label: "X" },
  "Futuro":       { bg: "bg-gray-50",    text: "text-gray-400",   label: "—" },
};

export default function CalendarioPage() {
  const [year, setYear] = useState(new Date().getFullYear());
  const [clientFilter, setClientFilter] = useState("all");
  const [search, setSearch] = useState("");

  const { data: filters } = useGetFilterOptions({
    query: { queryKey: getGetFilterOptionsQueryKey() },
  });

  const params = {
    year,
    clientId: clientFilter !== "all" ? clientFilter : undefined,
  };

  const { data, isLoading } = useGetMaintenanceCalendar(params, {
    query: { queryKey: getGetMaintenanceCalendarQueryKey(params) },
  });

  const clients = (data?.clients ?? []).filter((c) =>
    !search || c.clientName.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="p-6 space-y-5 max-w-full">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold">Calendário Anual</h1>
          <p className="text-sm text-muted-foreground">Situação de manutenção por cliente · mês</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Select value={String(year)} onValueChange={(v) => setYear(Number(v))}>
            <SelectTrigger className="w-24 h-8 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {(filters?.years ?? [new Date().getFullYear()]).map((y) => (
                <SelectItem key={y} value={String(y)}>{y}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Legend */}
      <div className="flex items-center gap-4 text-xs">
        {Object.entries(STATUS_STYLE).map(([status, style]) => (
          <div key={status} className="flex items-center gap-1">
            <span className={`w-5 h-5 rounded flex items-center justify-center font-bold text-xs ${style.bg} ${style.text}`}>
              {style.label}
            </span>
            <span className="text-muted-foreground">{status}</span>
          </div>
        ))}
      </div>

      {/* Search */}
      <div className="relative max-w-xs">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Filtrar cliente..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-8 h-8 text-sm"
          data-testid="input-search"
        />
      </div>

      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 10 }).map((_, i) => <Skeleton key={i} className="h-10 rounded" />)}
        </div>
      ) : clients.length === 0 ? (
        <div className="text-center py-12 text-sm text-muted-foreground">Nenhum cliente encontrado</div>
      ) : (
        <div className="overflow-x-auto border border-border rounded-lg">
          <table className="w-full text-xs min-w-[900px]">
            <thead>
              <tr className="bg-muted/50 border-b border-border">
                <th className="text-left px-3 py-2 font-medium text-muted-foreground w-52 sticky left-0 bg-muted/50 z-10">
                  Cliente
                </th>
                {MONTH_ABBR.map((m) => (
                  <th key={m} className="text-center px-1 py-2 font-medium text-muted-foreground w-14">{m}</th>
                ))}
                <th className="text-center px-2 py-2 font-medium text-muted-foreground w-12">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {clients.map((client) => {
                const done = client.monthlyStatus.filter((m) => m.status === "Realizado").length;
                return (
                  <tr key={client.clientId} className="hover:bg-muted/30 transition-colors" data-testid={`calendar-row-${client.clientId}`}>
                    <td className="px-3 py-2 font-medium truncate max-w-[200px] sticky left-0 bg-card z-10 border-r border-border">
                      {client.clientName}
                    </td>
                    {client.monthlyStatus.map((ms) => {
                      const style = STATUS_STYLE[ms.status] ?? STATUS_STYLE["Futuro"];
                      return (
                        <td key={ms.month} className="px-1 py-2 text-center" title={ms.date ?? ms.status}>
                          <span className={`inline-flex w-6 h-6 rounded items-center justify-center font-bold ${style.bg} ${style.text}`}>
                            {style.label}
                          </span>
                        </td>
                      );
                    })}
                    <td className="px-2 py-2 text-center font-bold text-green-600">{done}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {!isLoading && (
        <p className="text-xs text-muted-foreground">{clients.length} clientes · {year}</p>
      )}
    </div>
  );
}
