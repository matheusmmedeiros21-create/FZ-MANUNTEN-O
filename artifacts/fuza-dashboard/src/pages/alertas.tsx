import { useGetMaintenanceAlerts } from "@workspace/api-client-react";
import { getGetMaintenanceAlertsQueryKey } from "@workspace/api-client-react";
import type { AlertItem } from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertTriangle, AlertOctagon, Clock, MapPin, User, Calendar } from "lucide-react";

interface AlertSectionProps {
  title: string;
  count: number;
  items: AlertItem[];
  color: string;
  bgColor: string;
  borderColor: string;
  icon: React.ElementType;
}

function AlertSection({ title, count, items, color, bgColor, borderColor, icon: Icon }: AlertSectionProps) {
  if (items.length === 0) return null;
  return (
    <div>
      <div className="flex items-center gap-2 mb-3">
        <div className="w-7 h-7 rounded-md flex items-center justify-center" style={{ backgroundColor: bgColor }}>
          <Icon size={14} style={{ color }} />
        </div>
        <h2 className="font-semibold text-sm" style={{ color }}>{title}</h2>
        <span
          className="ml-auto text-xs font-bold px-2 py-0.5 rounded-full"
          style={{ backgroundColor: bgColor, color }}
        >
          {count}
        </span>
      </div>
      <div className="space-y-2">
        {items.map((item) => (
          <div
            key={item.clientId}
            className="border rounded-lg p-3 bg-card"
            style={{ borderColor }}
            data-testid={`alert-${item.clientId}`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex-1 min-w-0">
                <p className="font-medium text-sm truncate">{item.clientName}</p>
                {item.address && (
                  <div className="flex items-center gap-1 mt-1 text-xs text-muted-foreground">
                    <MapPin size={10} />
                    <span className="truncate">{item.address}</span>
                  </div>
                )}
                <div className="flex items-center gap-3 mt-2 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <User size={10} />
                    {item.technician || "—"}
                  </span>
                  {item.lastMaintenance && (
                    <span className="flex items-center gap-1">
                      <Calendar size={10} />
                      Última: {item.lastMaintenance}
                    </span>
                  )}
                </div>
              </div>
              <div className="flex-shrink-0 text-right">
                <span
                  className="text-2xl font-bold block leading-none"
                  style={{ color }}
                >
                  {item.daysWithoutMaintenance === 999 ? "—" : item.daysWithoutMaintenance}
                </span>
                <span className="text-xs text-muted-foreground">dias</span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function AlertasPage() {
  const { data, isLoading } = useGetMaintenanceAlerts({
    query: { queryKey: getGetMaintenanceAlertsQueryKey(), refetchInterval: 30000 },
  });

  const total = (data?.totalUrgentes ?? 0) + (data?.totalAtrasados ?? 0) + (data?.totalAtencao ?? 0);

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold">Central de Alertas</h1>
          <p className="text-sm text-muted-foreground">Clientes que requerem atenção imediata</p>
        </div>
        {!isLoading && (
          <div className="flex gap-3">
            <div className="text-center">
              <p className="text-2xl font-bold text-red-600">{data?.totalUrgentes ?? 0}</p>
              <p className="text-xs text-muted-foreground">Urgentes</p>
            </div>
            <div className="w-px bg-border" />
            <div className="text-center">
              <p className="text-2xl font-bold text-orange-600">{data?.totalAtrasados ?? 0}</p>
              <p className="text-xs text-muted-foreground">Atrasados</p>
            </div>
            <div className="w-px bg-border" />
            <div className="text-center">
              <p className="text-2xl font-bold text-amber-600">{data?.totalAtencao ?? 0}</p>
              <p className="text-xs text-muted-foreground">Atenção</p>
            </div>
          </div>
        )}
      </div>

      {isLoading ? (
        <div className="space-y-4">
          {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-20 rounded-lg" />)}
        </div>
      ) : total === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="w-14 h-14 rounded-full bg-green-100 flex items-center justify-center mb-3">
            <AlertTriangle size={24} className="text-green-600" />
          </div>
          <h3 className="font-semibold text-green-700">Tudo em dia!</h3>
          <p className="text-sm text-muted-foreground mt-1">Nenhum cliente em situação crítica no momento.</p>
        </div>
      ) : (
        <div className="space-y-8">
          <AlertSection
            title="Urgente — mais de 5 dias de atraso"
            count={data?.totalUrgentes ?? 0}
            items={data?.urgentes ?? []}
            color="#dc2626"
            bgColor="#fef2f2"
            borderColor="#fecaca"
            icon={AlertOctagon}
          />
          <AlertSection
            title="Atrasado — entre 1 e 5 dias de atraso"
            count={data?.totalAtrasados ?? 0}
            items={data?.atrasados ?? []}
            color="#ea580c"
            bgColor="#fff7ed"
            borderColor="#fed7aa"
            icon={AlertTriangle}
          />
          <AlertSection
            title="Atenção — sem manutenção no mês atual"
            count={data?.totalAtencao ?? 0}
            items={data?.atencao ?? []}
            color="#d97706"
            bgColor="#fffbeb"
            borderColor="#fde68a"
            icon={Clock}
          />
        </div>
      )}
    </div>
  );
}
