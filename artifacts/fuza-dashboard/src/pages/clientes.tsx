import { useState } from "react";
import { useGetClients, useGetFilterOptions } from "@workspace/api-client-react";
import { getGetClientsQueryKey, getGetFilterOptionsQueryKey } from "@workspace/api-client-react";
import type { ClientStatus } from "@workspace/api-client-react";
import { StatusBadge } from "@/components/StatusBadge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { MapPin, User, Search, ChevronRight } from "lucide-react";

export default function ClientesPage() {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selected, setSelected] = useState<ClientStatus | null>(null);

  const { data: filters } = useGetFilterOptions({
    query: { queryKey: getGetFilterOptionsQueryKey() },
  });

  const params = {
    search: search || undefined,
    status: statusFilter !== "all" ? statusFilter : undefined,
  };

  const { data, isLoading } = useGetClients(params, {
    query: { queryKey: getGetClientsQueryKey(params) },
  });

  const statusCounts = (data ?? []).reduce<Record<string, number>>((acc, c) => {
    acc[c.status] = (acc[c.status] ?? 0) + 1;
    return acc;
  }, {});

  return (
    <div className="flex h-full overflow-hidden">
      {/* List panel */}
      <div className={`flex flex-col ${selected ? "hidden md:flex md:w-96" : "flex-1"} border-r border-border overflow-hidden`}>
        <div className="p-4 border-b border-border space-y-3 flex-shrink-0">
          <div>
            <h1 className="text-xl font-bold">Clientes</h1>
            <p className="text-sm text-muted-foreground">{data?.length ?? 0} clientes cadastrados</p>
          </div>

          {/* Status pills */}
          <div className="flex flex-wrap gap-1.5 text-xs">
            {["Em Dia", "Atenção", "Atrasado", "Urgente"].map((s) => (
              <button
                key={s}
                onClick={() => setStatusFilter(statusFilter === s ? "all" : s)}
                className={`px-2 py-0.5 rounded-full border transition-colors ${statusFilter === s ? "ring-2 ring-offset-1 ring-primary" : ""}`}
                data-testid={`filter-status-${s}`}
              >
                <StatusBadge status={s} />
                <span className="ml-1 font-medium">{statusCounts[s] ?? 0}</span>
              </button>
            ))}
          </div>

          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Buscar cliente..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8 h-8 text-sm"
              data-testid="input-search"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-border">
          {isLoading ? (
            <div className="p-4 space-y-3">
              {Array.from({ length: 10 }).map((_, i) => <Skeleton key={i} className="h-16 rounded-lg" />)}
            </div>
          ) : (data ?? []).length === 0 ? (
            <div className="p-8 text-center text-sm text-muted-foreground">Nenhum cliente encontrado</div>
          ) : (
            (data ?? []).map((client) => (
              <button
                key={client.clientId}
                className={`w-full text-left px-4 py-3 hover:bg-muted/50 transition-colors ${selected?.clientId === client.clientId ? "bg-muted" : ""}`}
                onClick={() => setSelected(client)}
                data-testid={`client-${client.clientId}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-sm truncate">{client.clientName}</p>
                    {client.address && (
                      <p className="text-xs text-muted-foreground truncate mt-0.5">{client.address}</p>
                    )}
                    <div className="flex items-center gap-2 mt-1 text-xs text-muted-foreground">
                      <span>{client.technician || "—"}</span>
                      {client.daysWithoutMaintenance !== 999 && (
                        <span>· {client.daysWithoutMaintenance}d sem manutenção</span>
                      )}
                    </div>
                  </div>
                  <div className="flex-shrink-0 flex flex-col items-end gap-1">
                    <StatusBadge status={client.status} />
                    <ChevronRight size={12} className="text-muted-foreground" />
                  </div>
                </div>
              </button>
            ))
          )}
        </div>
      </div>

      {/* Detail panel */}
      {selected ? (
        <div className="flex-1 overflow-auto p-6">
          <button
            className="text-sm text-muted-foreground hover:text-foreground mb-4 flex items-center gap-1 md:hidden"
            onClick={() => setSelected(null)}
          >
            ← Voltar
          </button>
          <div className="max-w-lg space-y-4">
            <div className="flex items-start justify-between gap-4">
              <h2 className="text-lg font-bold">{selected.clientName}</h2>
              <StatusBadge status={selected.status} className="flex-shrink-0" />
            </div>

            <div className="space-y-3 text-sm">
              {selected.address && (
                <div className="flex items-start gap-2">
                  <MapPin size={14} className="text-muted-foreground mt-0.5 flex-shrink-0" />
                  <span>{selected.address}</span>
                </div>
              )}
              <div className="flex items-center gap-2">
                <User size={14} className="text-muted-foreground flex-shrink-0" />
                <span>{selected.technician || "Sem técnico designado"}</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {[
                { label: "Última manutenção", value: selected.lastMaintenance ?? "—" },
                { label: "Próxima prevista", value: selected.nextExpected ?? "—" },
                { label: "Manutenções no ano", value: String(selected.totalThisYear) },
                { label: "Dias sem manutenção", value: selected.daysWithoutMaintenance === 999 ? "—" : String(selected.daysWithoutMaintenance) },
              ].map((item) => (
                <div key={item.label} className="border border-border rounded-lg p-3">
                  <p className="text-xs text-muted-foreground">{item.label}</p>
                  <p className="font-semibold mt-0.5">{item.value}</p>
                </div>
              ))}
            </div>

            {selected.pendencies > 0 && (
              <div className="border border-amber-200 bg-amber-50 rounded-lg p-3">
                <p className="text-sm font-medium text-amber-800">
                  {selected.pendencies} pendência{selected.pendencies !== 1 ? "s" : ""} em aberto
                </p>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="hidden md:flex flex-1 items-center justify-center text-muted-foreground">
          <p className="text-sm">Selecione um cliente para ver detalhes</p>
        </div>
      )}
    </div>
  );
}
