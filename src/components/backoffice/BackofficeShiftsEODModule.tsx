import React from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ShiftTab } from '@/components/cashier/ShiftTab';
import { EODApprovals } from '@/components/backoffice/EODApprovals';

export const BackofficeShiftsEODModule: React.FC = () => (
  <div className="h-full">
    <Tabs defaultValue="shifts" className="h-full flex flex-col">
      <TabsList className="grid grid-cols-2 w-full max-w-sm">
        <TabsTrigger value="shifts" className="text-xs uppercase font-semibold">ALL SHIFTS</TabsTrigger>
        <TabsTrigger value="eod" className="text-xs uppercase font-semibold">EOD APPROVALS</TabsTrigger>
      </TabsList>
      <TabsContent value="shifts" className="flex-1 overflow-auto mt-2">
        <ShiftTab showAllShifts={true} />
      </TabsContent>
      <TabsContent value="eod" className="flex-1 overflow-auto mt-2">
        <EODApprovals />
      </TabsContent>
    </Tabs>
  </div>
);
