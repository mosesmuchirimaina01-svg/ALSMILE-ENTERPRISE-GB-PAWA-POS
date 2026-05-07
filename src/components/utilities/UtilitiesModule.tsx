import React, { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { 
  Database, Upload, FileText, Hash, Receipt, Printer, 
  Shield, Bell, Activity 
} from "lucide-react";

// Utility sub-modules
import { BackupRestore } from "./BackupRestore";
import { ImportExport } from "./ImportExport";
import { AuditLogViewer } from "./AuditLogViewer";
import { DocumentNumberControl } from "./DocumentNumberControl";
import { TaxCompliance } from "./TaxCompliance";
import { HardwarePrinterSetup } from "./HardwarePrinterSetup";
import { SecuritySessionControl } from "./SecuritySessionControl";
import { AlertsNotifications } from "./AlertsNotifications";
import { SystemDiagnostics } from "./SystemDiagnostics";

const utilityTabs = [
  { id: "backup", label: "BACKUP & RESTORE", icon: Database },
  { id: "import-export", label: "IMPORT / EXPORT", icon: Upload },
  { id: "audit", label: "AUDIT LOGS", icon: FileText },
  { id: "doc-numbers", label: "DOC NUMBERS", icon: Hash },
  { id: "tax", label: "TAX & COMPLIANCE", icon: Receipt },
  { id: "hardware", label: "HARDWARE", icon: Printer },
  { id: "security", label: "SECURITY", icon: Shield },
  { id: "alerts", label: "ALERTS", icon: Bell },
  { id: "diagnostics", label: "DIAGNOSTICS", icon: Activity },
];

const UtilitiesModule: React.FC = () => {
  const [activeTab, setActiveTab] = useState("backup");

  return (
    <div className="h-full flex flex-col">
      {/* Sub-tabs navigation */}
      <ScrollArea className="w-full whitespace-nowrap shrink-0">
        <div className="flex gap-1 p-1 bg-muted/50 rounded-lg">
          {utilityTabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-1 px-3 py-1.5 rounded text-[10px] font-semibold uppercase transition-colors shrink-0 ${
                  activeTab === tab.id
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-muted"
                }`}
              >
                <Icon className="h-3 w-3" />
                {tab.label}
              </button>
            );
          })}
        </div>
        <ScrollBar orientation="horizontal" />
      </ScrollArea>

      {/* Content area */}
      <div className="flex-1 overflow-auto mt-2">
        {activeTab === "backup" && <BackupRestore />}
        {activeTab === "import-export" && <ImportExport />}
        {activeTab === "audit" && <AuditLogViewer />}
        {activeTab === "doc-numbers" && <DocumentNumberControl />}
        {activeTab === "tax" && <TaxCompliance />}
        {activeTab === "hardware" && <HardwarePrinterSetup />}
        {activeTab === "security" && <SecuritySessionControl />}
        {activeTab === "alerts" && <AlertsNotifications />}
        {activeTab === "diagnostics" && <SystemDiagnostics />}
      </div>
    </div>
  );
};

export default UtilitiesModule;
