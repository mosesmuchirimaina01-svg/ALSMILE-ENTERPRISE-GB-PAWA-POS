import React from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { SalesReports as AdminSalesReports } from '@/components/admin/SalesReports';
import { ProfitAnalysisReport } from '@/components/reports/ProfitAnalysisReport';

export const BackofficeSalesReportsModule: React.FC = () => (
  <div className="h-full">
    <Tabs defaultValue="sales" className="h-full flex flex-col">
      <TabsList className="grid grid-cols-2 w-full max-w-lg">
        <TabsTrigger value="sales" className="text-xs uppercase font-semibold data-[state=active]:bg-emerald-600 data-[state=active]:text-white">SALES</TabsTrigger>
        <TabsTrigger value="profit" className="text-xs uppercase font-semibold data-[state=active]:bg-emerald-600 data-[state=active]:text-white">PROFIT</TabsTrigger>
      </TabsList>
      <TabsContent value="sales" className="flex-1 overflow-auto mt-2">
        <AdminSalesReports />
      </TabsContent>
      <TabsContent value="profit" className="flex-1 overflow-auto mt-2">
        <ProfitAnalysisReport />
      </TabsContent>
    </Tabs>
  </div>
);
