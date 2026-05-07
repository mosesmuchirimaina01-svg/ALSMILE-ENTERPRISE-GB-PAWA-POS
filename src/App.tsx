import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { HelmetProvider } from "react-helmet-async";
import { AuthProvider } from "@/contexts/AuthContext";
import Index from "./pages/Index";
import NotFound from "./pages/NotFound";
import Auth from "./pages/Auth";
import CashierDashboard from "./pages/CashierDashboard";
import NewCashierDashboard from "./pages/NewCashierDashboard";
import AdminDashboard from "./pages/AdminDashboard";
import NewAdminDashboard from "./pages/NewAdminDashboard";
import NewBackofficeManagement from "./pages/NewBackofficeManagement";
import SystemManagement from "./pages/SystemManagement";
import ConnectionManagement from "./pages/ConnectionManagement";
import AdminModule from "./pages/AdminModule";
import PWAInstallPrompt from "@/components/PWAInstallPrompt";
import RouteGuard from "@/components/auth/RouteGuard";

const queryClient = new QueryClient();

const App = () => (
  <HelmetProvider>
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <TooltipProvider>
          <Toaster />
          <Sonner />
          <BrowserRouter>
            <PWAInstallPrompt />
            <Routes>
              <Route path="/" element={<Index />} />
              <Route path="/auth" element={<Auth />} />
              <Route
                path="/cashier"
                element={
                  <RouteGuard
                    moduleKey="cashier"
                    allowedRoles={['super_admin', 'admin', 'cashier', 'supervisor', 'manager']}
                  >
                    <NewCashierDashboard />
                  </RouteGuard>
                }
              />
              <Route
                path="/admin"
                element={
                  <RouteGuard allowedRoles={['super_admin', 'admin']}>
                    <NewAdminDashboard />
                  </RouteGuard>
                }
              />
              <Route
                path="/backoffice"
                element={
                  <RouteGuard
                    moduleKey="backoffice"
                    allowedRoles={['super_admin', 'admin', 'manager', 'supervisor', 'accountant', 'storekeeper', 'hr_manager']}
                  >
                    <NewBackofficeManagement />
                  </RouteGuard>
                }
              />
              <Route
                path="/system"
                element={
                  <RouteGuard allowedRoles={['super_admin']}>
                    <SystemManagement />
                  </RouteGuard>
                }
              />
              <Route
                path="/connection"
                element={
                  <RouteGuard allowedRoles={['super_admin', 'admin']}>
                    <ConnectionManagement />
                  </RouteGuard>
                }
              />
              <Route
                path="/admin/:module"
                element={
                  <RouteGuard allowedRoles={['super_admin', 'admin']}>
                    <AdminModule />
                  </RouteGuard>
                }
              />
              {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
              <Route path="*" element={<NotFound />} />
            </Routes>
          </BrowserRouter>
        </TooltipProvider>
      </AuthProvider>
    </QueryClientProvider>
  </HelmetProvider>
);

export default App;
