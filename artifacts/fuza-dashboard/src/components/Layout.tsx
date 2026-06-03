import { Link, useLocation } from "wouter";
import {
  LayoutDashboard, AlertTriangle, Route, Users, Building2,
  Calendar, BarChart3, AlertOctagon, Map, Upload, LogOut, Menu, RefreshCw
} from "lucide-react";
import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useQueryClient } from "@tanstack/react-query";
import { useGetMaintenanceAlerts } from "@workspace/api-client-react";
import {
  getGetMaintenanceAlertsQueryKey,
  getGetMaintenanceSummaryQueryKey,
  getGetClientsQueryKey,
} from "@workspace/api-client-react";
import { cn } from "@/lib/utils";

const navItems = [
  { path: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { path: "/alertas", label: "Alertas", icon: AlertTriangle },
  { path: "/roteiro", label: "Roteiro", icon: Route },
  { path: "/tecnicos", label: "Técnicos", icon: Users },
  { path: "/clientes", label: "Clientes", icon: Building2 },
  { path: "/calendario", label: "Calendário", icon: Calendar },
  { path: "/planejamento", label: "Planejamento", icon: BarChart3 },
  { path: "/criticos", label: "Críticos", icon: AlertOctagon },
  { path: "/mapa", label: "Mapa", icon: Map },
];

const adminItems = [
  { path: "/upload", label: "Importar", icon: Upload },
];

interface LayoutProps {
  children: React.ReactNode;
}

export function Layout({ children }: LayoutProps) {
  const { user, logout } = useAuth();
  const [location] = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const queryClient = useQueryClient();

  const { data: alerts } = useGetMaintenanceAlerts({
    query: { queryKey: getGetMaintenanceAlertsQueryKey(), refetchInterval: 60000 },
  });

  const totalAlerts = (alerts?.totalUrgentes ?? 0) + (alerts?.totalAtrasados ?? 0);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await fetch("/api/upload/refresh", { method: "POST", credentials: "include" });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: getGetMaintenanceSummaryQueryKey() }),
        queryClient.invalidateQueries({ queryKey: getGetMaintenanceAlertsQueryKey() }),
        queryClient.invalidateQueries({ queryKey: getGetClientsQueryKey() }),
      ]);
    } finally {
      setRefreshing(false);
    }
  };

  const allItems = [
    ...navItems,
    ...(user?.role === "admin" ? adminItems : []),
  ];

  const Sidebar = () => (
    <nav className="flex flex-col h-full bg-sidebar text-sidebar-foreground">
      <div className="p-4 border-b border-sidebar-border">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded bg-sidebar-primary/20 flex items-center justify-center">
            <span className="text-sidebar-primary font-bold text-sm">F</span>
          </div>
          <div>
            <p className="font-semibold text-sm leading-none">Fuza</p>
            <p className="text-xs text-sidebar-foreground/60 mt-0.5">Manutenções</p>
          </div>
        </div>
      </div>

      <div className="flex-1 p-2 overflow-y-auto">
        <ul className="space-y-0.5">
          {allItems.map((item) => {
            const isActive = location === item.path || (item.path !== "/dashboard" && location.startsWith(item.path));
            const Icon = item.icon;
            const isAlerts = item.path === "/alertas";
            return (
              <li key={item.path}>
                <Link
                  href={item.path}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    "flex items-center gap-3 px-3 py-2 rounded-md text-sm transition-colors",
                    isActive
                      ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium"
                      : "text-sidebar-foreground/70 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
                  )}
                  data-testid={`nav-${item.path.slice(1)}`}
                >
                  <Icon size={16} />
                  <span className="flex-1">{item.label}</span>
                  {isAlerts && totalAlerts > 0 && (
                    <span className="bg-red-500 text-white text-xs rounded-full min-w-[18px] h-[18px] flex items-center justify-center px-1 font-medium">
                      {totalAlerts}
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="p-3 border-t border-sidebar-border">
        <div className="flex items-center gap-2 px-2 mb-2">
          <div className="w-7 h-7 rounded-full bg-sidebar-accent flex items-center justify-center text-xs font-bold">
            {user?.name.charAt(0).toUpperCase()}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-medium truncate">{user?.name}</p>
            <p className="text-xs text-sidebar-foreground/50 capitalize">{user?.role}</p>
          </div>
        </div>
        <button
          onClick={logout}
          className="flex items-center gap-2 w-full px-3 py-2 text-sm text-sidebar-foreground/70 hover:text-sidebar-foreground hover:bg-sidebar-accent/50 rounded-md transition-colors"
          data-testid="button-logout"
        >
          <LogOut size={14} />
          <span>Sair</span>
        </button>
      </div>
    </nav>
  );

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      {/* Desktop sidebar */}
      <aside className="hidden md:flex w-56 flex-shrink-0 border-r border-border">
        <div className="w-full">
          <Sidebar />
        </div>
      </aside>

      {/* Mobile overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={() => setMobileOpen(false)} />
          <aside className="absolute left-0 top-0 bottom-0 w-56 z-50">
            <Sidebar />
          </aside>
        </div>
      )}

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top header (desktop + mobile) */}
        <header className="flex items-center justify-between px-4 py-2 border-b border-border bg-background">
          <div className="flex items-center gap-2">
            <button onClick={() => setMobileOpen(true)} className="md:hidden p-1 rounded hover:bg-muted">
              <Menu size={20} />
            </button>
            <span className="md:hidden font-semibold text-sm ml-1">Fuza</span>
          </div>
          <button
            onClick={handleRefresh}
            disabled={refreshing}
            className={cn(
              "flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors border",
              refreshing
                ? "text-muted-foreground border-border cursor-wait"
                : "text-primary border-primary/30 hover:bg-primary/5"
            )}
            title="Recarregar dados do arquivo Excel"
          >
            <RefreshCw size={13} className={refreshing ? "animate-spin" : ""} />
            {refreshing ? "Atualizando..." : "Atualizar dados"}
          </button>
        </header>

        <main className="flex-1 overflow-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
