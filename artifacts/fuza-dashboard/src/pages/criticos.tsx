import { useGetCriticalClients } from "@workspace/api-client-react";
import { getGetCriticalClientsQueryKey } from "@workspace/api-client-react";
import { StatusBadge } from "@/components/StatusBadge";
import { Skeleton } from "@/components/ui/skeleton";
import { MapPin, User, AlertOctagon, Clock, AlertTriangle } from "lucide-react";

export default function CriticosPage() {
  const { data, isLoading } = useGetCriticalClients({
    query: { queryKey: getGetCriticalClientsQueryKey(), refetchInterval: 30000 },
  });

  const clients = data ?? [];

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold">Clientes Críticos</h1>
          <p className="text-sm text-muted-foreground">Ordenados automaticamente por score de criticidade</p>
        </div>
        {!isLoading && (
          <div className="flex items-center gap-2 text-sm text-red-600 font-semibold">
            <AlertOctagon size={16} />
            {clients.length} cliente{clients.length !== 1 ? "s" : ""} crítico{clients.length !== 1 ? "s" : ""}
          </div>
        )}
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-20 rounded-lg" />)}
        </div>
      ) : clients.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="w-14 h-14 rounded-full bg-green-100 flex items-center justify-center mb-3">
            <AlertOctagon size={24} className="text-green-600" />
          </div>
          <h3 className="font-semibold text-green-700">Nenhum cliente crítico</h3>
          <p className="text-sm text-muted-foreground mt-1">Todos os clientes estão dentro do prazo.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {clients.map((client, idx) => (
            <div
              key={client.clientId}
              className="border border-border rounded-lg p-4 bg-card hover:shadow-sm transition-shadow"
              data-testid={`critical-${client.clientId}`}
            >
              <div className="flex items-start gap-4">
                {/* Rank */}
                <div className="flex-shrink-0 flex flex-col items-center">
                  <span className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold text-white ${
                    idx === 0 ? "bg-red-600" : idx === 1 ? "bg-red-500" : idx === 2 ? "bg-orange-500" : "bg-orange-400"
                  }`}>
                    {idx + 1}
                  </span>
                </div>

                {/* Client info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-sm">{client.clientName}</p>
                      {client.address && (
                        <div className="flex items-center gap-1 mt-0.5 text-xs text-muted-foreground">
                          <MapPin size={10} />
                          <span className="truncate">{client.address}</span>
                        </div>
                      )}
                      <div className="flex items-center gap-1 mt-0.5 text-xs text-muted-foreground">
                        <User size={10} />
                        <span>{client.technician || "—"}</span>
                      </div>
                    </div>
                    <StatusBadge status={client.status} className="flex-shrink-0" />
                  </div>

                  <div className="flex flex-wrap items-center gap-3 mt-3 text-xs">
                    <div className="flex items-center gap-1.5 bg-red-50 text-red-700 px-2 py-1 rounded">
                      <Clock size={10} />
                      <span>{client.daysWithoutMaintenance === 999 ? "Sem histórico" : `${client.daysWithoutMaintenance} dias sem manutenção`}</span>
                    </div>

                    {client.recurringDelays > 0 && (
                      <div className="flex items-center gap-1.5 bg-orange-50 text-orange-700 px-2 py-1 rounded">
                        <AlertTriangle size={10} />
                        <span>{client.recurringDelays} mês{client.recurringDelays !== 1 ? "es" : ""} sem manutenção no ano</span>
                      </div>
                    )}

                    {client.openPendencies > 0 && (
                      <div className="flex items-center gap-1.5 bg-amber-50 text-amber-700 px-2 py-1 rounded">
                        <AlertOctagon size={10} />
                        <span>{client.openPendencies} pendência{client.openPendencies !== 1 ? "s" : ""}</span>
                      </div>
                    )}

                    <div className="ml-auto text-muted-foreground">
                      Score: <span className="font-bold text-foreground">{client.criticalityScore}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
