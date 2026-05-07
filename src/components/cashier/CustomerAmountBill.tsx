import React, { useState, useEffect, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { FileText, Printer, Trash2, Plus, Search, Calculator } from 'lucide-react';
import { format } from 'date-fns';
import { money, moneyMul, formatMoney } from '@/lib/money';

interface BillItem {
  id: string;
  productId: string;
  productName: string;
  productCode: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
}

interface Product {
  id: string;
  code: string;
  name: string;
  price: number;
}

export const CustomerAmountBill: React.FC = () => {
  const [items, setItems] = useState<BillItem[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [barcodeInput, setBarcodeInput] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [showProductSearch, setShowProductSearch] = useState(false);
  const [isPrinting, setIsPrinting] = useState(false);
  const [waiterName, setWaiterName] = useState('');
  const [showWaiterPrompt, setShowWaiterPrompt] = useState(false);
  const printRef = useRef<HTMLDivElement>(null);

  const { toast } = useToast();
  const { profile, selectedCompany } = useAuth();

  useEffect(() => {
    if (selectedCompany?.id) {
      fetchProducts();
    }
  }, [selectedCompany]);

  const fetchProducts = async () => {
    if (!selectedCompany?.id) return;
    try {
      const { data, error } = await supabase
        .from('products')
        .select('id, code, name, price')
        .eq('company_id', selectedCompany.id)
        .eq('is_active', true)
        .order('name');

      if (error) throw error;
      setProducts(data || []);
    } catch (error) {
      console.error('Error fetching products:', error);
    }
  };

  const addProduct = (product: Product) => {
    const existing = items.find(i => i.productId === product.id);
    if (existing) {
      setItems(items.map(i =>
        i.productId === product.id
          ? { ...i, quantity: i.quantity + 1, totalPrice: moneyMul(i.unitPrice, i.quantity + 1) }
          : i
      ));
    } else {
      setItems([...items, {
        id: crypto.randomUUID(),
        productId: product.id,
        productName: product.name,
        productCode: product.code,
        quantity: 1,
        unitPrice: money(Number(product.price)),
        totalPrice: money(Number(product.price)),
      }]);
    }
    setBarcodeInput('');
    setSearchTerm('');
    setShowProductSearch(false);
  };

  const handleBarcodeSubmit = () => {
    if (!barcodeInput.trim()) return;
    const product = products.find(p => p.code.toLowerCase() === barcodeInput.toLowerCase());
    if (product) {
      addProduct(product);
    } else {
      toast({ title: 'NOT FOUND', description: 'Product not found', variant: 'destructive' });
    }
  };

  const updateQuantity = (id: string, quantity: number) => {
    if (quantity < 1) return;
    setItems(items.map(i =>
      i.id === id
        ? { ...i, quantity, totalPrice: moneyMul(i.unitPrice, quantity) }
        : i
    ));
  };

  const removeItem = (id: string) => {
    setItems(items.filter(i => i.id !== id));
  };

  const clearAll = () => {
    setItems([]);
  };

  const total = money(items.reduce((sum, i) => sum + i.totalPrice, 0));

  // Save as pending bill - prompt for waiter name first
  const handleSaveAsPending = async () => {
    if (items.length === 0) {
      toast({ title: 'NO ITEMS', description: 'Add items to save', variant: 'destructive' });
      return;
    }
    // Show waiter name prompt
    setShowWaiterPrompt(true);
  };

  const confirmSaveWithWaiter = async () => {
    if (!waiterName.trim()) {
      toast({ title: 'REQUIRED', description: 'Enter waiter name', variant: 'destructive' });
      return;
    }

    if (!profile?.id || !selectedCompany?.id) {
      toast({ title: 'ERROR', description: 'Session error', variant: 'destructive' });
      return;
    }

    try {
      setIsPrinting(true);

      // Create held bill with uncomplicated_sale reason
      const billNumber = `BILL-${Date.now().toString().slice(-8)}`;
      const { data: heldBill, error: billError } = await supabase
        .from('held_bills')
        .insert({
          company_id: selectedCompany.id,
          bill_number: billNumber,
          held_by: profile.id,
          total_amount: total,
          items_count: items.length,
          hold_reason: 'uncomplicated_sale',
          status: 'held',
          customer_name: `Waiter: ${waiterName.trim()}`
        })
        .select()
        .single();

      if (billError) throw billError;

      // Insert held bill items
      const billItems = items.map(item => ({
        held_bill_id: heldBill.id,
        product_id: item.productId,
        quantity: item.quantity,
        unit_price: item.unitPrice,
        total_price: item.totalPrice
      }));

      const { error: itemsError } = await supabase.from('held_bill_items').insert(billItems);
      if (itemsError) throw itemsError;

      // Print the bill
      window.print();

      toast({ 
        title: 'BILL SAVED & PRINTED', 
        description: `Bill ${billNumber} saved as pending. Complete payment in PENDING tab.` 
      });

      // Clear items after save
      setItems([]);
      setWaiterName('');
      setShowWaiterPrompt(false);
    } catch (error) {
      console.error('Error saving bill:', error);
      toast({ title: 'ERROR', description: 'Failed to save bill', variant: 'destructive' });
    } finally {
      setIsPrinting(false);
    }
  };

  const handlePrint = () => {
    if (items.length === 0) {
      toast({ title: 'NO ITEMS', description: 'Add items to print', variant: 'destructive' });
      return;
    }

    setIsPrinting(true);
    setTimeout(() => {
      window.print();
      setIsPrinting(false);
      toast({ title: 'BILL PRINTED', description: 'Customer amount bill printed (information only)' });
    }, 100);
  };

  const filteredProducts = products.filter(p =>
    p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.code.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="h-full flex flex-col gap-3 p-2">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold uppercase flex items-center gap-2">
          <Calculator className="h-4 w-4" />
          CUSTOMER AMOUNT BILL
        </h2>
        <div className="flex gap-1">
          <Button size="sm" variant="outline" onClick={clearAll} className="h-7 text-xs uppercase">
            <Trash2 className="h-3 w-3 mr-1" /> CLEAR
          </Button>
          <Button size="sm" variant="outline" onClick={handlePrint} disabled={items.length === 0 || isPrinting} className="h-7 text-xs uppercase">
            <Printer className="h-3 w-3 mr-1" /> PRINT ONLY
          </Button>
          <Button size="sm" onClick={handleSaveAsPending} disabled={items.length === 0 || isPrinting} className="h-7 text-xs uppercase bg-primary">
            <FileText className="h-3 w-3 mr-1" /> SAVE & PRINT
          </Button>
        </div>
      </div>

      {/* Info Card */}
      <Card className="bg-card/50 border-primary/20">
        <CardContent className="p-3">
          <p className="text-xs text-muted-foreground">
            <strong>PRINT ONLY:</strong> Generate bill for customer info (no sale, no inventory).
            <br />
            <strong className="text-primary">SAVE & PRINT:</strong> Save as pending bill and print. Complete payment in the PENDING tab.
          </p>
        </CardContent>
      </Card>

      <div className="flex gap-3 flex-1">
        {/* Left: Product Entry */}
        <div className="w-1/2 space-y-3">
          {/* Barcode Scanner */}
          <div className="flex gap-2">
            <Input
              placeholder="Scan barcode or enter code..."
              value={barcodeInput}
              onChange={(e) => setBarcodeInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleBarcodeSubmit()}
              className="h-8 text-xs font-mono"
            />
            <Button size="sm" onClick={handleBarcodeSubmit} className="h-8 px-3">
              <Plus className="h-3 w-3" />
            </Button>
          </div>

          {/* Product Search */}
          <Card>
            <CardHeader className="p-2">
              <CardTitle className="text-xs uppercase flex items-center gap-1">
                <Search className="h-3 w-3" /> SEARCH PRODUCTS
              </CardTitle>
            </CardHeader>
            <CardContent className="p-2">
              <Input
                placeholder="Search by name or code..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="h-7 text-xs mb-2"
              />
              <ScrollArea className="h-48">
                <div className="space-y-1">
                  {filteredProducts.slice(0, 20).map(product => (
                    <Button
                      key={product.id}
                      variant="ghost"
                      size="sm"
                      className="w-full justify-between text-xs h-7"
                      onClick={() => addProduct(product)}
                    >
                      <span className="truncate">{product.name}</span>
                      <Badge variant="outline" className="text-xs">
                        KES {Number(product.price).toFixed(0)}
                      </Badge>
                    </Button>
                  ))}
                </div>
              </ScrollArea>
            </CardContent>
          </Card>
        </div>

        {/* Right: Bill Items */}
        <div className="w-1/2 flex flex-col">
          <Card className="flex-1 flex flex-col">
            <CardHeader className="p-2 border-b">
              <CardTitle className="text-xs uppercase flex items-center justify-between">
                <span>BILL ITEMS</span>
                <Badge>{items.length} ITEMS</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0 flex-1">
              <ScrollArea className="h-[calc(100vh-450px)]">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-8">#</TableHead>
                      <TableHead>ITEM</TableHead>
                      <TableHead className="w-16">QTY</TableHead>
                      <TableHead className="text-right w-20">PRICE</TableHead>
                      <TableHead className="w-8"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {items.map((item, index) => (
                      <TableRow key={item.id}>
                        <TableCell className="text-xs">{index + 1}</TableCell>
                        <TableCell className="text-xs">
                          <div className="font-medium">{item.productName}</div>
                          <div className="text-muted-foreground font-mono">{item.productCode}</div>
                        </TableCell>
                        <TableCell>
                          <Input
                            type="number"
                            min="1"
                            value={item.quantity}
                            onChange={(e) => updateQuantity(item.id, parseInt(e.target.value) || 1)}
                            className="h-6 w-14 text-xs text-center"
                          />
                        </TableCell>
                        <TableCell className="text-right font-mono text-xs">
                          {formatMoney(item.totalPrice)}
                        </TableCell>
                        <TableCell>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => removeItem(item.id)}
                            className="h-6 w-6 p-0 text-destructive"
                          >
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                    {items.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={5} className="text-center py-8 text-muted-foreground text-xs">
                          NO ITEMS ADDED
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </ScrollArea>
            </CardContent>
          </Card>

          {/* Total */}
          <Card className="mt-2 bg-primary/5 border-primary/20">
            <CardContent className="p-3">
              <div className="flex justify-between items-center">
                <span className="text-sm font-bold uppercase">TOTAL AMOUNT:</span>
                <span className="text-2xl font-bold text-primary font-mono">
                  KES {formatMoney(total)}
                </span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Print Template (Hidden) */}
      <div className="hidden print:block" ref={printRef}>
        <div className="p-4 max-w-[300px] mx-auto text-center">
          <h2 className="font-bold text-lg">{selectedCompany?.name || 'GB PAWA POS'}</h2>
          <p className="text-xs">POINT OF SALE SYSTEM</p>
          <hr className="my-2" />
          <p className="font-bold text-sm uppercase">CUSTOMER AMOUNT BILL</p>
          <p className="text-xs">{format(new Date(), 'dd/MM/yyyy HH:mm')}</p>
          {waiterName && <p className="text-xs">Waiter: {waiterName}</p>}
          <p className="text-xs">Cashier: {profile?.full_name || 'N/A'}</p>
          <hr className="my-2" />

          <table className="w-full text-xs">
            <thead>
              <tr className="border-b">
                <th className="text-left py-1">ITEM</th>
                <th className="text-center">QTY</th>
                <th className="text-right">PRICE</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item, i) => (
                <tr key={i}>
                  <td className="text-left py-1">{item.productName}</td>
                  <td className="text-center">{item.quantity}</td>
                  <td className="text-right">{formatMoney(item.totalPrice)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <hr className="my-2" />
          <div className="flex justify-between font-bold text-sm">
            <span>TOTAL:</span>
            <span>KES {formatMoney(total)}</span>
          </div>
          <hr className="my-2" />
          <p className="text-xs italic">** FOR INFORMATION ONLY **</p>
          <p className="text-xs italic">This is NOT a sales receipt</p>
          <p className="text-xs mt-2">Thank you for your business!</p>
        </div>
      </div>

      {/* Waiter Name Prompt Dialog */}
      {showWaiterPrompt && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-background border rounded-lg p-6 w-full max-w-sm shadow-xl">
            <h3 className="text-sm font-bold uppercase mb-4">ENTER WAITER NAME</h3>
            <Input
              placeholder="Waiter name..."
              value={waiterName}
              onChange={(e) => setWaiterName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && confirmSaveWithWaiter()}
              className="h-10 mb-4"
              autoFocus
            />
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setShowWaiterPrompt(false)} className="flex-1 text-xs uppercase">
                CANCEL
              </Button>
              <Button onClick={confirmSaveWithWaiter} disabled={isPrinting} className="flex-1 text-xs uppercase bg-emerald-600 hover:bg-emerald-700">
                SAVE & PRINT
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
