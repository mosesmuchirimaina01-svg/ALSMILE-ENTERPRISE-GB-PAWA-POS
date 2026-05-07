import React, { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Search, Plus, Trash2, Package, Save, Eye, ArrowLeft, AlertCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { logAudit } from "@/lib/auditLog";
import { DocumentType } from "./StockDocumentDialog";

interface Product {
  id: string;
  name: string;
  code: string;
  stock_quantity: number;
  price: number;
  cost_price: number | null;
  supplier_id: string | null;
}

interface DocumentItem {
  productId: string;
  productName: string;
  productCode: string;
  currentStock: number;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  totalCost: number;
  newBuyingPrice: number;
}

interface StockDocumentWorkspaceProps {
  documentType: DocumentType;
  supplierId: string;
  supplierName: string;
  documentDate: string;
  documentNumber: string;
  onBack: () => void;
  onComplete: () => void;
}

export const StockDocumentWorkspace: React.FC<StockDocumentWorkspaceProps> = ({
  documentType,
  supplierId,
  supplierName,
  documentDate,
  documentNumber,
  onBack,
  onComplete
}) => {
  const { toast } = useToast();
  const { selectedCompany, profile } = useAuth();
  
  const [products, setProducts] = useState<Product[]>([]);
  const [items, setItems] = useState<DocumentItem[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [searchCode, setSearchCode] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showStockPopup, setShowStockPopup] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [quantityInput, setQuantityInput] = useState("");
  const [totalCostInput, setTotalCostInput] = useState("");
  const [showSummary, setShowSummary] = useState(false);

  useEffect(() => {
    fetchSupplierProducts();
  }, [supplierId, selectedCompany]);

  const fetchSupplierProducts = async () => {
    if (!selectedCompany?.id) return;
    setLoading(true);

    try {
      let query = supabase
        .from('products')
        .select('id, name, code, stock_quantity, price, cost_price, supplier_id')
        .eq('company_id', selectedCompany.id)
        .eq('is_active', true)
        .order('name');

      if (supplierId) {
        query = query.eq('supplier_id', supplierId);
      }

      const { data, error } = await query;

      if (error) throw error;
      setProducts(data || []);
    } catch (error) {
      console.error('Error fetching products:', error);
      toast({ title: "ERROR", description: "Failed to fetch products", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const getTitle = () => {
    switch (documentType) {
      case 'grn': return 'GOODS RECEIVED NOTE';
      case 'grt': return 'GOODS RETURN NOTE';
      case 'order': return 'PURCHASE ORDER';
      default: return 'STOCK DOCUMENT';
    }
  };

  const filteredProducts = products.filter(p => {
    const matchesName = !searchTerm || p.name.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCode = !searchCode || p.code.toLowerCase().includes(searchCode.toLowerCase());
    return matchesName && matchesCode;
  });

  const handleSelectProduct = (product: Product) => {
    // Check if already in items
    if (items.some(item => item.productId === product.id)) {
      toast({ title: "ALREADY ADDED", description: "This product is already in the list", variant: "destructive" });
      return;
    }
    
    setSelectedProduct(product);
    setQuantityInput("");
    setShowStockPopup(true);
  };

  const handleAddItem = () => {
    if (!selectedProduct || !quantityInput || parseInt(quantityInput) <= 0) {
      toast({ title: "ERROR", description: "Enter a valid quantity", variant: "destructive" });
      return;
    }

    const quantity = parseInt(quantityInput);
    const existingCostPrice = selectedProduct.cost_price || selectedProduct.price || 0;
    
    // For GRT, check if there's enough stock
    if (documentType === 'grt' && quantity > selectedProduct.stock_quantity) {
      toast({ title: "INSUFFICIENT STOCK", description: `Only ${selectedProduct.stock_quantity} available`, variant: "destructive" });
      return;
    }

    let totalCost: number;
    let newBuyingPrice: number;

    if (documentType === 'grn' && totalCostInput && parseFloat(totalCostInput) > 0) {
      // Weighted average calculation for GRN
      totalCost = parseFloat(totalCostInput);
      const existingQty = selectedProduct.stock_quantity;
      const existingValue = existingQty * existingCostPrice;
      newBuyingPrice = (existingValue + totalCost) / (existingQty + quantity);
    } else {
      totalCost = quantity * existingCostPrice;
      newBuyingPrice = existingCostPrice;
    }

    const newItem: DocumentItem = {
      productId: selectedProduct.id,
      productName: selectedProduct.name,
      productCode: selectedProduct.code,
      currentStock: selectedProduct.stock_quantity,
      quantity,
      unitPrice: newBuyingPrice,
      totalPrice: totalCost,
      totalCost,
      newBuyingPrice,
    };

    setItems([...items, newItem]);
    setShowStockPopup(false);
    setSelectedProduct(null);
    setQuantityInput("");
    setTotalCostInput("");
  };

  const handleRemoveItem = (productId: string) => {
    setItems(items.filter(item => item.productId !== productId));
  };

  const handleUpdateQuantity = (productId: string, newQuantity: number) => {
    if (newQuantity <= 0) return;
    
    setItems(items.map(item => {
      if (item.productId === productId) {
        return {
          ...item,
          quantity: newQuantity,
          totalPrice: newQuantity * item.unitPrice
        };
      }
      return item;
    }));
  };

  const calculateTotal = () => {
    return items.reduce((sum, item) => sum + item.totalPrice, 0);
  };

  const handleSave = async () => {
    if (items.length === 0) {
      toast({ title: "ERROR", description: "Add at least one item", variant: "destructive" });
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

      // Process each item
      for (const item of items) {
        const product = products.find(p => p.id === item.productId);
        if (!product) continue;

        let newStock = product.stock_quantity;
        let movementType = '';
        let movementReason = '';

        switch (documentType) {
          case 'grn':
            newStock = product.stock_quantity + item.quantity;
            movementType = 'in';
            movementReason = `GRN: ${documentNumber}`;
            break;
          case 'grt':
            newStock = Math.max(0, product.stock_quantity - item.quantity);
            movementType = 'out';
            movementReason = `GRT: ${documentNumber}`;
            break;
          case 'order':
            // Orders don't affect stock until converted to GRN
            movementReason = `PO: ${documentNumber} (Pending)`;
            break;
        }

        // Update stock for GRN and GRT
        if (documentType !== 'order') {
          const updateData: any = { stock_quantity: newStock };
          
          // For GRN, also update buying price (weighted average)
          if (documentType === 'grn' && item.newBuyingPrice > 0) {
            updateData.cost_price = Math.round(item.newBuyingPrice * 100) / 100;
          }

          const { error: updateError } = await supabase
            .from('products')
            .update(updateData)
            .eq('id', item.productId);

          if (updateError) throw updateError;

          // Log stock movement
          await supabase.from('stock_movements').insert({
            product_id: item.productId,
            movement_type: movementType,
            quantity: documentType === 'grn' ? item.quantity : -item.quantity,
            reason: movementReason,
            user_id: profileData.id,
            company_id: selectedCompany?.id
          });
        }

        // Create stock adjustment record (only for GRN/GRT, not orders)
        if (documentType !== 'order') {
          await supabase.from('stock_adjustments').insert({
            product_id: item.productId,
            adjustment_type: documentType === 'grn' ? 'IN' : 'OUT',
            quantity: item.quantity,
          reason: movementReason,
          adjusted_by: profileData.id,
          company_id: selectedCompany?.id,
            notes: `Document: ${documentNumber}, Supplier: ${supplierName}, Unit Price: ${item.unitPrice}`
          });
        }
      }

      // Create invoice record and get ID back
      const { data: invoiceData, error: invoiceError } = await supabase.from('invoices').insert({
        invoice_number: documentNumber,
        supplier_id: supplierId,
        invoice_date: documentDate,
        total_amount: calculateTotal(),
        status: documentType === 'order' ? 'pending' : 'processed',
        company_id: selectedCompany?.id,
        created_by: profileData.id
      }).select('id').single();

      if (invoiceError) throw invoiceError;

      // Insert invoice items so they appear in reprint
      if (invoiceData) {
        const invoiceItems = items.map(item => ({
          invoice_id: invoiceData.id,
          product_id: item.productId,
          quantity: item.quantity,
          unit_price: item.unitPrice,
          total_price: item.totalPrice,
          company_id: selectedCompany?.id
        }));

        const { error: itemsError } = await supabase.from('invoice_items').insert(invoiceItems);
        if (itemsError) throw itemsError;
      }

      // Create Accounts Payable entry for GRN (GRN = supplier invoice - increases payable)
      if (documentType === 'grn' && supplierId) {
        const total = calculateTotal();
        await supabase.from('accounts_payable').insert({
          company_id: selectedCompany?.id,
          supplier_id: supplierId,
          invoice_number: documentNumber,
          invoice_date: documentDate,
          due_date: null,
          original_amount: total,
          paid_amount: 0,
          balance: total,
          status: 'pending',
          notes: `Auto-created from GRN ${documentNumber}`,
        });
        // Record debit in supplier ledger
        await supabase.from('supplier_ledger').insert({
          supplier_id: supplierId,
          entry_date: documentDate,
          reference: documentNumber,
          description: `Goods received - ${items.length} item(s)`,
          debit_amount: total,
          credit_amount: 0,
          balance: 0,
          reference_type: 'grn',
          company_id: selectedCompany?.id,
        });
      }

      // GRT reduces supplier payable - record credit note
      if (documentType === 'grt' && supplierId) {
        const total = calculateTotal();
        // Find existing pending AP for this supplier and reduce it, or create a credit note
        const { data: pendingAP } = await supabase
          .from('accounts_payable')
          .select('id, original_amount, paid_amount, balance')
          .eq('company_id', selectedCompany?.id)
          .eq('supplier_id', supplierId)
          .eq('status', 'pending')
          .order('created_at', { ascending: true })
          .limit(1);

        if (pendingAP && pendingAP.length > 0) {
          const ap = pendingAP[0];
          const currentBalance = Number(ap.original_amount) - Number(ap.paid_amount || 0);
          const newPaid = Math.min(Number(ap.paid_amount || 0) + total, Number(ap.original_amount));
          const newBalance = Number(ap.original_amount) - newPaid;
          await supabase.from('accounts_payable').update({
            paid_amount: newPaid,
            balance: newBalance,
            status: newBalance <= 0 ? 'paid' : 'partial',
            notes: `${ap.balance ? '' : ''}Return applied: ${documentNumber}`,
          }).eq('id', ap.id);
        } else {
          // No pending AP - create a credit note (negative payable)
          await supabase.from('accounts_payable').insert({
            company_id: selectedCompany?.id,
            supplier_id: supplierId,
            invoice_number: documentNumber,
            invoice_date: documentDate,
            original_amount: 0,
            paid_amount: total,
            balance: -total,
            status: 'credit',
            notes: `Credit from GRT ${documentNumber}`,
          });
        }
        // Record credit in supplier ledger
        await supabase.from('supplier_ledger').insert({
          supplier_id: supplierId,
          entry_date: documentDate,
          reference: documentNumber,
          description: `Goods returned - ${items.length} item(s)`,
          debit_amount: 0,
          credit_amount: total,
          balance: 0,
          reference_type: 'grt',
          company_id: selectedCompany?.id,
        });
      }

      // Audit log
      await logAudit({
        action: 'create',
        entityType: documentType.toUpperCase(),
        entityId: invoiceData?.id,
        newValues: { documentNumber, supplierName, itemsCount: items.length, total: calculateTotal() },
        companyId: selectedCompany?.id,
      });

      toast({ 
        title: "SUCCESS", 
        description: `${getTitle()} saved successfully. ${documentType !== 'order' ? 'Stock updated.' : 'Stock will update when converted to GRN.'}` 
      });

      onComplete();
    } catch (error: any) {
      console.error('Save error:', error);
      toast({ title: "ERROR", description: error.message || "Failed to save document", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="h-full flex flex-col gap-2 p-2">
      {/* Header */}
      <div className="flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={onBack} className="h-8">
            <ArrowLeft className="h-4 w-4 mr-1" /> BACK
          </Button>
          <div>
            <h2 className="text-sm font-bold uppercase">{getTitle()}</h2>
            <div className="flex items-center gap-4 text-[10px] text-muted-foreground">
              <span>DOC: <span className="font-mono font-semibold">{documentNumber}</span></span>
              <span>SUPPLIER: <span className="font-semibold">{supplierName}</span></span>
              <span>DATE: <span className="font-semibold">{documentDate}</span></span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={documentType === 'grn' ? 'default' : documentType === 'grt' ? 'destructive' : 'secondary'} className="uppercase">
            {documentType === 'grn' ? 'STOCK IN' : documentType === 'grt' ? 'STOCK OUT' : 'ORDER'}
          </Badge>
          <Button variant="outline" size="sm" onClick={() => setShowSummary(true)} disabled={items.length === 0} className="h-8 uppercase">
            <Eye className="h-3 w-3 mr-1" /> VIEW SUMMARY
          </Button>
          <Button size="sm" onClick={handleSave} disabled={saving || items.length === 0} className="h-8 uppercase font-semibold">
            <Save className="h-3 w-3 mr-1" /> {saving ? "SAVING..." : "SAVE"}
          </Button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 grid grid-cols-2 gap-2 min-h-0 overflow-hidden">
        {/* Product Selection */}
        <Card className="flex flex-col overflow-hidden">
          <CardHeader className="py-2 px-3 shrink-0">
            <CardTitle className="text-xs uppercase font-semibold flex items-center gap-2">
              <Package className="h-3 w-3" /> SELECT PRODUCTS
            </CardTitle>
            <div className="grid grid-cols-2 gap-2 mt-2">
              <div>
                <Input
                  placeholder="SEARCH BY NAME..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="h-7 text-[10px] uppercase"
                />
              </div>
              <div>
                <Input
                  placeholder="SEARCH BY CODE..."
                  value={searchCode}
                  onChange={(e) => setSearchCode(e.target.value)}
                  className="h-7 text-[10px] uppercase"
                />
              </div>
            </div>
          </CardHeader>
          <CardContent className="flex-1 overflow-hidden p-0">
            {loading ? (
              <div className="text-center py-4 text-xs uppercase">LOADING PRODUCTS...</div>
            ) : filteredProducts.length === 0 ? (
              <div className="text-center py-4 text-xs text-muted-foreground uppercase">
                NO PRODUCTS FOUND FOR THIS SUPPLIER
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
                      const isAdded = items.some(item => item.productId === product.id);
                      return (
                        <TableRow key={product.id} className={isAdded ? 'bg-muted/50' : ''}>
                          <TableCell className="text-[10px] px-2 py-1 font-mono">{product.code}</TableCell>
                          <TableCell className="text-[10px] px-2 py-1 font-medium">{product.name}</TableCell>
                          <TableCell className="text-[10px] px-2 py-1 text-right font-bold">{product.stock_quantity}</TableCell>
                          <TableCell className="text-[10px] px-2 py-1 text-right">KES {(product.cost_price || 0).toFixed(0)}</TableCell>
                          <TableCell className="text-[10px] px-2 py-1">
                            <Button
                              variant={isAdded ? "secondary" : "default"}
                              size="sm"
                              className="h-5 w-5 p-0"
                              onClick={() => handleSelectProduct(product)}
                              disabled={isAdded}
                            >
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
              <span>SELECTED ITEMS ({items.length})</span>
              <span className="text-primary">TOTAL: KES {calculateTotal().toLocaleString()}</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="flex-1 overflow-hidden p-0">
            {items.length === 0 ? (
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
                    {items.map((item) => (
                      <TableRow key={item.productId}>
                        <TableCell className="text-[10px] px-2 py-1">
                          <div className="font-medium">{item.productName}</div>
                          <div className="text-muted-foreground font-mono">{item.productCode}</div>
                        </TableCell>
                        <TableCell className="text-[10px] px-2 py-1">
                          <Input
                            type="number"
                            min="1"
                            value={item.quantity}
                            onChange={(e) => handleUpdateQuantity(item.productId, parseInt(e.target.value) || 0)}
                            className="h-6 w-16 text-center text-[10px] mx-auto"
                          />
                        </TableCell>
                        <TableCell className="text-[10px] px-2 py-1 text-right">{item.unitPrice.toFixed(0)}</TableCell>
                        <TableCell className="text-[10px] px-2 py-1 text-right font-bold">{item.totalPrice.toLocaleString()}</TableCell>
                        <TableCell className="text-[10px] px-2 py-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-5 w-5 p-0 text-red-600 hover:text-red-700"
                            onClick={() => handleRemoveItem(item.productId)}
                          >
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

      {/* Stock Popup Dialog - Enhanced with Weighted Average */}
      <Dialog open={showStockPopup} onOpenChange={setShowStockPopup}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-sm uppercase">
              {documentType === 'grn' ? '📦 RECEIVE STOCK (GRN)' : documentType === 'grt' ? '↩️ RETURN STOCK (GRT)' : 'ADD ITEM'}
            </DialogTitle>
          </DialogHeader>
          {selectedProduct && (() => {
            const qty = parseInt(quantityInput) || 0;
            const cost = parseFloat(totalCostInput) || 0;
            const existingCost = selectedProduct.cost_price || selectedProduct.price || 0;
            const existingQty = selectedProduct.stock_quantity;
            const weightedAvg = qty > 0 && cost > 0
              ? ((existingQty * existingCost) + cost) / (existingQty + qty)
              : existingCost;

            return (
              <div className="space-y-4">
                <div className="p-3 bg-muted rounded-lg">
                  <div className="text-xs text-muted-foreground uppercase">PRODUCT</div>
                  <div className="font-semibold">{selectedProduct.name}</div>
                  <div className="text-xs font-mono text-muted-foreground">{selectedProduct.code}</div>
                </div>
                
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 bg-blue-50 rounded-lg text-center">
                    <div className="text-[10px] text-blue-600 uppercase">CURRENT STOCK</div>
                    <div className="text-xl font-bold text-blue-700">{selectedProduct.stock_quantity}</div>
                  </div>
                  <div className="p-3 bg-amber-50 rounded-lg text-center">
                    <div className="text-[10px] text-amber-600 uppercase">CURRENT COST</div>
                    <div className="text-xl font-bold text-amber-700">KES {existingCost.toFixed(0)}</div>
                  </div>
                </div>

                <div>
                  <Label className="text-xs uppercase font-semibold">
                    QUANTITY TO {documentType === 'grt' ? 'RETURN' : 'RECEIVE'} *
                  </Label>
                  <Input
                    type="number"
                    min="1"
                    max={documentType === 'grt' ? selectedProduct.stock_quantity : undefined}
                    value={quantityInput}
                    onChange={(e) => setQuantityInput(e.target.value)}
                    className="h-10 text-lg font-bold text-center"
                    placeholder="0"
                    autoFocus
                  />
                  {documentType === 'grt' && parseInt(quantityInput) > selectedProduct.stock_quantity && (
                    <p className="text-[10px] text-red-600 mt-1 uppercase">EXCEEDS AVAILABLE STOCK</p>
                  )}
                </div>

                {documentType === 'grn' && (
                  <>
                    <div>
                      <Label className="text-xs uppercase font-semibold">
                        TOTAL COST (FOR ALL {qty || '...'} ITEMS) *
                      </Label>
                      <Input
                        type="number"
                        min="0"
                        step="0.01"
                        value={totalCostInput}
                        onChange={(e) => setTotalCostInput(e.target.value)}
                        className="h-10 text-lg font-bold text-center"
                        placeholder="e.g. 5000"
                      />
                    </div>

                    {qty > 0 && cost > 0 && (
                      <div className="p-3 bg-emerald-50 rounded-lg border border-emerald-200">
                        <div className="text-[10px] text-emerald-700 uppercase font-semibold mb-2">📊 WEIGHTED AVERAGE CALCULATION</div>
                        <div className="grid grid-cols-2 gap-2 text-xs">
                          <div>
                            <span className="text-muted-foreground">Existing Value:</span>
                            <span className="font-semibold ml-1">KES {(existingQty * existingCost).toLocaleString()}</span>
                          </div>
                          <div>
                            <span className="text-muted-foreground">New Cost:</span>
                            <span className="font-semibold ml-1">KES {cost.toLocaleString()}</span>
                          </div>
                          <div>
                            <span className="text-muted-foreground">New Total Qty:</span>
                            <span className="font-semibold ml-1">{existingQty + qty}</span>
                          </div>
                          <div>
                            <span className="text-muted-foreground">Unit Cost/Item:</span>
                            <span className="font-semibold ml-1">KES {(cost / qty).toFixed(2)}</span>
                          </div>
                        </div>
                        <div className="mt-2 pt-2 border-t border-emerald-200 flex justify-between items-center">
                          <span className="text-xs font-semibold text-emerald-800 uppercase">NEW BUYING PRICE:</span>
                          <span className="text-lg font-bold text-emerald-700">KES {weightedAvg.toFixed(2)}</span>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            );
          })()}
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => { setShowStockPopup(false); setTotalCostInput(""); }} className="uppercase">
              CANCEL
            </Button>
            <Button size="sm" onClick={handleAddItem} className="uppercase font-semibold bg-emerald-600 hover:bg-emerald-700">
              ADD ITEM
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Summary Dialog */}
      <Dialog open={showSummary} onOpenChange={setShowSummary}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-sm uppercase">{getTitle()} SUMMARY</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-3 text-xs">
              <div className="p-2 bg-muted rounded">
                <div className="text-muted-foreground uppercase">DOCUMENT</div>
                <div className="font-mono font-semibold">{documentNumber}</div>
              </div>
              <div className="p-2 bg-muted rounded">
                <div className="text-muted-foreground uppercase">SUPPLIER</div>
                <div className="font-semibold">{supplierName}</div>
              </div>
              <div className="p-2 bg-muted rounded">
                <div className="text-muted-foreground uppercase">DATE</div>
                <div className="font-semibold">{documentDate}</div>
              </div>
            </div>
            
            <ScrollArea className="h-48">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-[10px] uppercase">ITEM</TableHead>
                    <TableHead className="text-[10px] text-right uppercase">QTY</TableHead>
                    <TableHead className="text-[10px] text-right uppercase">UNIT</TableHead>
                    <TableHead className="text-[10px] text-right uppercase">TOTAL</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((item) => (
                    <TableRow key={item.productId}>
                      <TableCell className="text-[10px]">{item.productName}</TableCell>
                      <TableCell className="text-[10px] text-right">{item.quantity}</TableCell>
                      <TableCell className="text-[10px] text-right">{item.unitPrice.toFixed(0)}</TableCell>
                      <TableCell className="text-[10px] text-right font-bold">{item.totalPrice.toLocaleString()}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </ScrollArea>

            <div className="flex justify-between items-center p-3 bg-primary/10 rounded-lg">
              <span className="text-sm font-semibold uppercase">GRAND TOTAL</span>
              <span className="text-lg font-bold">KES {calculateTotal().toLocaleString()}</span>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setShowSummary(false)} className="uppercase">
              CLOSE
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
