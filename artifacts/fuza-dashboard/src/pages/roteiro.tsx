import { useState } from "react";
import {
  useGetOperationalRoute,
  useGetFilterOptions,
  useGetRouteOverrides,
  useSetRouteOverride,
  useDeleteRouteOverride,
} from "@workspace/api-client-react";
import {
  getGetOperationalRouteQueryKey,
  getGetFilterOptionsQueryKey,
  getGetRouteOverridesQueryKey,
} from "@workspace/api-client-react";
import type { OperationalRouteItem, RouteOverride } from "@workspace/api-client-react";
import { useAuth } from "@/contexts/AuthContext";
import { StatusBadge } from "@/components/StatusBadge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { MapPin, User, Search, Pencil, Trash2, Star, StickyNote, CalendarCheck } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "@/hooks/use-toast";

interface EditModalProps {
  item: OperationalRouteItem;
  existing?: RouteOverride;
  technicians: { id: string; name: string }[];
  onClose: () => void;
}

function EditModal({ item, existing, technicians, onClose }: EditModalProps) {
  const queryClient = useQueryClient();
  const setMutation = useSetRouteOverride();
  const deleteMutation = useDeleteRouteOverride();

  const [technicianId, setTechnicianId] = useState(existing?.technicianId ?? "");
  const [notes, setNotes] = useState(existing?.notes ?? "");
  const [scheduledDate, setScheduledDate] = useState(existing?.scheduledDate ?? "");
  const [manualPriority, setManualPriority] = useState(existing?.manualPriority ?? false);

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: getGetRouteOverridesQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetOperationalRouteQueryKey() });
  };

  const handleSave = async () => {
    await setMutation.mutateAsync({
      clientId: item.clientId,
      data: {
        technicianId: technicianId || null,
        notes: notes || null,
        scheduledDate: scheduledDate || null,
        manualPriority: manualPriority || null,
      },
    });
    invalidate();
    toast({ title: "Roteiro atualizado", description: `${item.clientName} foi atualizado com sucesso.` });
    onClose();
  };

  const handleRemove = async () => {
    await deleteMutation.mutateAsync({ clientId: item.clientId });
    invalidate();
    toast({ title: "Override removido", description: `Configurações manuais de ${item.clientName} foram removidas.` });
    onClose();
  };

  const saving = setMutation.isPending || deleteMutation.isPending;

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="text-base">Editar Roteiro — {item.clientName}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {/* Technician override */}
          <div className="space-y-1.5">
            <Label className="text-xs font-medium flex items-center gap-1.5">
              <User size={12} /> Redistribuir para técnico
            </Label>
            <Select value={technicianId || "original"} onValueChange={(v) => setTechnicianId(v === "original" ? "" : v)}>
              <SelectTrigger className="h-8 text-sm">
                <SelectValue placeholder="Manter técnico atual" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="original">
                  <span className="text-muted-foreground">Manter: {item.technician}</span>
                </SelectItem>
                {technicians.filter((t) => !!t.id).map((t) => (
                  <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {technicianId && technicianId !== item.technician && (
              <p className="text-xs text-blue-600">Sera redistribuído de {item.technician} para {technicians.find(t=>t.id===technicianId)?.name ?? technicianId}</p>
            )}
          </div>

          {/* Scheduled date */}
          <div className="space-y-1.5">
            <Label className="text-xs font-medium flex items-center gap-1.5">
              <CalendarCheck size={12} /> Data agendada
            </Label>
            <Input
              type="date"
              value={scheduledDate}
              onChange={(e) => setScheduledDate(e.target.value)}
              className="h-8 text-sm"
            />
            <p className="text-xs text-muted-foreground">Registre quando está prevista a visita</p>
          </div>

          {/* Manual priority */}
          <div className="flex items-center justify-between border border-border rounded-lg px-3 py-2.5">
            <div className="flex items-center gap-2">
              <Star size={13} className={manualPriority ? "text-amber-500" : "text-muted-foreground"} />
              <div>
                <p className="text-sm font-medium">Prioridade manual</p>
                <p className="text-xs text-muted-foreground">Move para o topo do roteiro</p>
              </div>
            </div>
            <Switch checked={manualPriority} onCheckedChange={setManualPriority} />
          </div>

          {/* Notes */}
          <div className="space-y-1.5">
            <Label className="text-xs font-medium flex items-center gap-1.5">
              <StickyNote size={12} /> Observações para o técnico
            </Label>
            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ex: Contato: João (11) 9999-0000. Agendar pela manhã."
              className="text-sm resize-none h-20"
            />
          </div>
        </div>

        <DialogFooter className="gap-2 flex-wrap sm:flex-nowrap">
          {existing && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleRemove}
              disabled={saving}
              className="text-red-600 border-red-200 hover:bg-red-50 mr-auto"
            >
              <Trash2 size={12} className="mr-1" />
              Remover ajustes
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={onClose} disabled={saving}>Cancelar</Button>
          <Button size="sm" onClick={handleSave} disabled={saving}>
            {saving ? "Salvando..." : "Salvar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function RoteiroPage() {
  const { user } = useAuth();
  const [techFilter, setTechFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<OperationalRouteItem | null>(null);

  const canEdit = user?.role === "admin" || user?.role === "coordenador";

  const { data: filters } = useGetFilterOptions({
    query: { queryKey: getGetFilterOptionsQueryKey() },
  });

  const params = {
    technicianId: techFilter !== "all" ? techFilter : undefined,
  };

  const { data, isLoading } = useGetOperationalRoute(params, {
    query: { queryKey: getGetOperationalRouteQueryKey(params) },
  });

  const { data: overrides } = useGetRouteOverrides({
    query: { queryKey: getGetRouteOverridesQueryKey() },
  });

  // Apply overrides client-side: manual priority items go to top
  const sorted = [...(data ?? [])].sort((a, b) => {
    const aOverride = overrides?.[a.clientId];
    const bOverride = overrides?.[b.clientId];
    if (aOverride?.manualPriority && !bOverride?.manualPriority) return -1;
    if (!aOverride?.manualPriority && bOverride?.manualPriority) return 1;
    return 0;
  });

  const filtered = sorted.filter((item) =>
    !search ||
    item.clientName.toLowerCase().includes(search.toLowerCase()) ||
    (item.address ?? "").toLowerCase().includes(search.toLowerCase())
  );

  const editingOverride = editing ? overrides?.[editing.clientId] : undefined;

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">Roteiro Operacional</h1>
          <p className="text-sm text-muted-foreground">
            Lista de execução — urgentes primeiro · {filtered.length} clientes aguardando atendimento
          </p>
        </div>
        {canEdit && (
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground bg-muted/50 border border-border rounded-md px-2 py-1.5">
            <Pencil size={11} />
            <span>Clique em <strong>Editar</strong> para reagendar ou redistribuir</span>
          </div>
        )}
      </div>

      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Buscar cliente ou endereço..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-8 h-8 text-sm"
          />
        </div>
        <Select value={techFilter} onValueChange={setTechFilter}>
          <SelectTrigger className="w-44 h-8 text-xs">
            <SelectValue placeholder="Técnico" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos os técnicos</SelectItem>
            {(filters?.technicians ?? []).filter((t) => !!t.id).map((t) => (
              <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-16 rounded-lg" />)}
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <p className="font-medium text-green-700">Todos os clientes em dia</p>
          <p className="text-sm text-muted-foreground mt-1">Nenhuma ação necessária no momento.</p>
        </div>
      ) : (
        <div className="border border-border rounded-lg overflow-hidden">
          <div className="grid bg-muted/50 px-4 py-2 text-xs font-medium text-muted-foreground border-b border-border"
            style={{ gridTemplateColumns: canEdit ? "2rem 1fr 1fr 8rem 4rem 6rem 5rem" : "2rem 1fr 1fr 8rem 4rem 6rem" }}>
            <div>#</div>
            <div>Cliente</div>
            <div className="hidden md:block">Endereço</div>
            <div>Técnico</div>
            <div className="text-center">Dias</div>
            <div className="text-right">Status</div>
            {canEdit && <div className="text-right">Ação</div>}
          </div>

          <div className="divide-y divide-border">
            {filtered.map((item, idx) => {
              const override = overrides?.[item.clientId];
              const effectiveTech = override?.technicianId
                ? (filters?.technicians.find(t => t.id === override.technicianId)?.name ?? override.technicianId)
                : item.technician;

              return (
                <div
                  key={item.clientId}
                  className={`grid px-4 py-3 items-center text-sm hover:bg-muted/30 transition-colors ${override?.manualPriority ? "bg-amber-50/50 border-l-2 border-amber-400" : ""}`}
                  style={{ gridTemplateColumns: canEdit ? "2rem 1fr 1fr 8rem 4rem 6rem 5rem" : "2rem 1fr 1fr 8rem 4rem 6rem" }}
                >
                  <div>
                    <span className={`inline-flex items-center justify-center w-6 h-6 rounded text-xs font-bold ${override?.manualPriority ? "bg-amber-100 text-amber-700" : "bg-muted text-muted-foreground"}`}>
                      {override?.manualPriority ? <Star size={10} /> : idx + 1}
                    </span>
                  </div>

                  <div className="min-w-0 pr-2">
                    <p className="font-medium truncate">{item.clientName}</p>
                    {override?.scheduledDate && (
                      <p className="text-xs text-blue-600 mt-0.5">
                        Agendado: {new Date(override.scheduledDate + "T12:00:00").toLocaleDateString("pt-BR")}
                      </p>
                    )}
                    {override?.notes && (
                      <p className="text-xs text-muted-foreground mt-0.5 truncate italic">"{override.notes}"</p>
                    )}
                    <p className="text-xs text-muted-foreground md:hidden truncate">{item.address ?? ""}</p>
                  </div>

                  <div className="hidden md:flex items-center gap-1 text-xs text-muted-foreground min-w-0 pr-2">
                    <MapPin size={10} className="flex-shrink-0" />
                    <span className="truncate">{item.address ?? "—"}</span>
                  </div>

                  <div className="flex items-center gap-1 text-xs min-w-0 pr-2">
                    <User size={10} className="flex-shrink-0 text-muted-foreground" />
                    <span className={`truncate ${override?.technicianId ? "text-blue-600 font-medium" : "text-muted-foreground"}`}>
                      {effectiveTech}
                    </span>
                  </div>

                  <div className="text-center">
                    <span className="font-bold text-sm">
                      {item.daysWithoutMaintenance === 999 ? "—" : item.daysWithoutMaintenance}
                    </span>
                  </div>

                  <div className="flex justify-end">
                    <StatusBadge status={item.status} />
                  </div>

                  {canEdit && (
                    <div className="flex justify-end">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2 text-xs"
                        onClick={() => setEditing(item)}
                      >
                        <Pencil size={11} className="mr-1" />
                        Editar
                      </Button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {!isLoading && (
        <p className="text-xs text-muted-foreground">
          {filtered.length} cliente{filtered.length !== 1 ? "s" : ""} no roteiro
          {overrides && Object.keys(overrides).length > 0 && (
            <span className="ml-2 text-blue-600">· {Object.keys(overrides).length} com ajuste manual</span>
          )}
        </p>
      )}

      {editing && (
        <EditModal
          item={editing}
          existing={editingOverride}
          technicians={filters?.technicians ?? []}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}
