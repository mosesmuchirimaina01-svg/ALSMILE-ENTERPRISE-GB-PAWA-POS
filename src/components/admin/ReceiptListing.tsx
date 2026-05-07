import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { DataTable } from '@/components/ui/data-table';
import { Receipt, Search, Eye, Printer, Download } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { ActionModal } from '@/components/ui/action-modal';

interface SaleItem {
  id: string;
  product_id: string;
  quantity: number;
  unit_price: number;
  total_price: number;
  product_name?: string;
}

interface SaleRecord {
  id: string;
  total_amount: number;
  payment_method: string;
  created_at: string;
  cashier_id: string;
  cashier_name?: string;
  items?: SaleItem[];
}

export const ReceiptListing: React.FC = () => {
  const { profile, selectedCompany } = useAuth();
  const [receipts, setReceipts] = useState<SaleRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [dateFrom, setDateFrom] = useState(new Date().toISOString().split('T')[0]);
  const [dateTo, setDateTo] = useState(new Date().toISOString().split('T')[0]);
  const [selectedReceipt, setSelectedReceipt] = useState<SaleRecord | null>(null);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [receiptItems, setReceiptItems] = useState<SaleItem[]>([]);

  useEffect(() => {
    if (selectedCompany?.id) {
      fetchReceipts();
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
        cashier_id: sale.cashier_id,
        cashier_name: (sale.profiles as any)?.full_name || 'Unknown',
      })) || [];

      setReceipts(transformedData);
    } catch (error) {
      console.error('Error fetching receipts:', error);
    } finally {
      setLoading(false);
    }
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
        ...item,
        product_name: (item.products as any)?.name || 'Unknown Product',
      })) || [];

      setReceiptItems(items);
    } catch (error) {
      console.error('Error fetching receipt items:', error);
    }
  };

  const handleViewReceipt = async (receipt: SaleRecord) => {
    setSelectedReceipt(receipt);
    await fetchReceiptItems(receipt.id);
    setShowDetailModal(true);
  };

  const handlePrintReceipt = (receipt: SaleRecord) => {
    // Create print window with receipt content
    const printWindow = window.open('', '', 'width=300,height=600');
    if (printWindow) {
      printWindow.document.write(`
        <html>
          <head>
            <title>Receipt #${receipt.id.slice(0, 8)}</title>
            <style>
              body {
                font-family: 'Courier New', monospace;
                font-size: 12px;
                padding: 10px;
                max-width: 280px;
                margin: 0 auto;
              }
              .header { text-align: center; margin-bottom: 10px; }
              .company { font-size: 16px; font-weight: bold; }
              .divider { border-top: 1px dashed #000; margin: 8px 0; }
              .row { display: flex; justify-content: space-between; margin: 4px 0; }
              .total { font-weight: bold; font-size: 14px; }
            </style>
          </head>
          <body>
            <div class="header">
              <div class="company">${selectedCompany?.name || 'GB PAWA POS'}</div>
              <div>TAX INVOICE</div>
            </div>
            <div class="divider"></div>
            <div class="row"><span>Receipt #:</span><span>${receipt.id.slice(0, 8)}</span></div>
            <div class="row"><span>Date:</span><span>${new Date(receipt.created_at).toLocaleDateString()}</span></div>
            <div class="row"><span>Time:</span><span>${new Date(receipt.created_at).toLocaleTimeString()}</span></div>
            <div class="row"><span>Cashier:</span><span>${receipt.cashier_name}</span></div>
            <div class="divider"></div>
            <div class="row total"><span>TOTAL:</span><span>KES ${receipt.total_amount.toFixed(2)}</span></div>
            <div class="row"><span>Payment:</span><span>${receipt.payment_method.toUpperCase()}</span></div>
            <div class="divider"></div>
            <div style="text-align:center;margin-top:15px;font-size:10px;">
              <div>Thank you for shopping with us!</div>
              <div>Powered by GB PAWA POS</div>
            </div>
          </body>
        </html>
      `);
      printWindow.document.close();
      printWindow.focus();
      printWindow.print();
      printWindow.close();
    }
  };

  const filteredReceipts = receipts.filter(receipt =>
    receipt.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
    receipt.cashier_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    receipt.payment_method.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg flex items-center gap-2">
            <Receipt className="h-5 w-5" />
            Receipt Listing
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Filters */}
          <div className="flex flex-wrap gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search receipts..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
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
            <Button variant="outline" onClick={fetchReceipts}>
              <Search className="h-4 w-4 mr-2" />
              Search
            </Button>
          </div>

          {/* Receipts Table */}
          <DataTable
            data={filteredReceipts}
            columns={[
              {
                key: 'id',
                header: 'Receipt #',
                cell: (receipt) => (
                  <span className="font-mono text-xs">{receipt.id.slice(0, 8)}...</span>
                ),
              },
              {
                key: 'created_at',
                header: 'Date/Time',
                cell: (receipt) => (
                  <div className="text-xs">
                    <div>{new Date(receipt.created_at).toLocaleDateString()}</div>
                    <div className="text-muted-foreground">
                      {new Date(receipt.created_at).toLocaleTimeString()}
                    </div>
                  </div>
                ),
              },
              {
                key: 'total_amount',
                header: 'Amount',
                cell: (receipt) => (
                  <span className="font-semibold">KES {receipt.total_amount.toFixed(2)}</span>
                ),
                className: "text-right"
              },
              {
                key: 'payment_method',
                header: 'Payment',
                cell: (receipt) => (
                  <Badge variant="outline">{receipt.payment_method.toUpperCase()}</Badge>
                ),
              },
              {
                key: 'cashier_name',
                header: 'Cashier',
                cell: (receipt) => receipt.cashier_name,
              },
              {
                key: 'actions',
                header: 'Actions',
                cell: (receipt) => (
                  <div className="flex gap-1">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleViewReceipt(receipt)}
                    >
                      <Eye className="h-4 w-4" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handlePrintReceipt(receipt)}
                    >
                      <Printer className="h-4 w-4" />
                    </Button>
                  </div>
                ),
                className: "w-24"
              },
            ]}
            compact={true}
            maxHeight="400px"
            emptyMessage="No receipts found"
          />
        </CardContent>
      </Card>

      {/* Receipt Detail Modal */}
      <ActionModal
        open={showDetailModal}
        onOpenChange={setShowDetailModal}
        title={`Receipt #${selectedReceipt?.id.slice(0, 8)}...`}
        description={selectedReceipt ? `${new Date(selectedReceipt.created_at).toLocaleString()}` : ''}
        size="md"
        secondaryAction={{
          label: "Close",
          onClick: () => setShowDetailModal(false)
        }}
        primaryAction={{
          label: "Print",
          onClick: () => selectedReceipt && handlePrintReceipt(selectedReceipt)
        }}
      >
        {selectedReceipt && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-medium text-muted-foreground">Cashier</label>
                <p className="text-sm">{selectedReceipt.cashier_name}</p>
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Payment Method</label>
                <p className="text-sm">{selectedReceipt.payment_method.toUpperCase()}</p>
              </div>
            </div>

            {/* Items */}
            <div>
              <label className="text-xs font-medium text-muted-foreground">Items</label>
              <div className="mt-2 space-y-2">
                {receiptItems.map((item) => (
                  <div key={item.id} className="flex justify-between text-sm p-2 bg-muted/50 rounded">
                    <span>{item.product_name} x{item.quantity}</span>
                    <span className="font-medium">KES {Number(item.total_price).toFixed(2)}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-2 border-t">
              <div className="flex justify-between text-lg font-bold">
                <span>Total</span>
                <span>KES {selectedReceipt.total_amount.toFixed(2)}</span>
              </div>
            </div>
          </div>
        )}
      </ActionModal>
    </div>
  );
};
