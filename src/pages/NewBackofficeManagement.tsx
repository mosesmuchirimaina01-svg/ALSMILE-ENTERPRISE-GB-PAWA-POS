import React, { useState, useEffect } from "react";
import { Helmet } from "react-helmet-async";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { ChevronLeft } from "lucide-react";

// Components
import ComprehensiveUserManagement from "@/components/admin/ComprehensiveUserManagement";
import { CompanyHeader } from "@/components/shared/CompanyHeader";
import { EnhancedStockAdjustments } from "@/components/admin/EnhancedStockAdjustments";
import { CustomerSupplierModule } from "@/components/backoffice/CustomerSupplierModule";
import SupplierPurchaseModule from "@/components/supplier/SupplierPurchaseModule";
import { MpesaCenter } from "@/components/backoffice/MpesaCenter";
import { LoyaltyProgramme } from "@/components/backoffice/LoyaltyProgramme";
import { UserAccountSettings } from "@/components/backoffice/UserAccountSettings";
import UtilitiesModule from "@/components/utilities/UtilitiesModule";
import PLStocksModule from "@/components/plstocks/PLStocksModule";
import AccountLedgerModule from "@/components/ledger/AccountLedgerModule";
import HRPayrollModule from "@/components/hr/HRPayrollModule";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { useSubscriptionGuard } from "@/hooks/useSubscriptionGuard";
import { SubscriptionExpiredScreen } from "@/components/shared/SubscriptionExpiredScreen";

// Sub-modules
import { BackofficeCatalogueModule } from "@/components/backoffice/BackofficeCatalogueModule";
import { BackofficeSalesReportsModule } from "@/components/backoffice/BackofficeSalesReportsModule";
import { BackofficeReceiptsModule } from "@/components/backoffice/BackofficeReceiptsModule";
import MonthCloseManagement from "@/components/admin/MonthCloseManagement";

const NewBackofficeManagement: React.FC = () => {
  const { profile, signOut, selectedCompany } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const subscription = useSubscriptionGuard();
  const [activeTab, setActiveTab] = useState("plstocks");
  const [moduleSettings, setModuleSettings] = useState<Record<string, boolean>>({});
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const [tabAccess, setTabAccess] = useState<Record<string, boolean> | null>(null);
  const [tabAccessLoaded, setTabAccessLoaded] = useState(false);

  // Load per-user tab access permissions
  useEffect(() => {
    const loadTabAccess = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { setTabAccessLoaded(true); return; }

      // Admins get all tabs
      const { data: roleRows } = await supabase
        .from('user_roles').select('role').eq('user_id', user.id);
      const roles = (roleRows || []).map(r => r.role);
      const isSuper = roles.some(r => ['super_admin', 'owner', 'admin'].includes(r));
      if (isSuper) { setTabAccess(null); setTabAccessLoaded(true); return; }

      const { data } = await supabase
        .from('user_permissions')
        .select('permission_key, enabled')
        .eq('user_id', user.id)
        .like('permission_key', 'tab.%');

      if (!data || data.length === 0) { setTabAccess(null); setTabAccessLoaded(true); return; }
      const map: Record<string, boolean> = {};
      data.forEach(d => { map[d.permission_key.replace('tab.', '')] = d.enabled; });
      setTabAccess(map);
      setTabAccessLoaded(true);
    };
    loadTabAccess();
  }, [profile?.user_id]);

  // Load company module settings
  useEffect(() => {
    if (!selectedCompany?.id) return;

    const loadSettings = async () => {
      const { data } = await supabase
        .from("company_settings")
        .select("settings")
        .eq("company_id", selectedCompany.id)
        .maybeSingle();

      if (data?.settings) {
        const modules = (data.settings as any)?.modules || {};
        setModuleSettings(modules);
      }
      setSettingsLoaded(true);
    };
    loadSettings();
  }, [selectedCompany?.id]);

  useEffect(() => {
    if (!selectedCompany?.id) return;

    const productsChannel = supabase
      .channel('products-sync')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'products', filter: `company_id=eq.${selectedCompany.id}` }, () => { window.dispatchEvent(new CustomEvent('products-updated')); })
      .subscribe();

    const salesChannel = supabase
      .channel('sales-sync')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'sales', filter: `company_id=eq.${selectedCompany.id}` }, () => { window.dispatchEvent(new CustomEvent('sales-updated')); })
      .subscribe();

    return () => {
      supabase.removeChannel(productsChannel);
      supabase.removeChannel(salesChannel);
    };
  }, [selectedCompany?.id]);

  const handleExit = async () => {
    sessionStorage.removeItem('backoffice_logged_in');
    sessionStorage.removeItem('cashier_logged_in');
    await signOut();
    toast({ title: "SESSION ENDED", description: "Please log in again to continue." });
    navigate('/auth');
  };

  const adminSubTabs = [
    { id: "users", label: "USERS" },
    { id: "utilities", label: "UTILITIES" },
    { id: "month-close", label: "MONTH CLOSE" },
  ];

  const [adminSubTab, setAdminSubTab] = useState("users");

  const allModules = [
    { id: "admin", label: "ADMIN", component: null },
    { id: "catalogue", label: "CATALOGUE", component: BackofficeCatalogueModule },
    { id: "plstocks", label: "PL STOCKS", component: PLStocksModule },
    { id: "adjustments", label: "ADJUSTMENTS", component: EnhancedStockAdjustments },
    { id: "suppliers", label: "SUPPLIER & PURCHASE", component: SupplierPurchaseModule },
    { id: "sales-reports", label: "SALES & REPORTS", component: BackofficeSalesReportsModule },
    { id: "receipts", label: "RECEIPTS", component: BackofficeReceiptsModule },
    { id: "account-ledger", label: "ACCOUNT LEDGER", component: AccountLedgerModule },
    { id: "hr-payroll", label: "HRS BS VIEW", component: HRPayrollModule },
    { id: "mpesa", label: "M-PESA CENTER", component: MpesaCenter },
    { id: "loyalty", label: "LOYALTY", component: LoyaltyProgramme },
    { id: "my-account", label: "MY ACCOUNT", component: UserAccountSettings },
  ];

  // Filter modules based on company settings AND per-user tab access
  const backofficeModules = allModules.filter((mod) => {
    if (settingsLoaded && moduleSettings[mod.id] === false) return false;
    if (tabAccessLoaded && tabAccess && tabAccess[mod.id] === false) return false;
    return true;
  });

  // If active tab is hidden, switch to first available
  useEffect(() => {
    if (settingsLoaded && backofficeModules.length > 0) {
      const isVisible = backofficeModules.some((m) => m.id === activeTab);
      if (!isVisible) {
        setActiveTab(backofficeModules[0].id);
      }
    }
  }, [settingsLoaded, moduleSettings, tabAccessLoaded, tabAccess]);

  const getAdminComponent = () => {
    switch (adminSubTab) {
      case 'users': return ComprehensiveUserManagement;
      case 'utilities': return UtilitiesModule;
      case 'month-close': return MonthCloseManagement;
      default: return ComprehensiveUserManagement;
    }
  };

  const mainModule = backofficeModules.find(module => module.id === activeTab);
  const AdminComponent = getAdminComponent();
  const ActiveComponent: React.FC<any> = activeTab === 'admin' ? AdminComponent : (mainModule?.component || PLStocksModule);

  // Subscription expiry guard
  if (!subscription.loading && subscription.isExpired) {
    return <SubscriptionExpiredScreen />;
  }

  if (!selectedCompany) {
    return (
      <div className="h-screen bg-background flex items-center justify-center p-4">
        <div className="max-w-md w-full border rounded-lg p-6 text-center space-y-4 bg-card">
          <h2 className="text-lg font-bold uppercase">No Company Selected</h2>
          <p className="text-sm text-muted-foreground">
            Back Office and Account Ledger require a connected company to load real tenant data.
          </p>
          <div className="flex items-center justify-center gap-2">
            <Button variant="outline" onClick={() => navigate('/')}>Go to Main Menu</Button>
            <Button onClick={() => navigate('/connection')}>Connect Company</Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen bg-background flex flex-col overflow-hidden">
      <Helmet>
        <title>GB PAWA POS - BACKOFFICE</title>
        <meta name="description" content="GB PAWA POS Backoffice Management System" />
      </Helmet>

      <div className="fixed top-4 right-4 z-50">
        <Button variant="destructive" size="sm" onClick={handleExit} className="uppercase font-semibold text-xs shadow-lg">
          EXIT
        </Button>
      </div>

      <header className="shrink-0">
        <CompanyHeader title="GB PAWA POS - BACKOFFICE" />
      </header>

      <div className="bg-emerald-700 text-white shrink-0">
        <ScrollArea className="w-full whitespace-nowrap">
          <div className="p-1 flex gap-1 items-center">
            <Button size="sm" variant="ghost" onClick={() => navigate('/')} className="shrink-0 text-white hover:bg-emerald-600">
              <ChevronLeft className="h-4 w-4" />
            </Button>
            {backofficeModules.map((module) => {
              const isActive = activeTab === module.id;
              const isDestructive = ['adjustments'].includes(module.id);
              return (
                <Button
                  key={module.id}
                  size="sm"
                  variant="ghost"
                  onClick={() => setActiveTab(module.id)}
                  className={`uppercase font-semibold text-xs shrink-0 ${
                    isActive 
                      ? isDestructive
                        ? "bg-red-600 text-white hover:bg-red-600"
                        : "bg-white text-emerald-700 hover:bg-white"
                      : "text-white hover:bg-emerald-600"
                  }`}
                >
                  {module.label}
                </Button>
              );
            })}
          </div>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </div>

      {/* Admin sub-tabs bar */}
      {activeTab === 'admin' && (
        <div className="bg-muted border-b shrink-0">
          <div className="p-1 flex gap-1 items-center">
            {adminSubTabs.map((tab) => (
              <Button
                key={tab.id}
                size="sm"
                variant={adminSubTab === tab.id ? "default" : "ghost"}
                onClick={() => setAdminSubTab(tab.id)}
                className="uppercase font-semibold text-xs"
              >
                {tab.label}
              </Button>
            ))}
          </div>
        </div>
      )}

      <div className="flex-1 overflow-hidden">
        <div className="h-full p-2 overflow-auto">
          <ActiveComponent />
        </div>
      </div>
    </div>
  );
};

export default NewBackofficeManagement;
