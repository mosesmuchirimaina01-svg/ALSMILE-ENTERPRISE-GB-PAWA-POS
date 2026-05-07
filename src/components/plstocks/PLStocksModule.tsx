import React, { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { FileInput, FileOutput, Printer, DollarSign, ClipboardList } from "lucide-react";
import { StockDocumentDialog, DocumentType } from "./StockDocumentDialog";
import { StockDocumentWorkspace } from "./StockDocumentWorkspace";
import { DocumentReprint } from "./DocumentReprint";
import { PriceManagement } from "./PriceManagement";
import { OrdersManagement } from "./OrdersManagement";

interface DocumentData {
  supplierId: string;
  supplierName: string;
  date: string;
  documentNumber: string;
}

export const PLStocksModule: React.FC = () => {
  const [activeTab, setActiveTab] = useState("grn");
  const [showDocumentDialog, setShowDocumentDialog] = useState(false);
  const [currentDocType, setCurrentDocType] = useState<DocumentType>('grn');
  const [workspaceData, setWorkspaceData] = useState<DocumentData | null>(null);
  const [isInWorkspace, setIsInWorkspace] = useState(false);

  const handleOpenDocument = (docType: DocumentType) => {
    setCurrentDocType(docType);
    setShowDocumentDialog(true);
  };

  const handleProceed = (data: DocumentData) => {
    setWorkspaceData(data);
    setIsInWorkspace(true);
    setShowDocumentDialog(false);
  };

  const handleBackFromWorkspace = () => {
    setIsInWorkspace(false);
    setWorkspaceData(null);
  };

  const handleWorkspaceComplete = () => {
    setIsInWorkspace(false);
    setWorkspaceData(null);
  };

  if (isInWorkspace && workspaceData) {
    return (
      <StockDocumentWorkspace
        documentType={currentDocType}
        supplierId={workspaceData.supplierId}
        supplierName={workspaceData.supplierName}
        documentDate={workspaceData.date}
        documentNumber={workspaceData.documentNumber}
        onBack={handleBackFromWorkspace}
        onComplete={handleWorkspaceComplete}
      />
    );
  }

  return (
    <div className="h-full flex flex-col">
      <Tabs value={activeTab} onValueChange={setActiveTab} className="h-full flex flex-col">
        <TabsList className="grid grid-cols-5 w-full max-w-2xl shrink-0">
          <TabsTrigger value="grn" className="text-[10px] uppercase font-semibold gap-1 data-[state=active]:bg-emerald-600 data-[state=active]:text-white">
            <FileInput className="h-3 w-3" /> GRN
          </TabsTrigger>
          <TabsTrigger value="grt" className="text-[10px] uppercase font-semibold gap-1 data-[state=active]:bg-red-600 data-[state=active]:text-white">
            <FileOutput className="h-3 w-3" /> GRT
          </TabsTrigger>
          <TabsTrigger value="orders" className="text-[10px] uppercase font-semibold gap-1 data-[state=active]:bg-emerald-600 data-[state=active]:text-white">
            <ClipboardList className="h-3 w-3" /> ORDERS
          </TabsTrigger>
          <TabsTrigger value="price" className="text-[10px] uppercase font-semibold gap-1 data-[state=active]:bg-emerald-600 data-[state=active]:text-white">
            <DollarSign className="h-3 w-3" /> PRICE
          </TabsTrigger>
          <TabsTrigger value="reprint" className="text-[10px] uppercase font-semibold gap-1 data-[state=active]:bg-emerald-600 data-[state=active]:text-white">
            <Printer className="h-3 w-3" /> REPRINT
          </TabsTrigger>
        </TabsList>

        <TabsContent value="grn" className="flex-1 overflow-hidden mt-2">
          <div className="h-full flex flex-col items-center justify-center">
            <div className="text-center p-8 bg-emerald-50 rounded-lg border-2 border-dashed border-emerald-300">
              <FileInput className="h-16 w-16 mx-auto mb-4 text-emerald-600" />
              <h3 className="text-lg font-bold uppercase mb-2">GOODS RECEIVED NOTE (GRN)</h3>
              <p className="text-xs text-muted-foreground mb-4 uppercase">
                RECORD STOCK RECEIVED FROM SUPPLIERS<br />
                STOCK WILL BE ADDED TO INVENTORY
              </p>
              <Button 
                size="lg" 
                onClick={() => handleOpenDocument('grn')}
                className="uppercase font-semibold bg-emerald-600 hover:bg-emerald-700"
              >
                <FileInput className="h-4 w-4 mr-2" />
                CREATE NEW GRN
              </Button>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="grt" className="flex-1 overflow-hidden mt-2">
          <div className="h-full flex flex-col items-center justify-center">
            <div className="text-center p-8 bg-red-50 rounded-lg border-2 border-dashed border-red-300">
              <FileOutput className="h-16 w-16 mx-auto mb-4 text-red-600" />
              <h3 className="text-lg font-bold uppercase mb-2">GOODS RETURN NOTE (GRT)</h3>
              <p className="text-xs text-muted-foreground mb-4 uppercase">
                RECORD STOCK RETURNED TO SUPPLIERS<br />
                STOCK WILL BE DEDUCTED FROM INVENTORY
              </p>
              <Button 
                size="lg"
                onClick={() => handleOpenDocument('grt')}
                className="uppercase font-semibold bg-red-600 hover:bg-red-700"
              >
                <FileOutput className="h-4 w-4 mr-2" />
                CREATE NEW GRT
              </Button>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="orders" className="flex-1 overflow-hidden mt-2">
          <OrdersManagement />
        </TabsContent>

        <TabsContent value="price" className="flex-1 overflow-hidden mt-2">
          <PriceManagement />
        </TabsContent>

        <TabsContent value="reprint" className="flex-1 overflow-hidden mt-2">
          <DocumentReprint />
        </TabsContent>
      </Tabs>

      <StockDocumentDialog
        open={showDocumentDialog}
        onOpenChange={setShowDocumentDialog}
        documentType={currentDocType}
        onProceed={handleProceed}
      />
    </div>
  );
};

export default PLStocksModule;
