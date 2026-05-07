import React, { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Plus, Package2, XCircle, Upload, Image } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";

interface Product {
  id: string;
  name: string;
  code: string;
  stock_quantity: number;
  price: number;
  cost_price: number | null;
  category_name: string | null;
  item_type: string | null;
}

interface Supplier {
  id: string;
  name: string;
}

export const AddStock = () => {
  const { toast } = useToast();
  const { selectedCompany } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [itemNotFound, setItemNotFound] = useState(false);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  
  const [formData, setFormData] = useState({
    product_code: "",
    product_name: "",
    quantity: "",
    supplier_id: "",
    cost_price: "",
    selling_price: "",
    category: "",
    vat_rate: "",
    item_type: ""
  });

  useEffect(() => {
    if (selectedCompany?.id) {
      fetchData();
    }
  }, [selectedCompany]);

  const fetchData = async () => {
    if (!selectedCompany?.id) return;

    try {
      const [productsRes, suppliersRes] = await Promise.all([
        supabase
          .from('products')
          .select('id, name, code, stock_quantity, price, cost_price, category_name, item_type')
          .eq('company_id', selectedCompany.id)
          .eq('is_active', true)
          .order('name'),
        supabase
          .from('suppliers')
          .select('id, name')
          .eq('company_id', selectedCompany.id)
          .eq('is_active', true)
      ]);

      if (productsRes.data) setProducts(productsRes.data);
      if (suppliersRes.data) setSuppliers(suppliersRes.data);
    } catch (error) {
      console.error('Error fetching data:', error);
    }
  };

  const handleItemCodeChange = (code: string) => {
    setFormData({ ...formData, product_code: code });
    setItemNotFound(false);

    if (code.trim().length >= 2) {
      const found = products.find(p => p.code.toLowerCase() === code.toLowerCase());
      if (found) {
        setSelectedProduct(found);
        // Auto-fill ALL item details (read-only)
        setFormData(prev => ({ 
          ...prev, 
          product_code: code, 
          product_name: found.name,
          cost_price: found.cost_price?.toString() || '',
          selling_price: found.price?.toString() || '',
          category: found.category_name || '',
          item_type: found.item_type || 'product',
          vat_rate: '16' // Default VAT
        }));
        setItemNotFound(false);
      } else {
        setSelectedProduct(null);
        setFormData(prev => ({ 
          ...prev, 
          product_code: code, 
          product_name: "",
          cost_price: "",
          selling_price: "",
          category: "",
          item_type: "",
          vat_rate: ""
        }));
        setItemNotFound(code.trim().length >= 3);
      }
    } else {
      setSelectedProduct(null);
      setFormData(prev => ({ 
        ...prev, 
        product_code: code, 
        product_name: "",
        cost_price: "",
        selling_price: "",
        category: "",
        item_type: "",
        vat_rate: ""
      }));
    }
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      // Validate file type
      const validTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
      if (!validTypes.includes(file.type)) {
        toast({ title: "INVALID FILE TYPE", description: "Please upload a valid image (JPEG, PNG, GIF, WEBP)", variant: "destructive" });
        return;
      }
      // Validate file size (max 5MB)
      if (file.size > 5 * 1024 * 1024) {
        toast({ title: "FILE TOO LARGE", description: "Image must be less than 5MB", variant: "destructive" });
        return;
      }
      setImageFile(file);
      setImagePreview(URL.createObjectURL(file));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!selectedProduct) {
      toast({ title: "ERROR", description: "Please enter a valid product code", variant: "destructive" });
      return;
    }

    if (!formData.quantity || parseInt(formData.quantity) <= 0) {
      toast({ title: "ERROR", description: "Please enter a valid quantity", variant: "destructive" });
      return;
    }

    try {
      const newStock = selectedProduct.stock_quantity + parseInt(formData.quantity);

      // Update product stock
      const { error: updateError } = await supabase
        .from('products')
        .update({ stock_quantity: newStock })
        .eq('id', selectedProduct.id);

      if (updateError) throw updateError;

      // Log stock movement
      const { data: userData } = await supabase.auth.getUser();
      if (userData.user) {
        const { data: profile } = await supabase
          .from('profiles')
          .select('id')
          .eq('user_id', userData.user.id)
          .maybeSingle();

        if (profile) {
          await supabase.from('stock_movements').insert({
            product_id: selectedProduct.id,
            movement_type: 'in',
            quantity: parseInt(formData.quantity),
            reason: 'STOCK ADDED VIA ADD STOCK',
            user_id: profile.id,
            company_id: selectedCompany?.id
          });
        }
      }

      toast({ title: "SUCCESS", description: `Stock added successfully. New stock: ${newStock}` });
      setIsDialogOpen(false);
      resetForm();
      fetchData();
    } catch (error: any) {
      toast({ title: "ERROR", description: error.message || "Failed to add stock", variant: "destructive" });
    }
  };

  const resetForm = () => {
    setFormData({
      product_code: "",
      product_name: "",
      quantity: "",
      supplier_id: "",
      cost_price: "",
      selling_price: "",
      category: "",
      vat_rate: "",
      item_type: ""
    });
    setSelectedProduct(null);
    setItemNotFound(false);
    setImageFile(null);
    setImagePreview(null);
  };

  return (
    <div className="h-full flex flex-col gap-3 p-2">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold flex items-center gap-2 uppercase">
          <Package2 className="h-4 w-4" />
          ADD STOCK
        </h3>
        <Dialog open={isDialogOpen} onOpenChange={(open) => { setIsDialogOpen(open); if (!open) resetForm(); }}>
          <DialogTrigger asChild>
            <Button size="sm" className="uppercase font-semibold">
              <Plus className="h-3 w-3 mr-1" />
              ADD STOCK
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="text-sm uppercase font-semibold">ADD NEW STOCK</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <Label htmlFor="product_code" className="text-xs uppercase font-semibold">PRODUCT CODE *</Label>
                <Input
                  id="product_code"
                  value={formData.product_code}
                  onChange={(e) => handleItemCodeChange(e.target.value)}
                  className="text-xs h-8"
                  placeholder="Scan or enter barcode"
                  required
                />
              </div>

              {itemNotFound && (
                <div className="flex items-center gap-1 text-red-600 text-[10px] bg-red-50 p-2 rounded uppercase">
                  <XCircle className="h-3 w-3" />
                  PRODUCT NOT FOUND
                </div>
              )}

              {selectedProduct && (
                <>
                  <div className="p-2 bg-muted/50 rounded text-xs space-y-1">
                    <div><span className="text-muted-foreground uppercase">NAME:</span> <span className="font-medium">{selectedProduct.name}</span></div>
                    <div><span className="text-muted-foreground uppercase">CURRENT STOCK:</span> <span className="font-bold">{selectedProduct.stock_quantity}</span></div>
                  </div>

                  {/* Auto-filled read-only fields */}
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <Label className="text-xs uppercase font-semibold">ITEM NAME</Label>
                      <Input value={formData.product_name} readOnly className="text-xs h-8 bg-muted" />
                    </div>
                    <div>
                      <Label className="text-xs uppercase font-semibold">CATEGORY</Label>
                      <Input value={formData.category} readOnly className="text-xs h-8 bg-muted" />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <Label className="text-xs uppercase font-semibold">COST PRICE</Label>
                      <Input value={formData.cost_price ? `KES ${formData.cost_price}` : 'N/A'} readOnly className="text-xs h-8 bg-muted" />
                    </div>
                    <div>
                      <Label className="text-xs uppercase font-semibold">SELLING PRICE</Label>
                      <Input value={formData.selling_price ? `KES ${formData.selling_price}` : 'N/A'} readOnly className="text-xs h-8 bg-muted" />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <Label className="text-xs uppercase font-semibold">VAT RATE</Label>
                      <Input value={formData.vat_rate ? `${formData.vat_rate}%` : 'N/A'} readOnly className="text-xs h-8 bg-muted" />
                    </div>
                    <div>
                      <Label className="text-xs uppercase font-semibold">ITEM TYPE</Label>
                      <Input value={formData.item_type?.toUpperCase() || 'N/A'} readOnly className="text-xs h-8 bg-muted" />
                    </div>
                  </div>
                </>
              )}

              {/* QUANTITY - Only editable field */}
              <div>
                <Label htmlFor="quantity" className="text-xs uppercase font-semibold">QUANTITY * (ONLY EDITABLE FIELD)</Label>
                <Input
                  id="quantity"
                  type="number"
                  min="1"
                  value={formData.quantity}
                  onChange={(e) => setFormData({ ...formData, quantity: e.target.value })}
                  className="text-xs h-10 text-lg font-bold border-2 border-primary"
                  required
                  autoFocus={!!selectedProduct}
                />
              </div>

              <div>
                <Label htmlFor="supplier" className="text-xs uppercase font-semibold">SUPPLIER</Label>
                <Select onValueChange={(value) => setFormData({ ...formData, supplier_id: value })}>
                  <SelectTrigger className="text-xs h-8 uppercase">
                    <SelectValue placeholder="SELECT SUPPLIER" />
                  </SelectTrigger>
                  <SelectContent>
                    {suppliers.map(s => (
                      <SelectItem key={s.id} value={s.id} className="uppercase">{s.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Optional Image Upload */}
              <div>
                <Label className="text-xs uppercase font-semibold">PRODUCT IMAGE (OPTIONAL)</Label>
                <div className="mt-1 flex items-center gap-2">
                  <label className="flex items-center gap-2 cursor-pointer px-3 py-2 border rounded-md hover:bg-muted text-xs">
                    <Upload className="h-4 w-4" />
                    UPLOAD IMAGE
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImageChange}
                      className="hidden"
                    />
                  </label>
                  {imagePreview && (
                    <div className="relative w-16 h-16 border rounded overflow-hidden">
                      <img src={imagePreview} alt="Preview" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => { setImageFile(null); setImagePreview(null); }}
                        className="absolute top-0 right-0 bg-red-500 text-white p-1"
                      >
                        <XCircle className="h-3 w-3" />
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => { setIsDialogOpen(false); resetForm(); }} className="uppercase font-semibold">
                  CANCEL
                </Button>
                <Button type="submit" size="sm" disabled={!selectedProduct} className="uppercase font-semibold">ADD STOCK</Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <Card className="flex-1 flex flex-col min-h-0">
        <CardContent className="flex-1 overflow-hidden p-0">
          <ScrollArea className="h-full">
            <Table>
              <TableHeader className="sticky top-0 bg-background z-10">
                <TableRow>
                  <TableHead className="text-xs uppercase font-semibold">PRODUCT</TableHead>
                  <TableHead className="text-xs uppercase font-semibold">CODE</TableHead>
                  <TableHead className="text-xs text-right uppercase font-semibold">STOCK</TableHead>
                  <TableHead className="text-xs text-right uppercase font-semibold">PRICE</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {products.map((product) => (
                  <TableRow key={product.id}>
                    <TableCell className="text-xs font-medium">{product.name}</TableCell>
                    <TableCell className="text-xs font-mono">{product.code}</TableCell>
                    <TableCell className="text-xs text-right font-bold">{product.stock_quantity}</TableCell>
                    <TableCell className="text-xs text-right">KES {product.price?.toFixed(2)}</TableCell>
                  </TableRow>
                ))}
                {products.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center text-muted-foreground py-8 text-xs uppercase">
                      NO PRODUCTS FOUND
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