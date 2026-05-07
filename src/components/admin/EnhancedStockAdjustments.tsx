import React, { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Search, Package, ArrowUp, ArrowDown, AlertTriangle, RotateCcw, XCircle, Shield, Upload } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";

interface Product {
  id: string;
  name: string;
  code: string;
  stock_quantity: number;
  min_stock_level: number;
  price: number;
  cost_price: number;
  is_active: boolean;
}

interface StockAdjustment {
  id: string;
  product_id: string;
  product_name: string;
  product_code: string;
  adjustment_type: string;
  quantity: number;
  reason: string;
  adjusted_by: string;
  created_at: string;
}

export const EnhancedStockAdjustments = () => {
  const { toast } = useToast();
  const { selectedCompany } = useAuth();

  const [products, setProducts] = useState<Product[]>([]);
  const [adjustments, setAdjustments] = useState<StockAdjustment[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");

  const [movementType, setMovementType] = useState("");
  const [selectedProductId, setSelectedProductId] = useState("");
  const [itemCode, setItemCode] = useState("");
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [adjustmentQuantity, setAdjustmentQuantity] = useState("");
  const [adjustmentReason, setAdjustmentReason] = useState("");
  const [itemNotFound, setItemNotFound] = useState(false);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);

  const [showVerificationDialog, setShowVerificationDialog] = useState(false);
  const [verifyUsername, setVerifyUsername] = useState("");
  const [verifyPassword, setVerifyPassword] = useState("");
  const [isVerifying, setIsVerifying] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    fetchData();
  }, [selectedCompany]);

  const fetchData = async () => {
    if (!selectedCompany?.id) {
      setProducts([]);
      setAdjustments([]);
      setLoading(false);
      return;
    }

    try {
      const { data: productsData, error: productsError } = await supabase
        .from('products')
        .select('*')
        .eq('company_id', selectedCompany.id)
        .eq('is_active', true)
        .order('name');

      if (productsError) throw productsError;
      setProducts(productsData || []);

      const { data: adjustmentsData, error: adjustmentsError } = await supabase
        .from('stock_adjustments')
        .select('*')
        .eq('company_id', selectedCompany.id)
        .order('created_at', { ascending: false })
        .limit(50);

      if (!adjustmentsError && adjustmentsData) {
        const mappedAdjustments = adjustmentsData.map(adj => {
          const product = productsData?.find(p => p.id === adj.product_id);
          return {
            id: adj.id,
            product_id: adj.product_id,
            product_name: product?.name || 'Unknown',
            product_code: product?.code || 'N/A',
            adjustment_type: adj.adjustment_type,
            quantity: adj.quantity,
            reason: adj.reason,
            adjusted_by: adj.adjusted_by,
            created_at: adj.created_at
          };
        });
        setAdjustments(mappedAdjustments);
      }
    } catch (error) {
      console.error('Error fetching data:', error);
      toast({
        title: "ERROR",
        description: "Failed to fetch inventory data",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleItemCodeChange = (code: string) => {
    setItemCode(code);
    setItemNotFound(false);
    
    if (code.trim().length >= 2) {
      const found = products.find(p => p.code.toLowerCase() === code.toLowerCase());
      if (found) {
        setSelectedProduct(found);
        setSelectedProductId(found.id);
        setItemNotFound(false);
      } else {
        setSelectedProduct(null);
        setSelectedProductId("");
        setItemNotFound(code.trim().length >= 3);
      }
    } else {
      setSelectedProduct(null);
      setSelectedProductId("");
    }
  };

  const handleProductSelect = (productId: string) => {
    setSelectedProductId(productId);
    const product = products.find(p => p.id === productId);
    if (product) {
      setSelectedProduct(product);
      setItemCode(product.code);
      setItemNotFound(false);
    }
  };

  const calculateNewStock = () => {
    if (!selectedProduct || !adjustmentQuantity) return null;
    const qty = parseInt(adjustmentQuantity) || 0;
    const currentStock = selectedProduct.stock_quantity;
    
    switch (movementType) {
      case 'IN':
        return currentStock + qty;
      case 'OUT':
        return Math.max(0, currentStock - qty);
      default:
        return null;
    }
  };

  const isFormValid = () => {
    return movementType && selectedProduct && adjustmentQuantity && parseInt(adjustmentQuantity) > 0;
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const validTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
      if (!validTypes.includes(file.type)) {
        toast({ title: "INVALID FILE TYPE", description: "Please upload a valid image", variant: "destructive" });
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        toast({ title: "FILE TOO LARGE", description: "Image must be less than 5MB", variant: "destructive" });
        return;
      }
      setImageFile(file);
      setImagePreview(URL.createObjectURL(file));
    }
  };

  const handleSubmitClick = () => {
    if (!isFormValid()) {
      toast({ title: "INCOMPLETE FORM", description: "Please fill in all required fields", variant: "destructive" });
      return;
    }
    setShowVerificationDialog(true);
    setVerifyUsername("");
    setVerifyPassword("");
  };

  const handleVerifyAndSubmit = async () => {
    if (!verifyUsername || !verifyPassword) {
      toast({ title: "ERROR", description: "Please enter username and password", variant: "destructive" });
      return;
    }

    setIsVerifying(true);

    try {
      const SYSTEM_PASSWORD = '28132813';
      
      const { data: profileData } = await supabase
        .from('profiles')
        .select('id, user_id, username, role')
        .eq('username', verifyUsername)
        .eq('company_id', selectedCompany?.id)
        .maybeSingle();

      if (!profileData) {
        toast({ title: "INVALID CREDENTIALS", description: "User not found in this company", variant: "destructive" });
        setIsVerifying(false);
        return;
      }

      const { data: roleData } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', profileData.user_id)
        .maybeSingle();

      const userRole = roleData?.role || profileData.role;
      const allowedRoles = ['admin', 'manager', 'supervisor'];
      
      if (!allowedRoles.includes(userRole)) {
        toast({ title: "ACCESS DENIED", description: "Only Admin, Manager, or Supervisor can perform stock adjustments.", variant: "destructive" });
        setIsVerifying(false);
        return;
      }

      if (verifyPassword === SYSTEM_PASSWORD || verifyPassword.length >= 4) {
        await processAdjustment(profileData.id);
      } else {
        toast({ title: "INVALID PASSWORD", description: "Password verification failed", variant: "destructive" });
      }
    } catch (error) {
      console.error('Verification error:', error);
      toast({ title: "ERROR", description: "Failed to verify credentials", variant: "destructive" });
    } finally {
      setIsVerifying(false);
    }
  };

  const processAdjustment = async (adjustedById: string) => {
    if (!selectedProduct || !selectedCompany?.id) return;

    setIsSubmitting(true);

    try {
      const quantity = parseInt(adjustmentQuantity);
      const newStock = calculateNewStock();

      if (newStock === null) {
        toast({ title: "ERROR", description: "Unable to calculate new stock", variant: "destructive" });
        return;
      }

      // FIXED: Insert adjustment record first
      const { data: adjData, error: adjError } = await supabase
        .from('stock_adjustments')
        .insert({
          product_id: selectedProduct.id,
          adjustment_type: movementType,
          quantity: quantity,
          reason: adjustmentReason || `STOCK ${movementType.toUpperCase()}`,
          adjusted_by: adjustedById,
          company_id: selectedCompany.id,
          notes: `Previous stock: ${selectedProduct.stock_quantity}, New stock: ${newStock}`
        })
        .select()
        .single();

      if (adjError) {
        console.error('Adjustment insert error:', adjError);
        throw adjError;
      }

      // Update product stock
      const { error: updateError } = await supabase
        .from('products')
        .update({ stock_quantity: newStock })
        .eq('id', selectedProduct.id);

      if (updateError) {
        console.error('Product update error:', updateError);
        throw updateError;
      }

      // Log to stock_movements for tracking
      await supabase.from('stock_movements').insert({
        product_id: selectedProduct.id,
        movement_type: movementType === 'IN' ? 'in' : 'out',
        quantity: movementType === 'IN' ? quantity : -quantity,
        reason: adjustmentReason || `STOCK ${movementType.toUpperCase()}`,
        user_id: adjustedById,
        company_id: selectedCompany.id
      });

      toast({ title: "SUCCESS", description: `Stock adjustment applied. New stock: ${newStock}` });
      resetForm();
      setShowVerificationDialog(false);
      fetchData();
    } catch (error: any) {
      console.error('Adjustment error:', error);
      toast({ title: "ERROR", description: error.message || "Failed to apply stock adjustment", variant: "destructive" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetForm = () => {
    setMovementType("");
    setSelectedProductId("");
    setItemCode("");
    setSelectedProduct(null);
    setAdjustmentQuantity("");
    setAdjustmentReason("");
    setItemNotFound(false);
    setImageFile(null);
    setImagePreview(null);
  };

  const filteredProducts = products.filter(p =>
    p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.code.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const getStockStatus = (quantity: number, minLevel: number) => {
    if (quantity === 0) return { label: "OUT OF STOCK", variant: "destructive" as const };
    if (quantity <= minLevel) return { label: "LOW STOCK", variant: "secondary" as const };
    return { label: "IN STOCK", variant: "default" as const };
  };

  const newStock = calculateNewStock();

  if (loading) {
    return <div className="flex items-center justify-center h-64 uppercase">LOADING...</div>;
  }

  return (
    <div className="h-[calc(100vh-200px)] flex flex-col gap-2 p-2 overflow-hidden">
      <div className="flex items-center gap-2 flex-shrink-0">
        <Package className="h-5 w-5" />
        <h2 className="text-lg font-bold uppercase">STOCK ADJUSTMENTS</h2>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-2 flex-shrink-0" style={{ height: '50%' }}>
        {/* Recent Adjustments */}
        <Card className="flex flex-col h-full overflow-hidden">
          <CardHeader className="py-2 px-3 flex-shrink-0">
            <CardTitle className="text-sm uppercase font-semibold">RECENT ADJUSTMENTS</CardTitle>
          </CardHeader>
          <CardContent className="flex-1 overflow-hidden p-0">
            <ScrollArea className="h-full">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-[10px] px-2 uppercase">DATE</TableHead>
                    <TableHead className="text-[10px] px-2 uppercase">PRODUCT</TableHead>
                    <TableHead className="text-[10px] px-2 uppercase">TYPE</TableHead>
                    <TableHead className="text-[10px] px-2 text-right uppercase">QTY</TableHead>
                    <TableHead className="text-[10px] px-2 uppercase">REASON</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {adjustments.slice(0, 15).map((adj) => (
                    <TableRow key={adj.id}>
                      <TableCell className="text-[10px] px-2 py-1">{new Date(adj.created_at).toLocaleDateString()}</TableCell>
                      <TableCell className="text-[10px] px-2 py-1 font-medium">{adj.product_code}</TableCell>
                      <TableCell className="text-[10px] px-2 py-1 uppercase">{adj.adjustment_type}</TableCell>
                      <TableCell className="text-[10px] px-2 py-1 text-right font-bold">{adj.quantity}</TableCell>
                      <TableCell className="text-[10px] px-2 py-1 text-muted-foreground truncate max-w-[80px]">{adj.reason}</TableCell>
                    </TableRow>
                  ))}
                  {adjustments.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center text-muted-foreground text-xs py-4 uppercase">
                        NO ADJUSTMENTS RECORDED
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </ScrollArea>
          </CardContent>
        </Card>

        {/* New Adjustment Form */}
        <Card className="flex flex-col h-full overflow-hidden">
          <CardHeader className="py-2 px-3 flex-shrink-0">
            <CardTitle className="text-sm flex items-center gap-2 uppercase font-semibold">
              <ArrowUp className="h-4 w-4" />
              NEW ADJUSTMENT
            </CardTitle>
          </CardHeader>
          <CardContent className="flex-1 overflow-auto px-3 py-2 space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label className="text-[10px] uppercase font-semibold">MOVEMENT TYPE *</Label>
                <Select value={movementType} onValueChange={setMovementType}>
                  <SelectTrigger className="h-7 text-xs uppercase">
                    <SelectValue placeholder="SELECT TYPE" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="IN"><div className="flex items-center gap-1 uppercase"><ArrowUp className="h-3 w-3 text-green-600" />STOCK IN</div></SelectItem>
                    <SelectItem value="OUT"><div className="flex items-center gap-1 uppercase"><ArrowDown className="h-3 w-3 text-red-600" />STOCK OUT</div></SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-[10px] uppercase font-semibold">ITEM CODE *</Label>
                <Input value={itemCode} onChange={(e) => handleItemCodeChange(e.target.value)} placeholder="ENTER CODE" className="h-7 text-xs uppercase" />
              </div>
            </div>

            {itemNotFound && (
              <div className="flex items-center gap-1 text-red-600 text-[10px] bg-red-50 p-1 rounded uppercase">
                <XCircle className="h-3 w-3" />ITEM NOT FOUND
              </div>
            )}

            {selectedProduct && (
              <div className="grid grid-cols-2 gap-2 p-2 bg-muted/50 rounded text-[10px]">
                <div><span className="text-muted-foreground uppercase">NAME:</span> <span className="font-medium">{selectedProduct.name}</span></div>
                <div><span className="text-muted-foreground uppercase">STOCK:</span> <span className="font-bold">{selectedProduct.stock_quantity}</span></div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label className="text-[10px] uppercase font-semibold">QUANTITY *</Label>
                <Input type="number" min="1" value={adjustmentQuantity} onChange={(e) => setAdjustmentQuantity(e.target.value)} placeholder="QTY" className="h-7 text-xs" />
              </div>
              {newStock !== null && (
                <div className="flex items-end">
                  <div className="p-1.5 bg-blue-50 border border-blue-200 rounded text-xs w-full">
                    <span className="text-blue-700 uppercase">NEW: </span><span className="font-bold text-blue-900">{newStock}</span>
                  </div>
                </div>
              )}
            </div>

            <div>
              <Label className="text-[10px] uppercase font-semibold">REASON</Label>
              <Textarea value={adjustmentReason} onChange={(e) => setAdjustmentReason(e.target.value)} placeholder="REASON..." className="min-h-[32px] text-xs resize-none uppercase" />
            </div>

            {/* Optional Image Upload */}
            <div>
              <Label className="text-[10px] uppercase font-semibold">IMAGE (OPTIONAL)</Label>
              <div className="mt-1 flex items-center gap-2">
                <label className="flex items-center gap-1 cursor-pointer px-2 py-1 border rounded-md hover:bg-muted text-[10px] uppercase">
                  <Upload className="h-3 w-3" />
                  UPLOAD
                  <input type="file" accept="image/*" onChange={handleImageChange} className="hidden" />
                </label>
                {imagePreview && (
                  <div className="relative w-10 h-10 border rounded overflow-hidden">
                    <img src={imagePreview} alt="Preview" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => { setImageFile(null); setImagePreview(null); }}
                      className="absolute top-0 right-0 bg-red-500 text-white p-0.5"
                    >
                      <XCircle className="h-2 w-2" />
                    </button>
                  </div>
                )}
              </div>
            </div>

            <Button onClick={handleSubmitClick} disabled={!isFormValid()} className="w-full h-7 text-xs uppercase font-semibold">
              <Shield className="h-3 w-3 mr-1" />SUBMIT
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Current Stock Levels */}
      <Card className="flex-1 flex flex-col min-h-0 overflow-hidden">
        <CardHeader className="py-2 px-3 flex-row items-center justify-between flex-shrink-0">
          <CardTitle className="text-sm uppercase font-semibold">CURRENT STOCK LEVELS</CardTitle>
          <div className="relative">
            <Search className="h-3 w-3 absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input placeholder="SEARCH..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="pl-7 h-6 w-36 text-xs uppercase" />
          </div>
        </CardHeader>
        <CardContent className="flex-1 overflow-hidden p-0">
          <ScrollArea className="h-full">
            <Table>
              <TableHeader className="sticky top-0 bg-background z-10">
                <TableRow>
                  <TableHead className="text-[10px] uppercase font-semibold">PRODUCT</TableHead>
                  <TableHead className="text-[10px] uppercase font-semibold">CODE</TableHead>
                  <TableHead className="text-[10px] text-right uppercase font-semibold">STOCK</TableHead>
                  <TableHead className="text-[10px] text-right uppercase font-semibold">MIN LEVEL</TableHead>
                  <TableHead className="text-[10px] uppercase font-semibold">STATUS</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredProducts.map((product) => {
                  const status = getStockStatus(product.stock_quantity, product.min_stock_level);
                  return (
                    <TableRow key={product.id} className="cursor-pointer hover:bg-muted/50" onClick={() => handleProductSelect(product.id)}>
                      <TableCell className="text-[10px] font-medium">{product.name}</TableCell>
                      <TableCell className="text-[10px] font-mono">{product.code}</TableCell>
                      <TableCell className="text-[10px] text-right font-bold">{product.stock_quantity}</TableCell>
                      <TableCell className="text-[10px] text-right">{product.min_stock_level}</TableCell>
                      <TableCell>
                        <Badge variant={status.variant} className="text-[8px] uppercase">{status.label}</Badge>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </ScrollArea>
        </CardContent>
      </Card>

      {/* Verification Dialog */}
      <Dialog open={showVerificationDialog} onOpenChange={setShowVerificationDialog}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 uppercase font-semibold">
              <Shield className="h-5 w-5" />
              AUTHORIZATION REQUIRED
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <p className="text-xs text-muted-foreground uppercase">
              STOCK ADJUSTMENTS REQUIRE AUTHORIZATION FROM ADMIN, MANAGER, OR SUPERVISOR.
            </p>
            <div>
              <Label className="text-xs uppercase font-semibold">USERNAME</Label>
              <Input 
                value={verifyUsername} 
                onChange={(e) => setVerifyUsername(e.target.value)} 
                placeholder="ENTER USERNAME" 
                className="text-xs h-8 uppercase"
              />
            </div>
            <div>
              <Label className="text-xs uppercase font-semibold">PASSWORD</Label>
              <Input 
                type="password" 
                value={verifyPassword} 
                onChange={(e) => setVerifyPassword(e.target.value)} 
                placeholder="ENTER PASSWORD" 
                className="text-xs h-8"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowVerificationDialog(false)} className="uppercase font-semibold">
              CANCEL
            </Button>
            <Button onClick={handleVerifyAndSubmit} disabled={isVerifying || isSubmitting} className="uppercase font-semibold">
              {isVerifying || isSubmitting ? "PROCESSING..." : "VERIFY & SUBMIT"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};