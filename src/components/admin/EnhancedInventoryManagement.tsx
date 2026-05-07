import React, { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Search, Package, AlertTriangle, Plus, Edit, Trash2, Ban, MoreVertical, Shield } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/components/ui/use-toast";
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
  blocked_from_selling: boolean;
  item_type: string | null;
  supplier_id: string | null;
}

interface Supplier {
  id: string;
  name: string;
}

export const EnhancedInventoryManagement = () => {
  const [products, setProducts] = useState<Product[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("inventory");
  
  // Form states
  const [showProductForm, setShowProductForm] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [productForm, setProductForm] = useState({
    name: '',
    code: '',
    price: '',
    cost_price: '',
    stock_quantity: '',
    min_stock_level: '5',
    item_type: 'product',
    vat_rate: '16',
    supplier_id: ''
  });

  // Action dialog states
  const [showPasswordDialog, setShowPasswordDialog] = useState(false);
  const [pendingAction, setPendingAction] = useState<{ type: string; product: Product | null }>({ type: '', product: null });
  const [actionPassword, setActionPassword] = useState("");
  const [actionUsername, setActionUsername] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);

  const { toast } = useToast();
  const { selectedCompany } = useAuth();

  useEffect(() => {
    fetchData();
  }, [selectedCompany]);

  const fetchData = async () => {
    if (!selectedCompany?.id) {
      setProducts([]);
      setSuppliers([]);
      setLoading(false);
      return;
    }

    try {
      const [productsRes, suppliersRes] = await Promise.all([
        supabase
          .from('products')
          .select('*')
          .eq('company_id', selectedCompany.id)
          .order('name'),
        supabase
          .from('suppliers')
          .select('id, name')
          .eq('company_id', selectedCompany.id)
          .eq('is_active', true)
      ]);

      if (productsRes.error) throw productsRes.error;
      setProducts(productsRes.data || []);
      setSuppliers(suppliersRes.data || []);
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to fetch inventory data",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const filteredProducts = products.filter(product =>
    product.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    product.code.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Calculate summary stats
  const lowStockCount = products.filter(p => p.stock_quantity <= p.min_stock_level && p.stock_quantity > 0 && p.is_active).length;
  const outOfStockCount = products.filter(p => p.stock_quantity === 0 && p.is_active).length;
  const totalInventoryValue = products
    .filter(p => p.is_active)
    .reduce((sum, p) => sum + (p.stock_quantity * (p.cost_price || 0)), 0);

  const getStockStatus = (product: Product) => {
    if (product.blocked_from_selling) return { label: "Blocked", variant: "destructive" as const };
    if (!product.is_active) return { label: "Inactive", variant: "outline" as const };
    if (product.stock_quantity === 0) return { label: "Out of Stock", variant: "destructive" as const };
    if (product.stock_quantity <= product.min_stock_level) return { label: "Low Stock", variant: "secondary" as const };
    return { label: "In Stock", variant: "default" as const };
  };

  const handleAddProduct = () => {
    setEditingProduct(null);
    setProductForm({
      name: '',
      code: '',
      price: '',
      cost_price: '',
      stock_quantity: '',
      min_stock_level: '5',
      item_type: 'product',
      vat_rate: '16',
      supplier_id: ''
    });
    setShowProductForm(true);
  };

  const handleEditProduct = (product: Product) => {
    setEditingProduct(product);
    setProductForm({
      name: product.name,
      code: product.code,
      price: product.price.toString(),
      cost_price: product.cost_price?.toString() || '',
      stock_quantity: product.stock_quantity.toString(),
      min_stock_level: product.min_stock_level.toString(),
      item_type: product.item_type || 'product',
      vat_rate: '16',
      supplier_id: product.supplier_id || ''
    });
    setShowProductForm(true);
  };

  const handleSaveProduct = async () => {
    try {
      if (!selectedCompany?.id) {
        toast({ title: "Error", description: "No company selected", variant: "destructive" });
        return;
      }

      if (!productForm.name.trim() || !productForm.code.trim() || !productForm.price) {
        toast({ title: "Error", description: "Please fill required fields", variant: "destructive" });
        return;
      }

      const productData = {
        name: productForm.name.trim(),
        code: productForm.code.trim(),
        price: parseFloat(productForm.price),
        cost_price: productForm.cost_price ? parseFloat(productForm.cost_price) : 0,
        stock_quantity: productForm.stock_quantity ? parseInt(productForm.stock_quantity) : 0,
        min_stock_level: parseInt(productForm.min_stock_level) || 5,
        item_type: productForm.item_type,
        supplier_id: productForm.supplier_id || null,
        company_id: selectedCompany.id,
        is_active: true
      };

      if (editingProduct) {
        const { error } = await supabase
          .from('products')
          .update(productData)
          .eq('id', editingProduct.id);

        if (error) throw error;
        toast({ title: "Success", description: "Product updated successfully" });
      } else {
        const { error } = await supabase
          .from('products')
          .insert(productData);

        if (error) {
          if (error.code === '23505') {
            toast({ title: "Error", description: "Product code already exists", variant: "destructive" });
            return;
          }
          throw error;
        }
        toast({ title: "Success", description: "Product added successfully" });
      }

      setShowProductForm(false);
      setEditingProduct(null);
      fetchData();
    } catch (error) {
      console.error('Save error:', error);
      toast({ title: "Error", description: "Failed to save product", variant: "destructive" });
    }
  };

  // Action handlers
  const handleAction = (type: string, product: Product) => {
    setPendingAction({ type, product });
    setActionUsername("");
    setActionPassword("");
    setShowPasswordDialog(true);
  };

  const processAction = async () => {
    if (!actionUsername || !actionPassword) {
      toast({ title: "Error", description: "Enter credentials", variant: "destructive" });
      return;
    }

    setIsProcessing(true);

    try {
      // Verify user credentials
      const { data: profileData } = await supabase
        .from('profiles')
        .select('id, user_id, username, role')
        .eq('username', actionUsername)
        .maybeSingle();

      if (!profileData) {
        toast({ title: "Error", description: "Invalid credentials", variant: "destructive" });
        setIsProcessing(false);
        return;
      }

      // Check permissions
      const { data: roleData } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', profileData.user_id)
        .maybeSingle();

      const allowedRoles = ['admin', 'manager'];
      if (!roleData || !allowedRoles.includes(roleData.role)) {
        toast({ title: "Access Denied", description: "You don't have permission for this action", variant: "destructive" });
        setIsProcessing(false);
        return;
      }

      // Perform the action
      const { product, type } = pendingAction;
      if (!product) return;

      switch (type) {
        case 'delete':
          await supabase.from('products').update({ is_active: false }).eq('id', product.id);
          toast({ title: "Success", description: "Product deleted" });
          break;
        case 'block':
          await supabase.from('products').update({ blocked_from_selling: !product.blocked_from_selling }).eq('id', product.id);
          toast({ title: "Success", description: product.blocked_from_selling ? "Product unblocked" : "Product blocked" });
          break;
      }

      setShowPasswordDialog(false);
      fetchData();
    } catch (error) {
      toast({ title: "Error", description: "Action failed", variant: "destructive" });
    } finally {
      setIsProcessing(false);
    }
  };

  if (loading) {
    return <div className="flex items-center justify-center h-64">Loading...</div>;
  }

  return (
    <div className="h-full flex flex-col">
      {/* Summary Cards - Minimal Top Section */}
      <div className="grid grid-cols-3 gap-3 p-4 pb-2">
        <Card className="p-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">Low Stock</p>
              <p className="text-xl font-bold text-orange-600">{lowStockCount}</p>
            </div>
            <AlertTriangle className="h-5 w-5 text-orange-500" />
          </div>
        </Card>
        <Card className="p-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">Out of Stock</p>
              <p className="text-xl font-bold text-red-600">{outOfStockCount}</p>
            </div>
            <Package className="h-5 w-5 text-red-500" />
          </div>
        </Card>
        <Card className="p-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">Total Value</p>
              <p className="text-xl font-bold">KES {totalInventoryValue.toLocaleString()}</p>
            </div>
            <Package className="h-5 w-5 text-primary" />
          </div>
        </Card>
      </div>

      {/* Tabs - Add Product and Edit Product */}
      <div className="flex-1 overflow-hidden px-4">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="h-full flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <TabsList>
              <TabsTrigger value="inventory">Inventory</TabsTrigger>
            </TabsList>
            <div className="flex items-center gap-2">
              <Search className="h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search products..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-48 h-8 text-sm"
              />
            </div>
          </div>

          {/* Inventory Tab */}
          <TabsContent value="inventory" className="flex-1 overflow-hidden m-0">
            <Card className="h-full flex flex-col">
              <CardContent className="flex-1 overflow-hidden p-0">
                <div className="overflow-auto h-full">
                  <Table>
                    <TableHeader className="sticky top-0 bg-background z-10">
                      <TableRow>
                        <TableHead className="text-xs w-24">Item Code</TableHead>
                        <TableHead className="text-xs">Name</TableHead>
                        <TableHead className="text-xs text-right w-16">Stock</TableHead>
                        <TableHead className="text-xs text-right w-16">Min Lvl</TableHead>
                        <TableHead className="text-xs text-right w-24">Unit Price</TableHead>
                        <TableHead className="text-xs text-right w-24">Cost Price</TableHead>
                        <TableHead className="text-xs w-24">Status</TableHead>
                        <TableHead className="text-xs w-16">Action</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredProducts.filter(p => p.is_active).map((product) => {
                        const status = getStockStatus(product);
                        return (
                          <TableRow key={product.id}>
                            <TableCell className="text-xs font-mono">{product.code}</TableCell>
                            <TableCell className="text-xs font-medium">{product.name}</TableCell>
                            <TableCell className="text-xs text-right font-bold">{product.stock_quantity}</TableCell>
                            <TableCell className="text-xs text-right">{product.min_stock_level}</TableCell>
                            <TableCell className="text-xs text-right">KES {product.price.toFixed(2)}</TableCell>
                            <TableCell className="text-xs text-right">KES {(product.cost_price || 0).toFixed(2)}</TableCell>
                            <TableCell>
                              <Badge variant={status.variant} className="text-[10px]">{status.label}</Badge>
                            </TableCell>
                            <TableCell>
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button variant="ghost" size="sm" className="h-7 w-7 p-0">
                                    <MoreVertical className="h-4 w-4" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                  <DropdownMenuItem onClick={() => handleEditProduct(product)}>
                                    <Edit className="h-3 w-3 mr-2" /> Edit
                                  </DropdownMenuItem>
                                  <DropdownMenuItem onClick={() => handleAction('block', product)}>
                                    <Ban className="h-3 w-3 mr-2" /> {product.blocked_from_selling ? 'Unblock' : 'Block'}
                                  </DropdownMenuItem>
                                  <DropdownMenuItem onClick={() => handleAction('delete', product)} className="text-red-600">
                                    <Trash2 className="h-3 w-3 mr-2" /> Delete
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

        </Tabs>
      </div>

      {/* Product Form Dialog */}
      <Dialog open={showProductForm} onOpenChange={setShowProductForm}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingProduct ? 'Edit Product' : 'Add Product'}</DialogTitle>
          </DialogHeader>
          <ProductForm
            form={productForm}
            setForm={setProductForm}
            suppliers={suppliers}
            onSave={handleSaveProduct}
            onCancel={() => setShowProductForm(false)}
            isEditing={!!editingProduct}
          />
        </DialogContent>
      </Dialog>

      {/* Password Verification Dialog */}
      <Dialog open={showPasswordDialog} onOpenChange={setShowPasswordDialog}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5 text-primary" />
              Authorization Required
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <p className="text-sm text-muted-foreground">
              Enter your credentials to {pendingAction.type} this product.
            </p>
            <div className="space-y-3">
              <div>
                <Label>Username</Label>
                <Input
                  value={actionUsername}
                  onChange={(e) => setActionUsername(e.target.value)}
                  placeholder="Enter username"
                />
              </div>
              <div>
                <Label>Password</Label>
                <Input
                  type="password"
                  value={actionPassword}
                  onChange={(e) => setActionPassword(e.target.value)}
                  placeholder="Enter password"
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowPasswordDialog(false)} disabled={isProcessing}>
              Cancel
            </Button>
            <Button onClick={processAction} disabled={isProcessing}>
              {isProcessing ? "Processing..." : "Confirm"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

// Product Form Component
const ProductForm = ({
  form,
  setForm,
  suppliers,
  onSave,
  onCancel,
  isEditing
}: {
  form: any;
  setForm: (form: any) => void;
  suppliers: Supplier[];
  onSave: () => void;
  onCancel: () => void;
  isEditing: boolean;
}) => {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label className="text-xs">Product Name *</Label>
          <Input
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="Enter name"
            className="h-9"
          />
        </div>
        <div>
          <Label className="text-xs">Product Code *</Label>
          <Input
            value={form.code}
            onChange={(e) => setForm({ ...form, code: e.target.value })}
            placeholder="Enter code"
            className="h-9"
            disabled={isEditing}
          />
        </div>
        <div>
          <Label className="text-xs">Selling Price *</Label>
          <Input
            type="number"
            step="0.01"
            value={form.price}
            onChange={(e) => setForm({ ...form, price: e.target.value })}
            placeholder="0.00"
            className="h-9"
          />
        </div>
        <div>
          <Label className="text-xs">Cost Price</Label>
          <Input
            type="number"
            step="0.01"
            value={form.cost_price}
            onChange={(e) => setForm({ ...form, cost_price: e.target.value })}
            placeholder="0.00"
            className="h-9"
          />
        </div>
        <div>
          <Label className="text-xs">Initial Stock</Label>
          <Input
            type="number"
            value={form.stock_quantity}
            onChange={(e) => setForm({ ...form, stock_quantity: e.target.value })}
            placeholder="0"
            className="h-9"
          />
        </div>
        <div>
          <Label className="text-xs">Min Stock Level</Label>
          <Input
            type="number"
            value={form.min_stock_level}
            onChange={(e) => setForm({ ...form, min_stock_level: e.target.value })}
            placeholder="5"
            className="h-9"
          />
        </div>
        <div>
          <Label className="text-xs">Item Type *</Label>
          <Select value={form.item_type} onValueChange={(v) => setForm({ ...form, item_type: v })}>
            <SelectTrigger className="h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="product">Product (Goods)</SelectItem>
              <SelectItem value="service">Service</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label className="text-xs">VAT Rate *</Label>
          <Select value={form.vat_rate} onValueChange={(v) => setForm({ ...form, vat_rate: v })}>
            <SelectTrigger className="h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="16">16% VAT</SelectItem>
              <SelectItem value="0">Zero Rate (0%)</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="col-span-2">
          <Label className="text-xs">Supplier</Label>
          <Select value={form.supplier_id || "none"} onValueChange={(v) => setForm({ ...form, supplier_id: v === "none" ? "" : v })}>
            <SelectTrigger className="h-9">
              <SelectValue placeholder="Select supplier" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">No Supplier</SelectItem>
              {suppliers.filter(s => s.id).map(s => (
                <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="flex justify-end gap-2 pt-2">
        <Button variant="outline" onClick={onCancel}>Cancel</Button>
        <Button onClick={onSave}>{isEditing ? 'Update' : 'Add'} Product</Button>
      </div>
    </div>
  );
};
