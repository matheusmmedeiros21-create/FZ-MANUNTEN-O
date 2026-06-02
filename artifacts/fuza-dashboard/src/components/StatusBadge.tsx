import { cn } from "@/lib/utils";

type Status = "Em Dia" | "Atenção" | "Atrasado" | "Urgente" | string;

const statusConfig: Record<string, { label: string; className: string }> = {
  "Em Dia": { label: "Em Dia", className: "bg-green-100 text-green-800 border-green-200" },
  "Atenção": { label: "Atenção", className: "bg-amber-100 text-amber-800 border-amber-200" },
  "Atrasado": { label: "Atrasado", className: "bg-orange-100 text-orange-800 border-orange-200" },
  "Urgente": { label: "Urgente", className: "bg-red-100 text-red-800 border-red-200" },
  "Concluída": { label: "Concluída", className: "bg-green-100 text-green-800 border-green-200" },
  "Não Finalizada": { label: "Não Finalizada", className: "bg-amber-100 text-amber-800 border-amber-200" },
  "Realizado": { label: "Realizado", className: "bg-green-100 text-green-800 border-green-200" },
  "Em Andamento": { label: "Em Andamento", className: "bg-blue-100 text-blue-800 border-blue-200" },
  "Não Realizado": { label: "Não Realizado", className: "bg-red-100 text-red-800 border-red-200" },
  "Futuro": { label: "Futuro", className: "bg-gray-100 text-gray-500 border-gray-200" },
};

interface StatusBadgeProps {
  status: Status;
  className?: string;
}

export function StatusBadge({ status, className }: StatusBadgeProps) {
  const config = statusConfig[status] ?? { label: status, className: "bg-gray-100 text-gray-700 border-gray-200" };
  return (
    <span
      className={cn(
        "inline-flex items-center px-2 py-0.5 rounded text-xs font-medium border",
        config.className,
        className
      )}
    >
      {config.label}
    </span>
  );
}

export function statusDotColor(status: Status): string {
  const map: Record<string, string> = {
    "Em Dia": "#16a34a",
    "Atenção": "#d97706",
    "Atrasado": "#ea580c",
    "Urgente": "#dc2626",
  };
  return map[status] ?? "#6b7280";
}
