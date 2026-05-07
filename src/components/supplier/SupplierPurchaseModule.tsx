import React, { useState } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Building2, CreditCard, BookOpen, BarChart3, FileText } from 'lucide-react';
import { EnhancedSupplierManagement } from './EnhancedSupplierManagement';
import { SupplierPayments } from './SupplierPayments';
import { SupplierLedgerView } from './SupplierLedgerView';
import { PurchaseDashboard } from './PurchaseDashboard';
import { PurchaseReports } from './PurchaseReports';

export const SupplierPurchaseModule: React.FC = () => {
  const [activeTab, setActiveTab] = useState('dashboard');

  return (
    <div className="h-full flex flex-col">
      <Tabs value={activeTab} onValueChange={setActiveTab} className="h-full flex flex-col">
        <TabsList className="grid grid-cols-5 w-full max-w-3xl shrink-0">
          <TabsTrigger value="dashboard" className="text-[10px] uppercase font-semibold gap-1 data-[state=active]:bg-emerald-600 data-[state=active]:text-white">
            <BarChart3 className="h-3 w-3" /> DASHBOARD
          </TabsTrigger>
          <TabsTrigger value="suppliers" className="text-[10px] uppercase font-semibold gap-1 data-[state=active]:bg-emerald-600 data-[state=active]:text-white">
            <Building2 className="h-3 w-3" /> SUPPLIERS
          </TabsTrigger>
          <TabsTrigger value="payments" className="text-[10px] uppercase font-semibold gap-1 data-[state=active]:bg-emerald-600 data-[state=active]:text-white">
            <CreditCard className="h-3 w-3" /> PAYMENTS
          </TabsTrigger>
          <TabsTrigger value="ledger" className="text-[10px] uppercase font-semibold gap-1 data-[state=active]:bg-emerald-600 data-[state=active]:text-white">
            <BookOpen className="h-3 w-3" /> LEDGER
          </TabsTrigger>
          <TabsTrigger value="reports" className="text-[10px] uppercase font-semibold gap-1 data-[state=active]:bg-emerald-600 data-[state=active]:text-white">
            <FileText className="h-3 w-3" /> REPORTS
          </TabsTrigger>
        </TabsList>

        <TabsContent value="dashboard" className="flex-1 overflow-auto mt-2">
          <PurchaseDashboard />
        </TabsContent>
        <TabsContent value="suppliers" className="flex-1 overflow-auto mt-2">
          <EnhancedSupplierManagement />
        </TabsContent>
        <TabsContent value="payments" className="flex-1 overflow-auto mt-2">
          <SupplierPayments />
        </TabsContent>
        <TabsContent value="ledger" className="flex-1 overflow-auto mt-2">
          <SupplierLedgerView />
        </TabsContent>
        <TabsContent value="reports" className="flex-1 overflow-auto mt-2">
          <PurchaseReports />
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default SupplierPurchaseModule;
