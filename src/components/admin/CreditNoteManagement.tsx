import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { FileText, Plus, Search, Printer, ArrowLeftRight, RotateCcw } from 'lucide-react';
import { format } from 'date-fns';

interface SaleRecord {
  id: string;
  total_amount: number;
  payment_method: string;
  created_at: string;
  cashier_name?: string;
}

interface SaleItem {
  id: string;
  product_id: string;
  product_name: string;
  quantity: number;
  unit_price: number;
  total_price: number;
}

interface Product {
  id: string;
  name: string;
  code: string;
  price: number;
  stock_quantity: number;
}

interface CreditNote {
  id: string;
  credit_note_number: string;
  original_sale_id: string;
  type: 'return' | 'exchange';
  items: any[];
  total_amount: number;
  exchange_product_id?: string;
  notes: string;
  created_at: string;
  created_by: string;
}

export const CreditNoteManagement: React.FC = () => {
  const [receipts, setReceipts] = useState<SaleRecord[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [creditNotes, setCreditNotes] = useState<CreditNote[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [dateFrom, setDateFrom] = useState(new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]);
  const [dateTo, setDateTo] = useState(new Date().toISOString().split('T')[0]);
  const [loading, setLoading] = useState(false);

  // Create Credit Note States
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [selectedReceipt, setSelectedReceipt] = useState<SaleRecord | null>(null);
  const [receiptItems, setReceiptItems] = useState<SaleItem[]>([]);
  const [creditNoteType, setCreditNoteType] = useState<'return' | 'exchange'>('return');
  const [selectedItemIds, setSelectedItemIds] = useState<string[]>([]);
  const [exchangeProductId, setExchangeProductId] = useState('');
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { toast } = useToast();
  const { profile, selectedCompany } = useAuth();

  useEffect(() => {
    if (selectedCompany?.id) {
      fetchReceipts();
      fetchProducts();
      fetchCreditNotes();
    }
  }, [selectedCompany, dateFrom, dateTo]);

  const fetchReceipts = async () => {
    if (!selectedCompany?.id) return;
    
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('sales')
        .select(`
          *,
          profiles!inner(full_name)
        `)
        .eq('company_id', selectedCompany.id)
        .gte('created_at', `${dateFrom}T00:00:00`)
        .lte('created_at', `${dateTo}T23:59:59`)
        .order('created_at', { ascending: false });

      if (error) throw error;

      const transformedData = data?.map(sale => ({
        id: sale.id,
        total_amount: Number(sale.total_amount),
        payment_method: sale.payment_method,
        created_at: sale.created_at,
        cashier_name: (sale.profiles as any)?.full_name || 'Unknown',
      })) || [];

      setReceipts(transformedData);
    } catch (error) {
      console.error('Error fetching receipts:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchProducts = async () => {
    if (!selectedCompany?.id) return;
    
    try {
      const { data, error } = await supabase
        .from('products')
        .select('id, name, code, price, stock_quantity')
        .eq('company_id', selectedCompany.id)
        .eq('is_active', true)
        .order('name');

      if (error) throw error;
      setProducts(data || []);
    } catch (error) {
      console.error('Error fetching products:', error);
    }
  };

  const fetchCreditNotes = async () => {
    // For now, credit notes would be stored in a separate table
    // This is a placeholder showing the structure
    setCreditNotes([]);
  };

  const fetchReceiptItems = async (saleId: string) => {
    try {
      const { data, error } = await supabase
        .from('sale_items')
        .select(`
          *,
          products(name)
        `)
        .eq('sale_id', saleId);

      if (error) throw error;

      const items = data?.map(item => ({
        id: item.id,
        product_id: item.product_id,
        product_name: (item.products as any)?.name || 'UNKNOWN PRODUCT',
        quantity: item.quantity,
        unit_price: Number(item.unit_price),
        total_price: Number(item.total_price)
      })) || [];

      setReceiptItems(items);
    } catch (error) {
      console.error('Error fetching receipt items:', error);
    }
  };

  const handleSelectReceipt = async (receipt: SaleRecord) => {
    setSelectedReceipt(receipt);
    await fetchReceiptItems(receipt.id);
    setShowCreateDialog(true);
    setSelectedItemIds([]);
    setCreditNoteType('return');
    setExchangeProductId('');
    setNotes('');
  };

  const generateCreditNoteNumber = () => {
    const timestamp = Date.now().toString(36).toUpperCase();
    const random = Math.random().toString(36).substring(2, 6).toUpperCase();
    return `CN-${timestamp}-${random}`;
  };

  const handleCreateCreditNote = async () => {
    if (!selectedReceipt || selectedItemIds.length === 0 || !profile?.id) {
      toast({ title: "ERROR", description: "Please select items for the credit note", variant: "destructive" });
      return;
    }

    if (creditNoteType === 'exchange' && !exchangeProductId) {
      toast({ title: "ERROR", description: "Please select an exchange product", variant: "destructive" });
      return;
    }

    setIsSubmitting(true);
    try {
      const selectedItems = receiptItems.filter(item => selectedItemIds.includes(item.id));
      const totalRefund = selectedItems.reduce((sum, item) => sum + item.total_price, 0);
      const creditNoteNumber = generateCreditNoteNumber();

      // Update stock for returned items
      for (const item of selectedItems) {
        const { data: currentProduct } = await supabase
          .from('products')
          .select('stock_quantity')
          .eq('id', item.product_id)
          .maybeSingle();

        if (currentProduct) {
          await supabase
            .from('products')
            .update({ stock_quantity: currentProduct.stock_quantity + item.quantity })
            .eq('id', item.product_id);

          // Log stock movement
          await supabase.from('stock_movements').insert({
            product_id: item.product_id,
            movement_type: 'in',
            quantity: item.quantity,
            reason: `CREDIT NOTE ${creditNoteNumber} - ${creditNoteType.toUpperCase()}`,
            user_id: profile.id,
            company_id: selectedCompany?.id
          });
        }
      }

      // If exchange, reduce stock of new product
      if (creditNoteType === 'exchange' && exchangeProductId) {
        const { data: exchangeProduct } = await supabase
          .from('products')
          .select('stock_quantity')
          .eq('id', exchangeProductId)
          .maybeSingle();

        if (exchangeProduct) {
          await supabase
            .from('products')
            .update({ stock_quantity: Math.max(0, exchangeProduct.stock_quantity - 1) })
            .eq('id', exchangeProductId);

          await supabase.from('stock_movements').insert({
            product_id: exchangeProductId,
            movement_type: 'out',
            quantity: -1,
            reason: `CREDIT NOTE ${creditNoteNumber} - EXCHANGE`,
            user_id: profile.id,
            company_id: selectedCompany?.id
          });
        }
      }

      // Print credit note
      printCreditNote(creditNoteNumber, selectedItems, totalRefund);

      toast({ 
        title: "SUCCESS", 
        description: `Credit Note ${creditNoteNumber} created successfully. ${creditNoteType === 'return' ? 'Refund: KES ' + totalRefund.toFixed(2) : 'Exchange processed'}` 
      });
      
      setShowCreateDialog(false);
      fetchProducts();
    } catch (error) {
      console.error('Error creating credit note:', error);
      toast({ title: "ERROR", description: "Failed to create credit note", variant: "destructive" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const printCreditNote = (creditNoteNumber: string, items: SaleItem[], total: number) => {
    const printWindow = window.open('', '', 'width=400,height=600');
    if (!printWindow) return;

    const printContent = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>CREDIT NOTE - ${creditNoteNumber}</title>
          <style>
            * { margin: 0; padding: 0; box-sizing: border-box; }
            body { 
              font-family: 'Courier New', monospace; 
              padding: 15px;
              font-size: 12px;
              max-width: 300px;
              margin: 0 auto;
            }
            .header { text-align: center; margin-bottom: 15px; border-bottom: 1px dashed #000; padding-bottom: 10px; }
            .header h1 { font-size: 16px; margin-bottom: 5px; }
            .info { margin-bottom: 15px; }
            .info div { margin-bottom: 3px; }
            .items { margin-bottom: 15px; }
            .item { display: flex; justify-content: space-between; margin-bottom: 5px; }
            .divider { border-top: 1px dashed #000; margin: 10px 0; }
            .total { font-weight: bold; font-size: 14px; display: flex; justify-content: space-between; }
            .footer { text-align: center; margin-top: 20px; font-size: 10px; }
          </style>
        </head>
        <body>
          <div class="header">
            <h1>CREDIT NOTE</h1>
            <div>${selectedCompany?.name || 'GB PAWA POS'}</div>
          </div>
          
          <div class="info">
            <div>CREDIT NOTE #: ${creditNoteNumber}</div>
            <div>DATE: ${format(new Date(), 'dd/MM/yyyy HH:mm')}</div>
            <div>TYPE: ${creditNoteType.toUpperCase()}</div>
            <div>ORIGINAL RECEIPT: ${selectedReceipt?.id.slice(0, 8)}...</div>
          </div>

          <div class="divider"></div>

          <div class="items">
            ${items.map(item => `
              <div class="item">
                <span>${item.product_name} x${item.quantity}</span>
                <span>KES ${item.total_price.toFixed(2)}</span>
              </div>
            `).join('')}
          </div>

          <div class="divider"></div>

          <div class="total">
            <span>${creditNoteType === 'return' ? 'REFUND AMOUNT' : 'EXCHANGE VALUE'}:</span>
            <span>KES ${total.toFixed(2)}</span>
          </div>

          ${notes ? `
            <div class="divider"></div>
            <div>NOTES: ${notes}</div>
          ` : ''}

          <div class="footer">
            <p>THANK YOU</p>
            <p>GB PAWA POS</p>
          </div>
        </body>
      </html>
    `;

    printWindow.document.write(printContent);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
      printWindow.close();
    }, 250);
  };

  const filteredReceipts = receipts.filter(receipt =>
    receipt.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
    receipt.cashier_name?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold uppercase flex items-center gap-2">
          <FileText className="h-5 w-5" />
          CREDIT NOTES
        </h2>
      </div>

      {/* Search and Filters */}
      <Card>
        <CardHeader className="py-3">
          <CardTitle className="text-sm uppercase font-semibold">FIND RECEIPT FOR CREDIT NOTE</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="SEARCH RECEIPTS..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10 uppercase"
              />
            </div>
            <Input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-40"
            />
            <Input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="w-40"
            />
            <Button variant="outline" onClick={fetchReceipts} className="uppercase font-semibold">
              <Search className="h-4 w-4 mr-2" />
              SEARCH
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Receipts Table */}
      <Card>
        <CardHeader className="py-3">
          <CardTitle className="text-sm uppercase font-semibold">SELECT RECEIPT</CardTitle>
        </CardHeader>
        <CardContent>
          <ScrollArea className="h-[300px]">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="uppercase font-semibold">RECEIPT #</TableHead>
                  <TableHead className="uppercase font-semibold">DATE/TIME</TableHead>
                  <TableHead className="uppercase font-semibold">AMOUNT</TableHead>
                  <TableHead className="uppercase font-semibold">PAYMENT</TableHead>
                  <TableHead className="uppercase font-semibold">CASHIER</TableHead>
                  <TableHead className="uppercase font-semibold">ACTION</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredReceipts.map((receipt) => (
                  <TableRow key={receipt.id}>
                    <TableCell className="font-mono text-xs">{receipt.id.slice(0, 8)}...</TableCell>
                    <TableCell className="text-xs">
                      {format(new Date(receipt.created_at), 'dd/MM/yyyy HH:mm')}
                    </TableCell>
                    <TableCell className="font-semibold">KES {receipt.total_amount.toFixed(2)}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="uppercase">{receipt.payment_method}</Badge>
                    </TableCell>
                    <TableCell>{receipt.cashier_name}</TableCell>
                    <TableCell>
                      <Button size="sm" onClick={() => handleSelectReceipt(receipt)} className="uppercase font-semibold">
                        <Plus className="h-4 w-4 mr-1" />
                        CREDIT NOTE
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
                {filteredReceipts.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center text-muted-foreground py-8 uppercase">
                      NO RECEIPTS FOUND
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </ScrollArea>
        </CardContent>
      </Card>

      {/* Create Credit Note Dialog */}
      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="uppercase font-semibold">CREATE CREDIT NOTE</DialogTitle>
          </DialogHeader>
          
          {selectedReceipt && (
            <div className="space-y-4">
              {/* Receipt Info */}
              <div className="p-3 bg-muted rounded-lg">
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div><span className="text-muted-foreground uppercase">RECEIPT:</span> {selectedReceipt.id.slice(0, 8)}...</div>
                  <div><span className="text-muted-foreground uppercase">DATE:</span> {format(new Date(selectedReceipt.created_at), 'dd/MM/yyyy HH:mm')}</div>
                  <div><span className="text-muted-foreground uppercase">AMOUNT:</span> KES {selectedReceipt.total_amount.toFixed(2)}</div>
                  <div><span className="text-muted-foreground uppercase">CASHIER:</span> {selectedReceipt.cashier_name}</div>
                </div>
              </div>

              {/* Credit Note Type */}
              <div>
                <Label className="uppercase font-semibold text-xs">CREDIT NOTE TYPE *</Label>
                <div className="flex gap-2 mt-1">
                  <Button
                    variant={creditNoteType === 'return' ? 'default' : 'outline'}
                    onClick={() => setCreditNoteType('return')}
                    className="flex-1 uppercase font-semibold"
                  >
                    <RotateCcw className="h-4 w-4 mr-2" />
                    RETURN (REFUND)
                  </Button>
                  <Button
                    variant={creditNoteType === 'exchange' ? 'default' : 'outline'}
                    onClick={() => setCreditNoteType('exchange')}
                    className="flex-1 uppercase font-semibold"
                  >
                    <ArrowLeftRight className="h-4 w-4 mr-2" />
                    EXCHANGE
                  </Button>
                </div>
              </div>

              {/* Select Items with Return Quantity */}
              <div>
                <Label className="uppercase font-semibold text-xs">SELECT ITEMS TO {creditNoteType === 'return' ? 'RETURN' : 'EXCHANGE'} *</Label>
                <div className="mt-2 space-y-2">
                  {receiptItems.map((item) => {
                    const isSelected = selectedItemIds.includes(item.id);
                    return (
                      <div 
                        key={item.id}
                        className={`p-3 border rounded-lg cursor-pointer transition-colors ${
                          isSelected 
                            ? 'border-primary bg-primary/5' 
                            : 'hover:border-muted-foreground'
                        }`}
                        onClick={() => {
                          if (isSelected) {
                            setSelectedItemIds(selectedItemIds.filter(id => id !== item.id));
                          } else {
                            setSelectedItemIds([...selectedItemIds, item.id]);
                          }
                        }}
                      >
                        <div className="flex justify-between items-center">
                          <div>
                            <p className="font-medium">{item.product_name}</p>
                            <p className="text-xs text-muted-foreground">
                              PURCHASED: {item.quantity} × KES {item.unit_price.toFixed(2)}
                            </p>
                            <p className="text-xs text-orange-600 font-semibold">
                              RETURNABLE: {item.quantity}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="font-bold">KES {item.total_price.toFixed(2)}</p>
                            {isSelected && (
                              <Badge className="uppercase bg-emerald-600">SELECTED</Badge>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Exchange Product Selection */}
              {creditNoteType === 'exchange' && (
                <div>
                  <Label className="uppercase font-semibold text-xs">SELECT EXCHANGE PRODUCT *</Label>
                  <Select value={exchangeProductId} onValueChange={setExchangeProductId}>
                    <SelectTrigger className="uppercase">
                      <SelectValue placeholder="SELECT PRODUCT" />
                    </SelectTrigger>
                    <SelectContent>
                      {products.map(p => (
                        <SelectItem key={p.id} value={p.id} className="uppercase">
                          {p.code} - {p.name} (KES {p.price.toFixed(2)})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {/* Notes */}
              <div>
                <Label className="uppercase font-semibold text-xs">NOTES</Label>
                <Textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="ENTER NOTES..."
                  className="uppercase"
                />
              </div>

              {/* Summary */}
              {selectedItemIds.length > 0 && (
                <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg">
                  <div className="flex justify-between items-center">
                    <span className="font-semibold uppercase">
                      {creditNoteType === 'return' ? 'REFUND AMOUNT' : 'EXCHANGE VALUE'}:
                    </span>
                    <span className="text-xl font-bold">
                      KES {receiptItems
                        .filter(item => selectedItemIds.includes(item.id))
                        .reduce((sum, item) => sum + item.total_price, 0)
                        .toFixed(2)}
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreateDialog(false)} className="uppercase font-semibold">
              CANCEL
            </Button>
            <Button 
              onClick={handleCreateCreditNote} 
              disabled={isSubmitting || selectedItemIds.length === 0}
              className="uppercase font-semibold"
            >
              {isSubmitting ? "PROCESSING..." : "CREATE CREDIT NOTE"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};