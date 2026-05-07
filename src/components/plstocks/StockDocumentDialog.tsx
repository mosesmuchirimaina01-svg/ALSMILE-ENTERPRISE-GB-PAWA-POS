import React, { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { format } from "date-fns";

export type DocumentType = 'grn' | 'grt' | 'order';

interface Supplier {
  id: string;
  name: string;
}

interface StockDocumentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  documentType: DocumentType;
  onProceed: (data: { supplierId: string; supplierName: string; date: string; documentNumber: string }) => void;
}

export const StockDocumentDialog: React.FC<StockDocumentDialogProps> = ({
  open,
  onOpenChange,
  documentType,
  onProceed
}) => {
  const { selectedCompany } = useAuth();
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [supplierId, setSupplierId] = useState("");
  const [documentDate, setDocumentDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [documentNumber, setDocumentNumber] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (open) {
      fetchSuppliers();
      generateDocumentNumber();
    }
  }, [open, documentType, selectedCompany]);

  const fetchSuppliers = async () => {
    if (!selectedCompany?.id) return;
    
    try {
      const { data, error } = await supabase
        .from('suppliers')
        .select('id, name')
        .eq('company_id', selectedCompany.id)
        .eq('is_active', true)
        .order('name');

      if (error) throw error;
      setSuppliers(data || []);
    } catch (error) {
      console.error('Error fetching suppliers:', error);
    }
  };

  const generateDocumentNumber = async () => {
    if (!selectedCompany?.id) return;

    const prefix = documentType === 'grn' ? 'GRN' : documentType === 'grt' ? 'GRT' : 'PO';
    
    try {
      // Get the latest document number for this type
      const { data, error } = await supabase
        .from('invoices')
        .select('invoice_number')
        .eq('company_id', selectedCompany.id)
        .ilike('invoice_number', `${prefix}-%`)
        .order('created_at', { ascending: false })
        .limit(1);

      let nextNumber = 1;
      if (!error && data && data.length > 0) {
        const lastNumber = data[0].invoice_number;
        const match = lastNumber.match(new RegExp(`${prefix}-(\\d+)`));
        if (match) {
          nextNumber = parseInt(match[1], 10) + 1;
        }
      }

      // Format with leading zeros (e.g., GRN-00001)
      setDocumentNumber(`${prefix}-${nextNumber.toString().padStart(5, '0')}`);
    } catch (error) {
      console.error('Error generating document number:', error);
      // Fallback to timestamp-based
      const timestamp = Date.now().toString().slice(-8);
      setDocumentNumber(`${prefix}-${timestamp}`);
    }
  };

  const getTitle = () => {
    switch (documentType) {
      case 'grn': return 'GOODS RECEIVED NOTE (GRN)';
      case 'grt': return 'GOODS RETURN NOTE (GRT)';
      case 'order': return 'PURCHASE ORDER (PO)';
      default: return 'STOCK DOCUMENT';
    }
  };

  const handleProceed = () => {
    if (!supplierId) return;
    
    const supplier = suppliers.find(s => s.id === supplierId);
    onProceed({
      supplierId,
      supplierName: supplier?.name || '',
      date: documentDate,
      documentNumber
    });
    onOpenChange(false);
    setSupplierId("");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="text-sm uppercase font-bold">{getTitle()}</DialogTitle>
        </DialogHeader>
        
        <div className="space-y-4 py-4">
          <div>
            <Label className="text-xs uppercase font-semibold">SUPPLIER *</Label>
            <Select value={supplierId} onValueChange={setSupplierId}>
              <SelectTrigger className="h-9 text-xs uppercase">
                <SelectValue placeholder="SELECT SUPPLIER" />
              </SelectTrigger>
              <SelectContent>
                {suppliers.map(s => (
                  <SelectItem key={s.id} value={s.id} className="uppercase">
                    {s.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label className="text-xs uppercase font-semibold">DATE</Label>
            <Input
              type="date"
              value={documentDate}
              onChange={(e) => setDocumentDate(e.target.value)}
              className="h-9 text-xs"
            />
          </div>

          <div>
            <Label className="text-xs uppercase font-semibold">DOCUMENT NUMBER</Label>
            <Input
              value={documentNumber}
              readOnly
              className="h-9 text-xs bg-muted font-mono"
            />
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" size="sm" onClick={() => onOpenChange(false)} className="uppercase">
            CANCEL
          </Button>
          <Button size="sm" onClick={handleProceed} disabled={!supplierId} className="uppercase font-semibold">
            PROCEED
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
