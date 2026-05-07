import React, { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Plus, Trash2, Save, Send, ArrowLeft, Package, Search, Eye } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { logAudit } from "@/lib/auditLog";

interface OrderLine {
  id: string;
  product_id: string;
  product_name: string;
  product_code: string;
  quantity: number;
  unit_price: number;
  total_price: number;
}

interface Supplier {
  id: string;
  name: string;
}

interface Product {
  id: string;
  name: string;
  code: string;
  price: number;
  cost_price: number | null;
  stock_quantity: number;
}

interface CreateNewOrderProps {
  onOrderCreated?: () => void;
  onBack?: () => void;
}

export const CreateNewOrder: React.FC<CreateNewOrderProps> = ({ onOrderCreated, onBack }) => {
  const { toast } = useToast();
  const { selectedCompany, profile } = useAuth();
  const [orderType, setOrderType] = useState<'purchase' | 'sales'>('purchase');
  const [supplierId, setSupplierId] = useState('');
  const [supplierName, setSupplierName] = useState('');
  const [orderDate, setOrderDate] = useState(new Date().toISOString().split('T')[0]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [lines, setLines] = useState<OrderLine[]>([]);
  const [saving, setSaving] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [searchCode, setSearchCode] = useState('');
  const [showStockPopup, setShowStockPopup] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [quantityInput, setQuantityInput] = useState('');
  const [showSummary, setShowSummary] = useState(false);
  const [documentNumber, setDocumentNumber] = useState('');

  useEffect(() => {
    if (selectedCompany?.id) {
      fetchSuppliers();
      fetchProducts();
      generateDocNumber();
    }
  }, [selectedCompany, orderType]);

  const generateDocNumber = async () => {
    if (!selectedCompany?.id) return;
    const prefix = orderType === 'purchase' ? 'PO' : 'SO';
    const { count } = await supabase
      .from('invoices')
      .select('*', { count: 'exact', head: true })
      .eq('company_id', selectedCompany.id)
      .like('invoice_number', `${prefix}%`);
    setDocumentNumber(`${prefix}-${String((count || 0) + 1).padStart(5, '0')}`);
  };

  const fetchSuppliers = async () => {
    const { data } = await supabase
      .from('suppliers')
      .select('id, name')
      .eq('company_id', selectedCompany!.id)
      .eq('is_active', true)
      .order('name');
    setSuppliers(data || []);
  };

  const fetchProducts = async () => {
    let query = supabase
      .from('products')
      .select('id, name, code, price, cost_price, stock_quantity')
      .eq('company_id', selectedCompany!.id)
      .eq('is_active', true)
      .order('name');

    if (supplierId) {
      query = query.eq('supplier_id', supplierId);
    }

    const { data } = await query;
    setProducts(data || []);
  };

  useEffect(() => {
    if (!selectedCompany?.id) return;
    if (supplierId) {
      const sup = suppliers.find(s => s.id === supplierId);
      setSupplierName(sup?.name || '');
    } else {
      setSupplierName('');
    }
    fetchProducts();
  }, [supplierId, selectedCompany?.id]);

  const filteredProducts = products.filter(p => {
    const matchesName = !searchTerm || p.name.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCode = !searchCode || p.code.toLowerCase().includes(searchCode.toLowerCase());
    return matchesName && matchesCode;
  });

  const handleSelectProduct = (product: Product) => {
    if (lines.some(l => l.product_id === product.id)) {
      toast({ title: "ALREADY ADDED", description: "This product is already in the list", variant: "destructive" });
      return;
    }
    setSelectedProduct(product);
    setQuantityInput('');
    setShowStockPopup(true);
  };

  const handleAddItem = () => {
    if (!selectedProduct || !quantityInput || parseInt(quantityInput) <= 0) {
      toast({ title: "ERROR", description: "Enter a valid quantity", variant: "destructive" });
      return;
    }

    const qty = parseInt(quantityInput);
    const unitPrice = orderType === 'purchase'
      ? Number(selectedProduct.cost_price || selectedProduct.price)
      : Number(selectedProduct.price);

    setLines(prev => [...prev, {
      id: crypto.randomUUID(),
      product_id: selectedProduct.id,
      product_name: selectedProduct.name,
      product_code: selectedProduct.code,
      quantity: qty,
      unit_price: unitPrice,
      total_price: unitPrice * qty,
    }]);

    setShowStockPopup(false);
    setSelectedProduct(null);
    setQuantityInput('');
  };

  const removeLine = (id: string) => {
    setLines(prev => prev.filter(l => l.id !== id));
  };

  const updateLineQty = (id: string, qty: number) => {
    setLines(prev => prev.map(l => l.id === id ? { ...l, quantity: qty, total_price: l.unit_price * qty } : l));
  };

  const updateLinePrice = (id: string, price: number) => {
    setLines(prev => prev.map(l => l.id === id ? { ...l, unit_price: price, total_price: price * l.quantity } : l));
  };

  const grandTotal = lines.reduce((sum, l) => sum + l.total_price, 0);

  const handleSave = async (status: 'pending' | 'draft') => {
    if (!selectedCompany?.id || !profile?.id) return;
    if (!supplierId) {
      toast({ title: "REQUIRED", description: "Please select a supplier/customer", variant: "destructive" });
      return;
    }
    if (lines.length === 0) {
      toast({ title: "REQUIRED", description: "Please add at least one item", variant: "destructive" });
      return;
    }

    setSaving(true);
    try {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) throw new Error('Not authenticated');

      const { data: profileData } = await supabase
        .from('profiles')
        .select('id')
        .eq('user_id', userData.user.id)
        .maybeSingle();

      if (!profileData) throw new Error('Profile not found');

      const { data: invoice, error: invErr } = await supabase
        .from('invoices')
        .insert({
          invoice_number: documentNumber,
          supplier_id: supplierId,
          invoice_date: orderDate,
          total_amount: grandTotal,
          status: 'pending',
          company_id: selectedCompany.id,
          created_by: profileData.id,
        })
        .select('id')
        .single();

      if (invErr) throw invErr;

      const items = lines.map(l => ({
        invoice_id: invoice.id,
        product_id: l.product_id,
        quantity: l.quantity,
        unit_price: l.unit_price,
        total_price: l.total_price,
        company_id: selectedCompany.id,
      }));

      const { error: itemsErr } = await supabase.from('invoice_items').insert(items);
      if (itemsErr) throw itemsErr;

      await logAudit({
        action: 'CREATE',
        entityType: 'order',
        entityId: invoice.id,
        newValues: { order_number: documentNumber, total: grandTotal, type: orderType },
        companyId: selectedCompany.id,
      });

      toast({ title: "ORDER CREATED", description: `${documentNumber} saved successfully` });

      setLines([]);
      setSupplierId('');
      setOrderDate(new Date().toISOString().split('T')[0]);
      generateDocNumber();
      onOrderCreated?.();
    } catch (error: any) {
      console.error('Error creating order:', error);
      toast({ title: "ERROR", description: error.message || "Failed to create order", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="h-full flex flex-col gap-2 p-2">
      {/* Header */}
      <div className="flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          {onBack && (
            <Button variant="ghost" size="sm" onClick={onBack} className="h-8">
              <ArrowLeft className="h-4 w-4 mr-1" /> BACK
            </Button>
          )}
          <div>
            <h2 className="text-sm font-bold uppercase">
              {orderType === 'purchase' ? 'PURCHASE ORDER' : 'SALES ORDER'}
            </h2>
            <div className="flex items-center gap-4 text-[10px] text-muted-foreground">
              <span>DOC: <span className="font-mono font-semibold">{documentNumber}</span></span>
              <span>SUPPLIER: <span className="font-semibold">{supplierName || 'Not selected'}</span></span>
              <span>DATE: <span className="font-semibold">{orderDate}</span></span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="secondary" className="uppercase">{orderType === 'purchase' ? 'PURCHASE' : 'SALES'} ORDER</Badge>
          <Button variant="outline" size="sm" onClick={() => setShowSummary(true)} disabled={lines.length === 0} className="h-8 uppercase">
            <Eye className="h-3 w-3 mr-1" /> VIEW SUMMARY
          </Button>
          <Button variant="outline" onClick={() => handleSave('draft')} disabled={saving || lines.length === 0} className="h-8 text-xs uppercase">
            <Save className="h-3 w-3 mr-1" /> SAVE DRAFT
          </Button>
          <Button onClick={() => handleSave('pending')} disabled={saving || lines.length === 0} className="h-8 text-xs uppercase font-semibold">
            <Send className="h-3 w-3 mr-1" /> {saving ? 'SAVING...' : 'SUBMIT ORDER'}
          </Button>
        </div>
      </div>

      {/* Order Config */}
      <Card className="shrink-0">
        <CardContent className="p-3 grid grid-cols-4 gap-3">
          <div>
            <Label className="text-[10px] uppercase">ORDER TYPE</Label>
            <Select value={orderType} onValueChange={(v: 'purchase' | 'sales') => { setOrderType(v); setSupplierId(''); }}>
              <SelectTrigger className="h-8 text-xs uppercase"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="purchase">PURCHASE ORDER</SelectItem>
                <SelectItem value="sales">SALES ORDER</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-[10px] uppercase">{orderType === 'purchase' ? 'SUPPLIER' : 'CUSTOMER'}</Label>
            <Select value={supplierId} onValueChange={setSupplierId}>
              <SelectTrigger className="h-8 text-xs uppercase"><SelectValue placeholder="SELECT..." /></SelectTrigger>
              <SelectContent>
                {suppliers.map(s => (
                  <SelectItem key={s.id} value={s.id} className="text-xs">{s.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-[10px] uppercase">DATE</Label>
            <Input type="date" value={orderDate} onChange={e => setOrderDate(e.target.value)} className="h-8 text-xs" />
          </div>
          <div>
            <Label className="text-[10px] uppercase">GRAND TOTAL</Label>
            <div className="h-8 flex items-center text-sm font-bold text-primary">
              KES {grandTotal.toLocaleString()}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Main Content - Split view like GRN/GRT */}
      <div className="flex-1 grid grid-cols-2 gap-2 min-h-0 overflow-hidden">
        {/* Product Selection */}
        <Card className="flex flex-col overflow-hidden">
          <CardHeader className="py-2 px-3 shrink-0">
            <CardTitle className="text-xs uppercase font-semibold flex items-center gap-2">
              <Package className="h-3 w-3" /> SELECT PRODUCTS
            </CardTitle>
            <div className="grid grid-cols-2 gap-2 mt-2">
              <Input placeholder="SEARCH BY NAME..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="h-7 text-[10px] uppercase" />
              <Input placeholder="SEARCH BY CODE..." value={searchCode} onChange={(e) => setSearchCode(e.target.value)} className="h-7 text-[10px] uppercase" />
            </div>
          </CardHeader>
          <CardContent className="flex-1 overflow-hidden p-0">
            {!supplierId ? (
              <div className="text-center py-8 text-xs text-muted-foreground uppercase">
                ⚠ SELECT A SUPPLIER FIRST
              </div>
            ) : filteredProducts.length === 0 ? (
              <div className="text-center py-8 text-xs text-muted-foreground uppercase">
                NO PRODUCTS FOUND
              </div>
            ) : (
              <ScrollArea className="h-full">
                <Table>
                  <TableHeader className="sticky top-0 bg-background z-10">
                    <TableRow>
                      <TableHead className="text-[10px] px-2 uppercase">CODE</TableHead>
                      <TableHead className="text-[10px] px-2 uppercase">NAME</TableHead>
                      <TableHead className="text-[10px] px-2 text-right uppercase">STOCK</TableHead>
                      <TableHead className="text-[10px] px-2 text-right uppercase">COST</TableHead>
                      <TableHead className="text-[10px] px-2 w-12"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredProducts.map((product) => {
                      const isAdded = lines.some(l => l.product_id === product.id);
                      return (
                        <TableRow key={product.id} className={isAdded ? 'bg-muted/50' : ''}>
                          <TableCell className="text-[10px] px-2 py-1 font-mono">{product.code}</TableCell>
                          <TableCell className="text-[10px] px-2 py-1 font-medium">{product.name}</TableCell>
                          <TableCell className="text-[10px] px-2 py-1 text-right font-bold">{product.stock_quantity}</TableCell>
                          <TableCell className="text-[10px] px-2 py-1 text-right">KES {(product.cost_price || 0).toFixed(0)}</TableCell>
                          <TableCell className="text-[10px] px-2 py-1">
                            <Button variant={isAdded ? "secondary" : "default"} size="sm" className="h-5 w-5 p-0"
                              onClick={() => handleSelectProduct(product)} disabled={isAdded}>
                              <Plus className="h-3 w-3" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </ScrollArea>
            )}
          </CardContent>
        </Card>

        {/* Selected Items */}
        <Card className="flex flex-col overflow-hidden">
          <CardHeader className="py-2 px-3 shrink-0">
            <CardTitle className="text-xs uppercase font-semibold flex items-center justify-between">
              <span>ORDER ITEMS ({lines.length})</span>
              <span className="text-primary">TOTAL: KES {grandTotal.toLocaleString()}</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="flex-1 overflow-hidden p-0">
            {lines.length === 0 ? (
              <div className="flex items-center justify-center h-full text-muted-foreground text-xs uppercase">
                <div className="text-center">
                  <Package className="h-8 w-8 mx-auto mb-2 opacity-50" />
                  SELECT PRODUCTS TO ADD
                </div>
              </div>
            ) : (
              <ScrollArea className="h-full">
                <Table>
                  <TableHeader className="sticky top-0 bg-background z-10">
                    <TableRow>
                      <TableHead className="text-[10px] px-2 uppercase">PRODUCT</TableHead>
                      <TableHead className="text-[10px] px-2 text-center uppercase">QTY</TableHead>
                      <TableHead className="text-[10px] px-2 text-right uppercase">UNIT</TableHead>
                      <TableHead className="text-[10px] px-2 text-right uppercase">TOTAL</TableHead>
                      <TableHead className="text-[10px] px-2 w-8"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {lines.map(line => (
                      <TableRow key={line.id}>
                        <TableCell className="text-[10px] px-2 py-1">
                          <div className="font-medium">{line.product_name}</div>
                          <div className="text-muted-foreground font-mono">{line.product_code}</div>
                        </TableCell>
                        <TableCell className="text-center px-2 py-1">
                          <Input type="number" min={1} value={line.quantity}
                            onChange={e => updateLineQty(line.id, parseInt(e.target.value) || 1)}
                            className="h-6 w-16 text-[10px] text-center mx-auto" />
                        </TableCell>
                        <TableCell className="text-right px-2 py-1">
                          <Input type="number" min={0} value={line.unit_price}
                            onChange={e => updateLinePrice(line.id, parseFloat(e.target.value) || 0)}
                            className="h-6 w-20 text-[10px] text-right ml-auto" />
                        </TableCell>
                        <TableCell className="text-[10px] px-2 py-1 text-right font-bold">
                          KES {line.total_price.toLocaleString()}
                        </TableCell>
                        <TableCell className="px-2 py-1">
                          <Button variant="ghost" size="sm" onClick={() => removeLine(line.id)} className="h-6 w-6 p-0 text-destructive">
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </ScrollArea>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Quantity Entry Popup */}
      <Dialog open={showStockPopup} onOpenChange={setShowStockPopup}>
        <DialogContent className="sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle className="text-sm uppercase">ADD ITEM TO ORDER</DialogTitle>
          </DialogHeader>
          {selectedProduct && (
            <div className="space-y-3 py-2">
              <div className="p-3 bg-muted rounded">
                <div className="text-xs font-mono">{selectedProduct.code}</div>
                <div className="text-sm font-bold">{selectedProduct.name}</div>
                <div className="text-xs text-muted-foreground mt-1">
                  Current Stock: {selectedProduct.stock_quantity} | 
                  Cost: KES {(selectedProduct.cost_price || selectedProduct.price).toFixed(2)}
                </div>
              </div>
              <div>
                <Label className="text-xs uppercase">QUANTITY</Label>
                <Input type="number" min={1} value={quantityInput}
                  onChange={e => setQuantityInput(e.target.value)}
                  placeholder="Enter quantity" className="h-9"
                  autoFocus onKeyDown={e => e.key === 'Enter' && handleAddItem()} />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowStockPopup(false)} className="text-xs uppercase">CANCEL</Button>
            <Button onClick={handleAddItem} className="text-xs uppercase">
              <Plus className="h-3 w-3 mr-1" /> ADD TO ORDER
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Summary Dialog */}
      <Dialog open={showSummary} onOpenChange={setShowSummary}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle className="text-sm uppercase">ORDER SUMMARY - {documentNumber}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div><span className="text-muted-foreground">Type:</span> <span className="font-bold uppercase">{orderType}</span></div>
              <div><span className="text-muted-foreground">Supplier:</span> <span className="font-bold">{supplierName}</span></div>
              <div><span className="text-muted-foreground">Date:</span> <span className="font-bold">{orderDate}</span></div>
              <div><span className="text-muted-foreground">Items:</span> <span className="font-bold">{lines.length}</span></div>
            </div>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-[10px]">PRODUCT</TableHead>
                  <TableHead className="text-[10px] text-right">QTY</TableHead>
                  <TableHead className="text-[10px] text-right">UNIT PRICE</TableHead>
                  <TableHead className="text-[10px] text-right">TOTAL</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {lines.map(l => (
                  <TableRow key={l.id}>
                    <TableCell className="text-[10px]">{l.product_name}</TableCell>
                    <TableCell className="text-[10px] text-right">{l.quantity}</TableCell>
                    <TableCell className="text-[10px] text-right">KES {l.unit_price.toLocaleString()}</TableCell>
                    <TableCell className="text-[10px] text-right font-bold">KES {l.total_price.toLocaleString()}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <div className="text-right text-sm font-bold">GRAND TOTAL: KES {grandTotal.toLocaleString()}</div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};
