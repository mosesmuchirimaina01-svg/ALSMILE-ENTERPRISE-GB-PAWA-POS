import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { FileText, DollarSign, Printer, CheckCircle, Clock, Search, Eye, Trash2, RotateCcw } from 'lucide-react';
import { format } from 'date-fns';

interface PendingSale {
  id: string;
  bill_number: string;
  customer_name: string | null;
  total_amount: number;
  items_count: number;
  created_at: string;
  status: 'pending' | 'completed';
  items: {
    product_id: string;
    product_name: string;
    quantity: number;
    unit_price: number;
    total_price: number;
  }[];
}

export const UncomplicatedSales: React.FC = () => {
  const [pendingSales, setPendingSales] = useState<PendingSale[]>([]);
  const [loading, setLoading] = useState(false);
  const [showPaymentDialog, setShowPaymentDialog] = useState(false);
  const [showItemsDialog, setShowItemsDialog] = useState(false);
  const [selectedSale, setSelectedSale] = useState<PendingSale | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'mpesa' | 'bank'>('cash');
  const [amountReceived, setAmountReceived] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  const { toast } = useToast();
  const { profile, selectedCompany } = useAuth();

  useEffect(() => {
    if (selectedCompany?.id) {
      fetchPendingSales();
    }
  }, [selectedCompany]);

  const fetchPendingSales = async () => {
    if (!selectedCompany?.id) return;
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('held_bills')
        .select(`
          *,
          held_bill_items(
            product_id,
            quantity,
            unit_price,
            total_price,
            products(name)
          )
        `)
        .eq('company_id', selectedCompany.id)
        .eq('hold_reason', 'uncomplicated_sale')
        .eq('status', 'held')
        .order('created_at', { ascending: false });

      if (error) throw error;

      const formatted: PendingSale[] = (data || []).map(bill => ({
        id: bill.id,
        bill_number: bill.bill_number,
        customer_name: bill.customer_name,
        total_amount: Number(bill.total_amount),
        items_count: bill.items_count,
        created_at: bill.created_at,
        status: 'pending',
        items: (bill.held_bill_items || []).map((item: any) => ({
          product_id: item.product_id,
          product_name: item.products?.name || 'Unknown',
          quantity: item.quantity,
          unit_price: Number(item.unit_price),
          total_price: Number(item.total_price),
        })),
      }));

      setPendingSales(formatted);
    } catch (error) {
      console.error('Error fetching pending sales:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCompletePayment = async () => {
    if (!selectedSale || !profile?.id || !selectedCompany?.id) return;

    const amount = parseFloat(amountReceived);
    if (amount < selectedSale.total_amount) {
      toast({ title: 'INSUFFICIENT AMOUNT', description: 'Amount received is less than total', variant: 'destructive' });
      return;
    }

    setIsProcessing(true);
    try {
      // Create sale (shift-independent)
      const { data: sale, error: saleError } = await supabase
        .from('sales')
        .insert({
          cashier_id: profile.id,
          company_id: selectedCompany.id,
          shift_id: null,
          total_amount: selectedSale.total_amount,
          payment_method: paymentMethod,
          tax_amount: 0,
          discount_amount: 0,
        })
        .select()
        .single();

      if (saleError) throw saleError;

      // Get held bill items and create sale items
      const { data: heldItems } = await supabase
        .from('held_bill_items')
        .select('*')
        .eq('held_bill_id', selectedSale.id);

      if (heldItems) {
        const saleItems = heldItems.map(item => ({
          sale_id: sale.id,
          product_id: item.product_id,
          quantity: item.quantity,
          unit_price: item.unit_price,
          total_price: item.total_price,
        }));

        await supabase.from('sale_items').insert(saleItems);

        // Update stock
        for (const item of heldItems) {
          const { data: product } = await supabase
            .from('products')
            .select('stock_quantity')
            .eq('id', item.product_id)
            .maybeSingle();

          if (product) {
            await supabase
              .from('products')
              .update({ stock_quantity: Math.max(0, Number(product.stock_quantity) - item.quantity) })
              .eq('id', item.product_id);
          }
        }
      }

      // Mark held bill as completed
      await supabase
        .from('held_bills')
        .update({ status: 'completed', unheld_at: new Date().toISOString() })
        .eq('id', selectedSale.id);

      toast({
        title: 'SALE COMPLETED',
        description: `Change: KES ${(amount - selectedSale.total_amount).toFixed(2)}`,
      });

      setShowPaymentDialog(false);
      setSelectedSale(null);
      setAmountReceived('');
      fetchPendingSales();
    } catch (error) {
      console.error('Error completing sale:', error);
      toast({ title: 'ERROR', description: 'Failed to complete sale', variant: 'destructive' });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDeleteBill = async (sale: PendingSale) => {
    if (!confirm('Delete this pending bill?')) return;
    
    try {
      await supabase.from('held_bill_items').delete().eq('held_bill_id', sale.id);
      await supabase.from('held_bills').delete().eq('id', sale.id);
      toast({ title: 'DELETED', description: 'Bill removed' });
      fetchPendingSales();
    } catch (error) {
      toast({ title: 'ERROR', description: 'Failed to delete', variant: 'destructive' });
    }
  };

  const handleReprintBill = (sale: PendingSale) => {
    // Trigger print
    const printContent = `
      <html><head><title>Bill ${sale.bill_number}</title>
      <style>body{font-family:monospace;font-size:10px;width:58mm;margin:0;padding:4px}
      table{width:100%;border-collapse:collapse}td{padding:2px 0}
      .total{font-weight:bold;border-top:1px dashed #000;margin-top:4px;padding-top:4px}
      </style></head><body>
      <div style="text-align:center;font-weight:bold">BILL</div>
      <div>Bill #: ${sale.bill_number}</div>
      <div>Date: ${format(new Date(sale.created_at), 'dd/MM/yyyy HH:mm')}</div>
      <hr/>
      <table>${sale.items.map(i => `<tr><td>${i.quantity}x ${i.product_name}</td><td style="text-align:right">${i.total_price}</td></tr>`).join('')}</table>
      <div class="total">TOTAL: KES ${sale.total_amount.toFixed(2)}</div>
      <hr/><div style="text-align:center">*** PENDING PAYMENT ***</div>
      </body></html>
    `;
    const printWindow = window.open('', '_blank', 'width=300,height=400');
    if (printWindow) {
      printWindow.document.write(printContent);
      printWindow.document.close();
      printWindow.print();
    }
  };

  const filteredSales = pendingSales.filter(sale =>
    sale.bill_number.toLowerCase().includes(searchTerm.toLowerCase()) ||
    sale.customer_name?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="h-full flex flex-col gap-2 p-2">
      <div className="flex items-center justify-between">
        <h2 className="text-xs font-bold uppercase flex items-center gap-2">
          <FileText className="h-4 w-4" />
          UNCOMPLICATED SALES
        </h2>
        <Badge variant="outline">
          {pendingSales.length} PENDING
        </Badge>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3 w-3 text-muted-foreground" />
        <Input
          placeholder="Search by bill number or customer..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="pl-7 h-7 text-xs"
        />
      </div>

      {/* Pending Sales List */}
      <Card className="flex-1">
        <CardContent className="p-0">
          <ScrollArea className="h-[calc(100vh-280px)]">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>BILL #</TableHead>
                  <TableHead>WAITER</TableHead>
                  <TableHead>ITEMS</TableHead>
                  <TableHead className="text-right">AMOUNT</TableHead>
                  <TableHead>TIME</TableHead>
                  <TableHead className="text-right">ACTIONS</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredSales.map((sale) => {
                  const waiter = sale.customer_name?.startsWith('Waiter: ') 
                    ? sale.customer_name.replace('Waiter: ', '') 
                    : sale.customer_name || 'N/A';
                  return (
                  <TableRow key={sale.id} className="hover:bg-accent/50">
                    <TableCell className="font-mono">{sale.bill_number}</TableCell>
                    <TableCell className="font-medium">{waiter}</TableCell>
                    <TableCell>{sale.items_count}</TableCell>
                    <TableCell className="text-right font-bold">
                      KES {sale.total_amount.toFixed(0)}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {format(new Date(sale.created_at), 'HH:mm')}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex gap-1 justify-end">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => { setSelectedSale(sale); setShowItemsDialog(true); }}
                          className="h-6 w-6 p-0"
                          title="View Items"
                        >
                          <Eye className="h-3 w-3" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleReprintBill(sale)}
                          className="h-6 w-6 p-0"
                          title="Reprint"
                        >
                          <Printer className="h-3 w-3" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleDeleteBill(sale)}
                          className="h-6 w-6 p-0 text-destructive"
                          title="Delete"
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                        <Button
                          size="sm"
                          onClick={() => {
                            setSelectedSale(sale);
                            setAmountReceived(sale.total_amount.toString());
                            setShowPaymentDialog(true);
                          }}
                          className="h-6 text-xs uppercase"
                        >
                          <DollarSign className="h-3 w-3 mr-1" />
                          PAY
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                  );
                })}
                {filteredSales.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-4 text-muted-foreground uppercase">
                      NO PENDING UNCOMPLICATED SALES
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </ScrollArea>
        </CardContent>
      </Card>

      {/* View Items Dialog */}
      <Dialog open={showItemsDialog} onOpenChange={setShowItemsDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="uppercase text-xs">BILL ITEMS - {selectedSale?.bill_number}</DialogTitle>
          </DialogHeader>
          <ScrollArea className="h-48">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>ITEM</TableHead>
                  <TableHead className="text-right">QTY</TableHead>
                  <TableHead className="text-right">PRICE</TableHead>
                  <TableHead className="text-right">TOTAL</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {selectedSale?.items.map((item, i) => (
                  <TableRow key={i}>
                    <TableCell>{item.product_name}</TableCell>
                    <TableCell className="text-right">{item.quantity}</TableCell>
                    <TableCell className="text-right">{item.unit_price.toFixed(0)}</TableCell>
                    <TableCell className="text-right font-bold">{item.total_price.toFixed(0)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </ScrollArea>
          <div className="flex justify-between items-center pt-2 border-t">
            <span className="text-xs uppercase">TOTAL</span>
            <span className="font-bold">KES {selectedSale?.total_amount.toFixed(2)}</span>
          </div>
        </DialogContent>
      </Dialog>

      {/* Payment Dialog */}
      <Dialog open={showPaymentDialog} onOpenChange={setShowPaymentDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="uppercase text-xs flex items-center gap-2">
              <CheckCircle className="h-4 w-4 text-green-500" />
              COMPLETE PAYMENT
            </DialogTitle>
          </DialogHeader>

          {selectedSale && (
            <div className="space-y-3">
              {/* Sale Summary */}
              <Card>
                <CardContent className="p-2 space-y-1">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">BILL #:</span>
                    <span className="font-mono">{selectedSale.bill_number}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">ITEMS:</span>
                    <span>{selectedSale.items_count}</span>
                  </div>
                  <div className="flex justify-between font-bold border-t pt-1">
                    <span>TOTAL:</span>
                    <span className="text-primary">KES {selectedSale.total_amount.toFixed(2)}</span>
                  </div>
                </CardContent>
              </Card>

              {/* Payment Method */}
              <div>
                <Label className="text-xs uppercase">METHOD</Label>
                <Select value={paymentMethod} onValueChange={(v: any) => setPaymentMethod(v)}>
                  <SelectTrigger className="h-7 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="cash">CASH</SelectItem>
                    <SelectItem value="mpesa">MPESA</SelectItem>
                    <SelectItem value="bank">BANK</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Amount Received */}
              <div>
                <Label className="text-xs uppercase">AMOUNT</Label>
                <Input
                  type="number"
                  min={selectedSale.total_amount}
                  step="0.01"
                  value={amountReceived}
                  onChange={(e) => setAmountReceived(e.target.value)}
                  className="h-7 font-mono"
                />
              </div>

              {/* Change */}
              {parseFloat(amountReceived) >= selectedSale.total_amount && (
                <div className="p-2 bg-green-100 dark:bg-green-900/30 rounded">
                  <div className="flex justify-between font-bold text-green-600">
                    <span>CHANGE:</span>
                    <span>KES {(parseFloat(amountReceived) - selectedSale.total_amount).toFixed(2)}</span>
                  </div>
                </div>
              )}
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setShowPaymentDialog(false)} className="uppercase text-xs">
              CANCEL
            </Button>
            <Button
              size="sm"
              onClick={handleCompletePayment}
              disabled={isProcessing || parseFloat(amountReceived) < (selectedSale?.total_amount || 0)}
              className="uppercase text-xs"
            >
              {isProcessing ? 'PROCESSING...' : 'COMPLETE SALE'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
