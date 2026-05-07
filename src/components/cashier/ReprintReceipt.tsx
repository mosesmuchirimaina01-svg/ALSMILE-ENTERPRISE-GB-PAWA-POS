import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Printer, Search, Eye } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { format } from 'date-fns';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { PrintableHeader } from '@/components/shared/PrintableHeader';

interface Sale {
  id: string;
  total_amount: number;
  payment_method: string;
  created_at: string;
  sale_items?: { product_id: string; quantity: number; unit_price: number; total_price: number }[];
}

export const ReprintReceipt: React.FC = () => {
  const { profile, selectedCompany } = useAuth();
  const { toast } = useToast();
  const [sales, setSales] = useState<Sale[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedSale, setSelectedSale] = useState<Sale | null>(null);
  const [showPreview, setShowPreview] = useState(false);

  useEffect(() => {
    if (profile?.company_id) {
      fetchSales();
    }
  }, [profile]);

  const fetchSales = async () => {
    if (!profile?.company_id) return;

    setLoading(true);
    try {
      const today = new Date().toISOString().split('T')[0];
      const { data, error } = await supabase
        .from('sales')
        .select(`
          *,
          sale_items(product_id, quantity, unit_price, total_price)
        `)
        .eq('company_id', profile.company_id)
        .eq('cashier_id', profile.id)
        .gte('created_at', `${today}T00:00:00`)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setSales(data || []);
    } catch (error) {
      console.error('Error fetching sales:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleReprint = (sale: Sale) => {
    setSelectedSale(sale);
    setShowPreview(true);
  };

  const printReceipt = () => {
    if (!selectedSale) return;
    window.print();
    toast({
      title: "PRINTING",
      description: "Receipt sent to printer",
    });
  };

  const filteredSales = sales.filter(sale => 
    sale.id.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold uppercase">REPRINT RECEIPTS</h2>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="h-4 w-4 absolute left-2 top-1/2 transform -translate-y-1/2 text-muted-foreground" />
            <Input
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search receipt..."
              className="h-8 pl-8 w-48 text-xs"
            />
          </div>
          <Button size="sm" onClick={fetchSales} className="h-8 text-xs uppercase">
            REFRESH
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader className="py-2 px-3">
          <CardTitle className="text-sm uppercase">TODAY'S RECEIPTS</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-4 text-center text-xs">Loading...</div>
          ) : filteredSales.length === 0 ? (
            <div className="p-4 text-center text-xs text-muted-foreground">
              No receipts found
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="text-xs">
                  <TableHead className="uppercase">RECEIPT #</TableHead>
                  <TableHead className="uppercase">TIME</TableHead>
                  <TableHead className="uppercase">ITEMS</TableHead>
                  <TableHead className="uppercase">PAYMENT</TableHead>
                  <TableHead className="uppercase text-right">AMOUNT</TableHead>
                  <TableHead className="uppercase text-right">ACTIONS</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredSales.map((sale) => (
                  <TableRow key={sale.id} className="text-xs">
                    <TableCell className="font-mono">
                      {sale.id.slice(0, 8).toUpperCase()}
                    </TableCell>
                    <TableCell>
                      {format(new Date(sale.created_at), 'HH:mm:ss')}
                    </TableCell>
                    <TableCell>
                      {sale.sale_items?.length || 0} items
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="text-xs uppercase">
                        {sale.payment_method}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right font-bold">
                      KES {Number(sale.total_amount).toFixed(2)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleReprint(sale)}
                        className="h-6 text-xs"
                      >
                        <Printer className="h-3 w-3 mr-1" />
                        REPRINT
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Receipt Preview Dialog */}
      <Dialog open={showPreview} onOpenChange={setShowPreview}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="uppercase">RECEIPT PREVIEW</DialogTitle>
          </DialogHeader>
          {selectedSale && (
            <div className="space-y-4">
              <div className="border p-4 rounded bg-white text-black text-xs print-only">
                <PrintableHeader 
                  company={selectedCompany ? {
                    id: selectedCompany.id,
                    name: selectedCompany.name,
                  } : null}
                  documentType="RECEIPT"
                  documentNumber={selectedSale.id.slice(0, 8).toUpperCase()}
                  compact
                />
                <div className="text-center border-b pb-2 mb-2">
                  <div>{format(new Date(selectedSale.created_at), 'dd/MM/yyyy HH:mm:ss')}</div>
                </div>
                <div className="border-b pb-2 mb-2">
                  <div className="flex justify-between font-bold border-b">
                    <span>TOTAL</span>
                    <span>KES {Number(selectedSale.total_amount).toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Payment</span>
                    <span className="uppercase">{selectedSale.payment_method}</span>
                  </div>
                </div>
                <div className="text-center text-xs">
                  <div>Thank you for your business!</div>
                  <div>Cashier: {profile?.full_name}</div>
                </div>
              </div>
              <Button onClick={printReceipt} className="w-full uppercase">
                <Printer className="h-4 w-4 mr-2" />
                PRINT RECEIPT
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};
