import { Helmet } from "react-helmet-async";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { useEffect, useState } from "react";
import { ShoppingCart, Building, Settings, Database, LogOut, Shield } from "lucide-react";
import { SystemPasswordDialog } from "@/components/SystemPasswordDialog";
import { CompanyHeader } from "@/components/shared/CompanyHeader";
import { ConnectionPrompt } from "@/components/connection/ConnectionPrompt";
import { ModuleLoginDialog } from "@/components/connection/ModuleLoginDialog";
import { useToast } from "@/hooks/use-toast";

const Index = () => {
  const { user, profile, loading, signOut, selectedCompany } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [showConnectionPrompt, setShowConnectionPrompt] = useState(false);
  const [showModuleLogin, setShowModuleLogin] = useState(false);
  const [showSystemDialog, setShowSystemDialog] = useState(false);
  const [selectedModule, setSelectedModule] = useState('');
  const [pendingRoute, setPendingRoute] = useState<string>('');

  // Determine which tabs to show based on user role
  const userRole = profile?.role;
  const isSuperAdmin = userRole === 'super_admin';
  const isAdmin = userRole === 'admin';
  const isManager = userRole === 'manager';
  const isSupervisor = userRole === 'supervisor';
  const isCashier = userRole === 'cashier';

  // Tabs visibility based on role
  const canSeeCashier = isSuperAdmin || isAdmin || isCashier;
  const canSeeBackoffice = isSuperAdmin || isAdmin || isManager || isSupervisor;
  const canSeePOSControl = isSuperAdmin;
  const canSeeConnection = isSuperAdmin || isAdmin;

  const handleExit = async () => {
    sessionStorage.removeItem('cashier_logged_in');
    sessionStorage.removeItem('backoffice_logged_in');
    await signOut();
    toast({
      title: "SESSION ENDED",
      description: "Please log in again to continue.",
    });
    navigate('/auth');
  };

  useEffect(() => {
    if (!loading && user && !selectedCompany) {
      setShowConnectionPrompt(true);
    }
  }, [user, loading, selectedCompany]);

  const handleConnectionSuccess = () => {
    setShowConnectionPrompt(false);
  };

  const handleTabClick = (route: string, moduleName: string) => {
    if (!selectedCompany) {
      setShowConnectionPrompt(true);
      return;
    }

    if (route === '/system' || route === '/connection') {
      setShowSystemDialog(true);
      setPendingRoute(route);
      return;
    }

    const isModuleLoggedIn = sessionStorage.getItem(`${moduleName.toLowerCase()}_logged_in`) === 'true';
    
    if (isModuleLoggedIn) {
      navigate(route);
    } else {
      setSelectedModule(moduleName);
      setPendingRoute(route);
      setShowModuleLogin(true);
    }
  };

  const handleModuleLoginSuccess = () => {
    setShowModuleLogin(false);
    navigate(pendingRoute);
  };

  const handleSystemSuccess = () => {
    setShowSystemDialog(false);
    navigate(pendingRoute);
  };

  useEffect(() => {
    if (!loading && !user) {
      navigate('/auth');
    }
  }, [user, loading, navigate]);

  if (showConnectionPrompt) {
    return <ConnectionPrompt onConnectionSuccess={handleConnectionSuccess} />;
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center space-y-4">
          <div className="w-12 h-12 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
          <h2 className="text-lg font-semibold uppercase">Loading...</h2>
        </div>
      </div>
    );
  }

  if (!user || !profile) {
    return null;
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Helmet>
        <title>GB PAWA POS – Point of Sale System</title>
        <meta name="description" content="GB PAWA POS - Professional Point of Sale System" />
        <link rel="canonical" href={typeof window !== 'undefined' ? window.location.href : '/'} />
      </Helmet>

      {/* Fixed Exit Button at Top Right */}
      <div className="fixed top-4 right-4 z-50">
        <Button 
          variant="destructive" 
          onClick={handleExit}
          className="uppercase font-semibold text-xs shadow-lg"
        >
          <LogOut className="h-4 w-4 mr-2" />
          EXIT
        </Button>
      </div>

      <CompanyHeader title="GB PAWA POS - MAIN MENU" />

      <div className="flex-1 flex items-center justify-center p-4">
        <div className="text-center space-y-8 max-w-4xl">
          {/* Brand */}
          <div className="space-y-2">
            <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-primary/10 mb-4">
              <Shield className="h-10 w-10 text-primary" />
            </div>
            <h1 className="text-3xl md:text-4xl font-bold tracking-tight">
              GB PAWA POS
            </h1>
            <p className="text-xs text-muted-foreground uppercase tracking-widest">
              Powered by ALSMILES SYSTEMS
            </p>
            {selectedCompany && (
              <p className="text-sm text-muted-foreground mt-2">
                Connected to <span className="font-semibold text-primary">{selectedCompany.name}</span>
              </p>
            )}
          </div>
          
          {/* Navigation Modules */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 max-w-2xl mx-auto">
            {canSeeCashier && (
              <Button 
                variant="outline"
                className="h-28 flex flex-col items-center justify-center gap-2 bg-card hover:bg-primary hover:text-primary-foreground transition-all border-2" 
                onClick={() => handleTabClick('/cashier', 'Cashier')}
                disabled={!selectedCompany}
              >
                <ShoppingCart className="h-8 w-8" />
                <span className="text-sm font-semibold uppercase">Cashier</span>
              </Button>
            )}

            {canSeeBackoffice && (
              <Button 
                variant="outline"
                className="h-28 flex flex-col items-center justify-center gap-2 bg-card hover:bg-primary hover:text-primary-foreground transition-all border-2" 
                onClick={() => handleTabClick('/backoffice', 'Backoffice')}
                disabled={!selectedCompany}
              >
                <Building className="h-8 w-8" />
                <span className="text-sm font-semibold uppercase">Backoffice</span>
              </Button>
            )}
            
            {canSeePOSControl && (
              <Button 
                variant="outline"
                className="h-28 flex flex-col items-center justify-center gap-2 bg-card hover:bg-primary hover:text-primary-foreground transition-all border-2" 
                onClick={() => handleTabClick('/system', 'System')}
              >
                <Settings className="h-8 w-8" />
                <span className="text-sm font-semibold uppercase">POS Control</span>
              </Button>
            )}

            {canSeeConnection && (
              <Button 
                variant="outline"
                className="h-28 flex flex-col items-center justify-center gap-2 bg-card hover:bg-primary hover:text-primary-foreground transition-all border-2" 
                onClick={() => handleTabClick('/connection', 'Connection')}
              >
                <Database className="h-8 w-8" />
                <span className="text-sm font-semibold uppercase">Connection</span>
              </Button>
            )}
          </div>
          
          {!selectedCompany && (
            <div className="mt-4 p-4 bg-muted border rounded-lg max-w-md mx-auto">
              <p className="text-sm text-muted-foreground">
                Please login and select a company to access modules.
              </p>
            </div>
          )}
        </div>
      </div>

      <ModuleLoginDialog
        open={showModuleLogin}
        onOpenChange={setShowModuleLogin}
        moduleName={selectedModule}
        onSuccess={handleModuleLoginSuccess}
      />

      <SystemPasswordDialog
        open={showSystemDialog}
        onOpenChange={setShowSystemDialog}
        onSuccess={handleSystemSuccess}
        action="access system management"
      />
    </div>
  );
};

export default Index;
