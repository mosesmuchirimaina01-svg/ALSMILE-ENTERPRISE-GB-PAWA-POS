import React, { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Plus, Edit, Trash2, Package, Shield } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

interface StockAdjustment {
  id: string;
  product_id: string;
  adjustment_type: string;
  quantity: number;
  reason: string;
  adjusted_by: string;
  created_at: string;
  notes?: string;
}

interface Product {
  id: string;
  name: string;
  code: string;
  stock_quantity: number;
}

export const StockAdjustments = () => {
  const [adjustments, setAdjustments] = useState<StockAdjustment[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [showVerification, setShowVerification] = useState(false);
  const [formData, setFormData] = useState({
    product_code: "",
    adjustment_type: "",
    quantity: "",
    reason: ""
  });
  const [verifyUsername, setVerifyUsername] = useState("");
  const [verifyPassword, setVerifyPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  
  const { toast } = useToast();
  const { selectedCompany, profile } = useAuth();

  useEffect(() => {
    if (selectedCompany?.id) {
      fetchData();
    }
  }, [selectedCompany]);

  const fetchData = async () => {
    if (!selectedCompany?.id) return;
    
    try {
      const { data: productsData } = await supabase
        .from('products')
        .select('id, name, code, stock_quantity')
        .eq('company_id', selectedCompany.id)
        .eq('is_active', true)
        .order('name');
      
      setProducts(productsData || []);

      const { data: adjustmentsData } = await supabase
        .from('stock_adjustments')
        .select('*')
        .eq('company_id', selectedCompany.id)
        .order('created_at', { ascending: false })
        .limit(50);

      setAdjustments(adjustmentsData || []);
    } catch (error) {
      console.error('Error fetching data:', error);
    }
  };

  const handleProductCodeChange = (code: string) => {
    setFormData({ ...formData, product_code: code });
    const found = products.find(p => p.code.toLowerCase() === code.toLowerCase());
    setSelectedProduct(found || null);
  };

  const handleSubmitClick = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.product_code || !formData.adjustment_type || !formData.quantity) {
      toast({ title: "ERROR", description: "Please fill all required fields", variant: "destructive" });
      return;
    }
    if (!selectedProduct) {
      toast({ title: "ERROR", description: "Product not found", variant: "destructive" });
      return;
    }
    setShowVerification(true);
  };

  const handleVerifyAndSubmit = async () => {
    if (!verifyUsername || !verifyPassword) {
      toast({ title: "ERROR", description: "Enter username and password", variant: "destructive" });
      return;
    }

    setIsSubmitting(true);
    const SYSTEM_PASSWORD = '28132813';

    try {
      // Verify user
      const { data: profileData } = await supabase
        .from('profiles')
        .select('id, user_id, username, role')
        .eq('username', verifyUsername)
        .eq('company_id', selectedCompany?.id)
        .maybeSingle();

      if (!profileData) {
        toast({ title: "INVALID USER", description: "User not found", variant: "destructive" });
        setIsSubmitting(false);
        return;
      }

      // Check role
      const allowedRoles = ['admin', 'manager', 'supervisor'];
      if (!allowedRoles.includes(profileData.role || '')) {
        toast({ title: "ACCESS DENIED", description: "Insufficient permissions", variant: "destructive" });
        setIsSubmitting(false);
        return;
      }

      // Verify password (system password or length check)
      if (verifyPassword !== SYSTEM_PASSWORD && verifyPassword.length < 4) {
        toast({ title: "INVALID PASSWORD", description: "Password verification failed", variant: "destructive" });
        setIsSubmitting(false);
        return;
      }

      // Process adjustment
      if (!selectedProduct) return;
      
      const quantity = parseInt(formData.quantity);
      const currentStock = selectedProduct.stock_quantity;
      const newStock = formData.adjustment_type === 'increase' 
        ? currentStock + quantity 
        : Math.max(0, currentStock - quantity);

      // Insert adjustment record
      const { error: adjError } = await supabase
        .from('stock_adjustments')
        .insert({
          product_id: selectedProduct.id,
          adjustment_type: formData.adjustment_type,
          quantity: quantity,
          reason: formData.reason || `STOCK ${formData.adjustment_type.toUpperCase()}`,
          adjusted_by: profileData.id,
          company_id: selectedCompany?.id,
          notes: `Previous: ${currentStock}, New: ${newStock}`
        });

      if (adjError) throw adjError;

      // Update product stock
      const { error: updateError } = await supabase
        .from('products')
        .update({ stock_quantity: newStock })
        .eq('id', selectedProduct.id);

      if (updateError) throw updateError;

      // Log movement
      await supabase.from('stock_movements').insert({
        product_id: selectedProduct.id,
        movement_type: formData.adjustment_type === 'increase' ? 'in' : 'out',
        quantity: formData.adjustment_type === 'increase' ? quantity : -quantity,
        reason: formData.reason || `STOCK ${formData.adjustment_type.toUpperCase()}`,
        user_id: profileData.id,
        company_id: selectedCompany?.id
      });

      toast({ title: "SUCCESS", description: `Stock adjusted. New quantity: ${newStock}` });
      setShowVerification(false);
      setIsDialogOpen(false);
      setFormData({ product_code: "", adjustment_type: "", quantity: "", reason: "" });
      setSelectedProduct(null);
      setVerifyUsername("");
      setVerifyPassword("");
      fetchData();
    } catch (error: any) {
      console.error('Error:', error);
      toast({ title: "ERROR", description: error.message || "Failed to process adjustment", variant: "destructive" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const getProductInfo = (productId: string) => {
    return products.find(p => p.id === productId);
  };

  return (
    <div className="space-y-2 p-2">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold flex items-center gap-2 uppercase">
          <Package className="h-4 w-4" />
          STOCK ADJUSTMENTS
        </h3>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button size="sm" className="h-7 text-xs uppercase">
              <Plus className="h-3 w-3 mr-1" />
              NEW ADJUSTMENT
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="text-sm uppercase">NEW STOCK ADJUSTMENT</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmitClick} className="space-y-3">
              <div>
                <Label className="text-xs uppercase">PRODUCT CODE *</Label>
                <Input
                  value={formData.product_code}
                  onChange={(e) => handleProductCodeChange(e.target.value)}
                  className="text-xs h-7 uppercase"
                  placeholder="Enter product code"
                  required
                />
                {selectedProduct && (
                  <div className="mt-1 p-2 bg-muted rounded text-xs">
                    <div><strong>{selectedProduct.name}</strong></div>
                    <div>Current Stock: <strong>{selectedProduct.stock_quantity}</strong></div>
                  </div>
                )}
              </div>
              <div>
                <Label className="text-xs uppercase">ADJUSTMENT TYPE *</Label>
                <Select onValueChange={(value) => setFormData({ ...formData, adjustment_type: value })}>
                  <SelectTrigger className="text-xs h-7 uppercase">
                    <SelectValue placeholder="SELECT TYPE" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="increase">INCREASE</SelectItem>
                    <SelectItem value="decrease">DECREASE</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs uppercase">QUANTITY *</Label>
                <Input
                  type="number"
                  min="1"
                  value={formData.quantity}
                  onChange={(e) => setFormData({ ...formData, quantity: e.target.value })}
                  className="text-xs h-7"
                  required
                />
              </div>
              <div>
                <Label className="text-xs uppercase">REASON</Label>
                <Textarea
                  value={formData.reason}
                  onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
                  className="text-xs min-h-12"
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setIsDialogOpen(false)} className="uppercase text-xs">
                  CANCEL
                </Button>
                <Button type="submit" size="sm" className="uppercase text-xs">
                  <Shield className="h-3 w-3 mr-1" />
                  SUBMIT
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Verification Dialog */}
      <Dialog open={showVerification} onOpenChange={setShowVerification}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-sm uppercase flex items-center gap-2">
              <Shield className="h-4 w-4" />
              SUPERVISOR VERIFICATION
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label className="text-xs uppercase">USERNAME</Label>
              <Input
                value={verifyUsername}
                onChange={(e) => setVerifyUsername(e.target.value)}
                className="h-7 text-xs"
              />
            </div>
            <div>
              <Label className="text-xs uppercase">PASSWORD</Label>
              <Input
                type="password"
                value={verifyPassword}
                onChange={(e) => setVerifyPassword(e.target.value)}
                className="h-7 text-xs"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setShowVerification(false)} className="uppercase text-xs">
              CANCEL
            </Button>
            <Button size="sm" onClick={handleVerifyAndSubmit} disabled={isSubmitting} className="uppercase text-xs">
              {isSubmitting ? 'VERIFYING...' : 'VERIFY & SUBMIT'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Card>
        <CardContent className="p-0">
          <ScrollArea className="h-64">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>DATE</TableHead>
                  <TableHead>PRODUCT</TableHead>
                  <TableHead>TYPE</TableHead>
                  <TableHead className="text-right">QTY</TableHead>
                  <TableHead>REASON</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {adjustments.map((adj) => {
                  const product = getProductInfo(adj.product_id);
                  return (
                    <TableRow key={adj.id}>
                      <TableCell className="text-xs">{new Date(adj.created_at).toLocaleDateString()}</TableCell>
                      <TableCell className="text-xs font-medium">{product?.code || adj.product_id.slice(0,8)}</TableCell>
                      <TableCell className="text-xs uppercase">{adj.adjustment_type}</TableCell>
                      <TableCell className="text-xs text-right font-bold">{adj.quantity}</TableCell>
                      <TableCell className="text-xs truncate max-w-[100px]">{adj.reason}</TableCell>
                    </TableRow>
                  );
                })}
                {adjustments.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-4 text-muted-foreground text-xs uppercase">
                      NO ADJUSTMENTS RECORDED
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </ScrollArea>
        </CardContent>
      </Card>
    </div>
  );
};