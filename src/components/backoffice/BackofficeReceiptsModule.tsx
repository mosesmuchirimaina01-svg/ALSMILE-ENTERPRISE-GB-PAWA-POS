import React from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ReceiptListing } from '@/components/admin/ReceiptListing';
import { CreditNoteManagement } from '@/components/admin/CreditNoteManagement';

export const BackofficeReceiptsModule: React.FC = () => (
  <div className="h-full">
    <Tabs defaultValue="receipts" className="h-full flex flex-col">
      <TabsList className="grid grid-cols-2 w-full max-w-sm">
        <TabsTrigger value="receipts" className="text-xs uppercase font-semibold">RECEIPTS</TabsTrigger>
        <TabsTrigger value="credit-notes" className="text-xs uppercase font-semibold">CREDIT NOTES</TabsTrigger>
      </TabsList>
      <TabsContent value="receipts" className="flex-1 overflow-auto mt-2">
        <ReceiptListing />
      </TabsContent>
      <TabsContent value="credit-notes" className="flex-1 overflow-auto mt-2">
        <CreditNoteManagement />
      </TabsContent>
    </Tabs>
  </div>
);
