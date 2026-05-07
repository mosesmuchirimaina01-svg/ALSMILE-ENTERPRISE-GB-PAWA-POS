import React, { useState } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { 
  DollarSign, Wallet, Package, 
  FileText, Shield, BarChart3
} from 'lucide-react';

// Sub-modules
import { SalesRevenueLedger } from './SalesRevenueLedger';
import { CashControl } from './CashControl';
import { InventoryValuation } from './InventoryValuation';
import { ExpenseLedger } from './ExpenseLedger';
import { AuditControl } from './AuditControl';
import { FinancialReports } from './FinancialReports';

const AccountLedgerModule: React.FC = () => {
  const [activeTab, setActiveTab] = useState('sales-revenue');

  const ledgerModules = [
    { id: 'sales-revenue', label: 'SALES & REVENUE', icon: DollarSign, component: SalesRevenueLedger },
    { id: 'cash-control', label: 'CASH CONTROL', icon: Wallet, component: CashControl },
    { id: 'inventory-valuation', label: 'INVENTORY & COGS', icon: Package, component: InventoryValuation },
    { id: 'expense-ledger', label: 'EXPENSES', icon: FileText, component: ExpenseLedger },
    { id: 'audit-control', label: 'AUDIT & CONTROL', icon: Shield, component: AuditControl },
    { id: 'financial-reports', label: 'FINANCIAL REPORTS', icon: BarChart3, component: FinancialReports },
  ];

  const ActiveComponent = ledgerModules.find(m => m.id === activeTab)?.component || SalesRevenueLedger;

  return (
    <div className="h-full flex flex-col">
      {/* Sub-navigation */}
      <div className="bg-emerald-600 text-white shrink-0">
        <ScrollArea className="w-full whitespace-nowrap">
          <div className="p-1 flex gap-1">
            {ledgerModules.map((module) => {
              const Icon = module.icon;
              return (
                <button
                  key={module.id}
                  onClick={() => setActiveTab(module.id)}
                  className={`px-2 py-1 text-xs uppercase font-semibold flex items-center gap-1 rounded transition-colors shrink-0 ${
                    activeTab === module.id
                      ? 'bg-white text-emerald-600'
                      : 'text-white hover:bg-emerald-500'
                  }`}
                >
                  <Icon className="h-3 w-3" />
                  {module.label}
                </button>
              );
            })}
          </div>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-auto p-2">
        <ActiveComponent />
      </div>
    </div>
  );
};

export default AccountLedgerModule;
