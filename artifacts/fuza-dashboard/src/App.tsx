import { Switch, Route, Router as WouterRouter, Redirect, useLocation } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import { Layout } from "@/components/Layout";
import LoginPage from "@/pages/login";
import DashboardPage from "@/pages/dashboard";
import AlertasPage from "@/pages/alertas";
import RoteiroPage from "@/pages/roteiro";
import TecnicosPage from "@/pages/tecnicos";
import ClientesPage from "@/pages/clientes";
import CalendarioPage from "@/pages/calendario";
import PlanejamentoPage from "@/pages/planejamento";
import CriticosPage from "@/pages/criticos";
import MapaPage from "@/pages/mapa";
import UploadPage from "@/pages/upload";
import NotFound from "@/pages/not-found";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: (failureCount, error: unknown) => {
        const status = (error as { status?: number })?.status;
        if (status === 401 || status === 403) return false;
        return failureCount < 2;
      },
    },
  },
});

function ProtectedRoute({ children, adminOnly = false }: { children: React.ReactNode; adminOnly?: boolean }) {
  const { user, isLoading } = useAuth();
  const [location] = useLocation();

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center bg-background">
        <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!user) return <Redirect to="/login" />;
  if (adminOnly && user.role !== "admin") return <Redirect to="/dashboard" />;

  return <Layout>{children}</Layout>;
}

function PublicRoute({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center bg-background">
        <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (user) return <Redirect to="/dashboard" />;
  return <>{children}</>;
}

function Router() {
  return (
    <Switch>
      <Route path="/login">
        <PublicRoute><LoginPage /></PublicRoute>
      </Route>

      <Route path="/" component={() => <Redirect to="/dashboard" />} />

      <Route path="/dashboard">
        <ProtectedRoute><DashboardPage /></ProtectedRoute>
      </Route>
      <Route path="/alertas">
        <ProtectedRoute><AlertasPage /></ProtectedRoute>
      </Route>
      <Route path="/roteiro">
        <ProtectedRoute><RoteiroPage /></ProtectedRoute>
      </Route>
      <Route path="/tecnicos">
        <ProtectedRoute><TecnicosPage /></ProtectedRoute>
      </Route>
      <Route path="/clientes">
        <ProtectedRoute><ClientesPage /></ProtectedRoute>
      </Route>
      <Route path="/calendario">
        <ProtectedRoute><CalendarioPage /></ProtectedRoute>
      </Route>
      <Route path="/planejamento">
        <ProtectedRoute><PlanejamentoPage /></ProtectedRoute>
      </Route>
      <Route path="/criticos">
        <ProtectedRoute><CriticosPage /></ProtectedRoute>
      </Route>
      <Route path="/mapa">
        <ProtectedRoute><MapaPage /></ProtectedRoute>
      </Route>
      <Route path="/upload">
        <ProtectedRoute adminOnly><UploadPage /></ProtectedRoute>
      </Route>

      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <AuthProvider>
            <Router />
          </AuthProvider>
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
