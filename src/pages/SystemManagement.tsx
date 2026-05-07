import React, { useState } from "react";
import { Helmet } from "react-helmet-async";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { 
  ArrowLeft, Building, Settings, LayoutDashboard, Users, 
  FileText, Megaphone, Shield, CheckCircle, Cog, Landmark,
  LayoutGrid, BarChart3, Smartphone
} from "lucide-react";

// System components
import { EnhancedPOSControlDashboard } from "@/components/system/EnhancedPOSControlDashboard";
import { EnhancedCompanyManagement } from "@/components/system/EnhancedCompanyManagement";
import { UserOversight } from "@/components/system/UserOversight";
import { AuditLogs } from "@/components/system/AuditLogs";
import { AnnouncementCenter } from "@/components/system/AnnouncementCenter";
import { GlobalSettings } from "@/components/system/GlobalSettings";
import { WorkflowApprovals } from "@/components/system/WorkflowApprovals";
import { SuperAdminSetup } from "@/components/system/SuperAdminSetup";
import { KRAIntegration } from "@/components/system/KRAIntegration";
import { ModuleAccessControl } from "@/components/system/ModuleAccessControl";
import { SystemRolesPermissions } from "@/components/system/SystemRolesPermissions";
import { SystemAnalytics } from "@/components/system/SystemAnalytics";
import { MpesaModemSettings } from "@/components/system/MpesaModemSettings";
import { SuperUsersManagement } from "@/components/system/SuperUsersManagement";

const SystemManagement: React.FC = () => {
  const [activeTab, setActiveTab] = useState("modules");
  const navigate = useNavigate();

  const tabs = [
    { id: "modules", label: "MODULE ACCESS", icon: LayoutGrid },
    { id: "dashboard", label: "DASHBOARD", icon: LayoutDashboard },
    { id: "companies", label: "COMPANIES", icon: Building },
    { id: "users", label: "USERS", icon: Users },
    { id: "roles", label: "ROLES", icon: Shield },
    { id: "analytics", label: "ANALYTICS", icon: BarChart3 },
    { id: "audit", label: "AUDIT LOGS", icon: FileText },
    { id: "settings", label: "SETTINGS", icon: Settings },
    { id: "super-admin", label: "SUPER ADMIN", icon: Shield },
    { id: "kra", label: "KRA INTEGRATION", icon: Landmark },
    { id: "mpesa-modem", label: "M-PESA MODEM", icon: Smartphone },
  ];

  return (
    <div className="h-screen bg-background flex flex-col overflow-hidden">
      <Helmet>
        <title>GB POS OWNER CONTROL CENTER</title>
        <meta name="description" content="GB POS Owner Control Center - System Provider Dashboard" />
      </Helmet>

      {/* Header */}
      <header className="bg-gradient-to-r from-purple-600 to-indigo-600 text-white border-b p-2 shrink-0">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-sm font-bold flex items-center gap-2 uppercase">
              🧭 GB POS OWNER CONTROL CENTER
            </h1>
            <p className="text-[10px] text-white/80 uppercase">
              SYSTEM PROVIDER DASHBOARD • {new Date().toLocaleDateString()}
            </p>
          </div>
          <div className="flex gap-1">
            <Button size="sm" variant="secondary" asChild className="h-7 text-xs uppercase">
              <Link to="/">
                <ArrowLeft className="h-3 w-3 mr-1" />
                HOME
              </Link>
            </Button>
            <Button size="sm" variant="destructive" onClick={() => navigate('/')} className="h-7 text-xs uppercase">
              EXIT
            </Button>
          </div>
        </div>
      </header>

      {/* Tab Navigation - Scrollable */}
      <div className="border-b bg-muted/50 shrink-0">
        <ScrollArea className="w-full whitespace-nowrap">
          <div className="flex p-1 gap-1">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              return (
                <Button
                  key={tab.id}
                  size="sm"
                  variant={activeTab === tab.id ? "default" : "ghost"}
                  onClick={() => setActiveTab(tab.id)}
                  className={`h-8 text-[10px] font-semibold uppercase shrink-0 gap-1 ${
                    activeTab === tab.id ? "" : "text-muted-foreground"
                  }`}
                >
                  <Icon className="h-3 w-3" />
                  {tab.label}
                </Button>
              );
            })}
          </div>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-auto p-3">
        {activeTab === "dashboard" && <EnhancedPOSControlDashboard />}
        {activeTab === "companies" && <EnhancedCompanyManagement />}
        {activeTab === "users" && <UserOversight />}
        {activeTab === "modules" && <ModuleAccessControl />}
        {activeTab === "roles" && <SystemRolesPermissions />}
        {activeTab === "analytics" && <SystemAnalytics />}
        {activeTab === "audit" && <AuditLogs />}
        {activeTab === "settings" && <GlobalSettings />}
        {activeTab === "super-admin" && (
          <div className="space-y-4">
            <SuperUsersManagement />
            <div className="max-w-2xl">
              <SuperAdminSetup />
            </div>
          </div>
        )}
        {activeTab === "kra" && <KRAIntegration />}
        {activeTab === "mpesa-modem" && <MpesaModemSettings />}
      </div>
    </div>
  );
};

export default SystemManagement;