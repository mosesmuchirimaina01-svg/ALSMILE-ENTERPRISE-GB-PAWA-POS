import React from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Package, FolderOpen, Calendar, BarChart3, Tag, History } from 'lucide-react';
import ProductCreation from '@/components/admin/ProductCreation';
import CategoryManagement from '@/components/admin/CategoryManagement';
import { ExpiryReport } from '@/components/reports/ExpiryReport';
import { EnhancedInventoryManagement } from '@/components/admin/EnhancedInventoryManagement';
import { BarcodePrinting } from '@/components/inventory/BarcodePrinting';
import { StockMovements } from '@/components/admin/StockMovements';

export const BackofficeCatalogueModule: React.FC = () => (
  <div className="h-full">
    <Tabs defaultValue="products" className="h-full flex flex-col">
      <TabsList className="grid grid-cols-6 w-full max-w-3xl">
        <TabsTrigger value="products" className="text-xs uppercase font-semibold gap-1 data-[state=active]:bg-emerald-600 data-[state=active]:text-white">
          <Package className="h-3 w-3" /> PRODUCTS
        </TabsTrigger>
        <TabsTrigger value="categories" className="text-xs uppercase font-semibold gap-1 data-[state=active]:bg-emerald-600 data-[state=active]:text-white">
          <FolderOpen className="h-3 w-3" /> CATEGORIES
        </TabsTrigger>
        <TabsTrigger value="stock-overview" className="text-xs uppercase font-semibold gap-1 data-[state=active]:bg-emerald-600 data-[state=active]:text-white">
          <BarChart3 className="h-3 w-3" /> STOCK
        </TabsTrigger>
        <TabsTrigger value="labels" className="text-xs uppercase font-semibold gap-1 data-[state=active]:bg-emerald-600 data-[state=active]:text-white">
          <Tag className="h-3 w-3" /> LABELS
        </TabsTrigger>
        <TabsTrigger value="history" className="text-xs uppercase font-semibold gap-1 data-[state=active]:bg-emerald-600 data-[state=active]:text-white">
          <History className="h-3 w-3" /> HISTORY
        </TabsTrigger>
        <TabsTrigger value="expiry" className="text-xs uppercase font-semibold gap-1 data-[state=active]:bg-red-600 data-[state=active]:text-white">
          <Calendar className="h-3 w-3" /> EXPIRY
        </TabsTrigger>
      </TabsList>
      <TabsContent value="products" className="flex-1 overflow-auto mt-2">
        <ProductCreation />
      </TabsContent>
      <TabsContent value="categories" className="flex-1 overflow-auto mt-2">
        <CategoryManagement />
      </TabsContent>
      <TabsContent value="stock-overview" className="flex-1 overflow-auto mt-2">
        <EnhancedInventoryManagement />
      </TabsContent>
      <TabsContent value="labels" className="flex-1 overflow-auto mt-2">
        <BarcodePrinting />
      </TabsContent>
      <TabsContent value="history" className="flex-1 overflow-auto mt-2">
        <StockMovements />
      </TabsContent>
      <TabsContent value="expiry" className="flex-1 overflow-auto mt-2">
        <ExpiryReport />
      </TabsContent>
    </Tabs>
  </div>
);
