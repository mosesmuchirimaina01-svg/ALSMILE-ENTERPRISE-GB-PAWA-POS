import React, { useState, useEffect, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Plus, Package, Edit, Trash2, Search, ImagePlus, X } from 'lucide-react';

interface Product {
  id: string;
  name: string;
  code: string;
  description?: string;
  category_id?: string;
  supplier_id?: string;
  price: number;
  cost_price?: number;
  stock_quantity: number;
  min_stock_level?: number;
  item_type?: string;
  is_active: boolean;
  categories?: { name: string };
  suppliers?: { name: string };
}

const ProductCreation = () => {
  const { toast } = useToast();
  const { selectedCompany } = useAuth();
  const [showDialog, setShowDialog] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [formData, setFormData] = useState({
    name: '',
    code: '',
    description: '',
    category_id: '',
    supplier_id: '',
    price: '',
    cost_price: '',
    wholesale_price: '',
    stock_quantity: '0',
    min_stock_level: '0',
    item_type: 'product',
    image_url: '',
  });

  useEffect(() => {
    if (selectedCompany) {
      fetchData();
    }
  }, [selectedCompany]);

  const fetchData = async () => {
    if (!selectedCompany?.id) return;
    
    setLoading(true);
    try {
      const [productsRes, categoriesRes, suppliersRes] = await Promise.all([
        supabase
          .from('products')
          .select('*, categories(name), suppliers(name)')
          .eq('company_id', selectedCompany.id)
          .eq('is_active', true)
          .order('created_at', { ascending: false }),
        supabase
          .from('categories')
          .select('*')
          .eq('company_id', selectedCompany.id)
          .eq('is_active', true),
        supabase
          .from('suppliers')
          .select('*')
          .eq('company_id', selectedCompany.id)
          .eq('is_active', true)
      ]);

      if (productsRes.error) throw productsRes.error;
      if (categoriesRes.error) throw categoriesRes.error;
      if (suppliersRes.error) throw suppliersRes.error;

      setProducts(productsRes.data || []);
      setCategories(categoriesRes.data || []);
      setSuppliers(suppliersRes.data || []);
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const uploadImage = async (productId: string): Promise<string | null> => {
    if (!imageFile || !selectedCompany?.id) return null;
    
    const fileExt = imageFile.name.split('.').pop();
    const filePath = `${selectedCompany.id}/${productId}.${fileExt}`;
    
    const { error } = await supabase.storage
      .from('product-images')
      .upload(filePath, imageFile, { upsert: true });
    
    if (error) throw error;
    
    const { data: urlData } = supabase.storage
      .from('product-images')
      .getPublicUrl(filePath);
    
    return urlData.publicUrl;
  };

  const handleSubmit = async () => {
    if (!formData.name || !formData.code || !formData.price) {
      toast({
        title: "Error",
        description: "Please fill in all required fields (Name, Code, Price)",
        variant: "destructive"
      });
      return;
    }

    try {
      if (editingProduct) {
        // Upload image if selected
        let imageUrl = formData.image_url;
        if (imageFile) {
          imageUrl = await uploadImage(editingProduct.id) || imageUrl;
        }

        const { error } = await supabase
          .from('products')
          .update({
            name: formData.name,
            code: formData.code,
            category_id: formData.category_id || null,
            supplier_id: formData.supplier_id || null,
            price: parseFloat(formData.price),
            cost_price: formData.cost_price ? parseFloat(formData.cost_price) : null,
            wholesale_price: formData.wholesale_price ? parseFloat(formData.wholesale_price) : null,
            stock_quantity: parseInt(formData.stock_quantity) || 0,
            min_stock_level: parseInt(formData.min_stock_level) || 0,
            item_type: formData.item_type,
            image_url: imageUrl || null,
          })
          .eq('id', editingProduct.id);

        if (error) throw error;

        toast({ title: "Success", description: `Product ${formData.name} updated successfully` });
      } else {
        // Create product first to get ID
        const { data: newProduct, error } = await supabase
          .from('products')
          .insert({
            name: formData.name,
            code: formData.code,
            category_id: formData.category_id || null,
            supplier_id: formData.supplier_id || null,
            price: parseFloat(formData.price),
            cost_price: formData.cost_price ? parseFloat(formData.cost_price) : null,
            wholesale_price: formData.wholesale_price ? parseFloat(formData.wholesale_price) : null,
            stock_quantity: parseInt(formData.stock_quantity) || 0,
            min_stock_level: parseInt(formData.min_stock_level) || 0,
            item_type: formData.item_type,
            company_id: selectedCompany?.id,
            is_active: true
          })
          .select('id')
          .single();

        if (error) throw error;

        // Upload image if selected
        if (imageFile && newProduct) {
          const imageUrl = await uploadImage(newProduct.id);
          if (imageUrl) {
            await supabase.from('products').update({ image_url: imageUrl }).eq('id', newProduct.id);
          }
        }

        toast({ title: "Success", description: `Product ${formData.name} created successfully` });
      }

      resetForm();
      setShowDialog(false);
      setEditingProduct(null);
      fetchData();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive"
      });
    }
  };

  const handleEdit = (product: Product) => {
    setEditingProduct(product);
    setFormData({
      name: product.name,
      code: product.code,
      description: product.description || '',
      category_id: product.category_id || '',
      supplier_id: product.supplier_id || '',
      price: product.price.toString(),
      cost_price: product.cost_price?.toString() || '',
      wholesale_price: (product as any).wholesale_price?.toString() || '',
      stock_quantity: product.stock_quantity.toString(),
      min_stock_level: product.min_stock_level?.toString() || '0',
      item_type: product.item_type || 'product',
      image_url: (product as any).image_url || '',
    });
    setImagePreview((product as any).image_url || null);
    setShowDialog(true);
  };

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Are you sure you want to delete ${name}?`)) return;

    try {
      const { error } = await supabase
        .from('products')
        .update({ is_active: false })
        .eq('id', id);

      if (error) throw error;

      toast({
        title: "Success",
        description: `Product ${name} deleted`
      });

      fetchData();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive"
      });
    }
  };

  const resetForm = () => {
    setFormData({
      name: '',
      code: '',
      description: '',
      category_id: '',
      supplier_id: '',
      price: '',
      cost_price: '',
      wholesale_price: '',
      stock_quantity: '0',
      min_stock_level: '0',
      item_type: 'product',
      image_url: '',
    });
    setEditingProduct(null);
    setImageFile(null);
    setImagePreview(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file type
    if (!file.type.startsWith('image/')) {
      toast({ title: "Error", description: "Please select an image file", variant: "destructive" });
      return;
    }

    // Validate file size (max 2MB)
    if (file.size > 2 * 1024 * 1024) {
      toast({ title: "Error", description: "Image must be less than 2MB", variant: "destructive" });
      return;
    }

    setImageFile(file);
    const reader = new FileReader();
    reader.onload = (e) => setImagePreview(e.target?.result as string);
    reader.readAsDataURL(file);
  };

  const clearImage = () => {
    setImageFile(null);
    setImagePreview(null);
    setFormData({ ...formData, image_url: '' });
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const filteredProducts = products.filter(p =>
    p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.code.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-4 h-full flex flex-col">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold flex items-center gap-2">
          <Package className="h-5 w-5" />
          Product Management
        </h2>
        <div className="flex items-center gap-3">
          <div className="relative">
            <Search className="h-4 w-4 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search products..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-8 w-48 h-9"
            />
          </div>
          <Button onClick={() => { resetForm(); setShowDialog(true); }} size="sm">
            <Plus className="h-4 w-4 mr-1" />
            New Product
          </Button>
        </div>
      </div>

      <Card className="flex-1 flex flex-col overflow-hidden">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">All Products ({filteredProducts.length})</CardTitle>
        </CardHeader>
        <CardContent className="flex-1 overflow-hidden p-0">
          <ScrollArea className="h-full">
            <Table>
              <TableHeader className="sticky top-0 bg-background z-10">
                <TableRow>
                  <TableHead className="text-xs">Code</TableHead>
                  <TableHead className="text-xs">Name</TableHead>
                  <TableHead className="text-xs">Category</TableHead>
                  <TableHead className="text-xs">Supplier</TableHead>
                  <TableHead className="text-xs text-right">Stock</TableHead>
                  <TableHead className="text-xs text-right">Price</TableHead>
                  <TableHead className="text-xs text-right">Cost</TableHead>
                  <TableHead className="text-xs">Status</TableHead>
                  <TableHead className="text-xs text-center">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredProducts.map((product) => (
                  <TableRow key={product.id}>
                    <TableCell className="font-mono text-xs">{product.code}</TableCell>
                    <TableCell className="font-medium text-xs">{product.name}</TableCell>
                    <TableCell className="text-xs">{product.categories?.name || '-'}</TableCell>
                    <TableCell className="text-xs">{product.suppliers?.name || '-'}</TableCell>
                    <TableCell className="text-right">
                      <Badge 
                        variant={product.stock_quantity <= (product.min_stock_level || 0) ? "destructive" : "default"}
                        className="text-xs"
                      >
                        {product.stock_quantity}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right text-xs">KES {product.price?.toFixed(2)}</TableCell>
                    <TableCell className="text-right text-xs">{product.cost_price ? `KES ${product.cost_price.toFixed(2)}` : '-'}</TableCell>
                    <TableCell>
                      <Badge variant="default" className="text-xs">Active</Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-1 justify-center">
                        <Button size="sm" variant="outline" className="h-7 w-7 p-0" onClick={() => handleEdit(product)}>
                          <Edit className="h-3 w-3" />
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          className="h-7 w-7 p-0"
                          onClick={() => handleDelete(product.id, product.name)}
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                {filteredProducts.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={9} className="text-center text-muted-foreground py-8">
                      {loading ? 'Loading products...' : 'No products found'}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </ScrollArea>
        </CardContent>
      </Card>

      <Dialog open={showDialog} onOpenChange={(open) => { setShowDialog(open); if (!open) resetForm(); }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-sm uppercase">{editingProduct ? 'EDIT PRODUCT' : 'CREATE NEW PRODUCT'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-2">
            {/* Image Upload */}
            <div className="flex flex-col items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageSelect}
                className="hidden"
              />
              {imagePreview ? (
                <div className="relative">
                  <img src={imagePreview} alt="Product" className="w-20 h-20 object-cover rounded border" />
                  <Button
                    size="sm"
                    variant="destructive"
                    className="absolute -top-1 -right-1 h-5 w-5 p-0"
                    onClick={clearImage}
                  >
                    <X className="h-3 w-3" />
                  </Button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-20 h-20 border-2 border-dashed rounded flex flex-col items-center justify-center text-muted-foreground hover:border-primary hover:text-primary transition-colors"
                >
                  <ImagePlus className="h-6 w-6" />
                  <span className="text-[8px] mt-1">ADD IMAGE</span>
                </button>
              )}
              <p className="text-[9px] text-muted-foreground">Optional. Max 2MB</p>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label className="text-[10px] uppercase">Product Name *</Label>
                <Input
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Enter product name"
                  className="h-7 text-xs"
                />
              </div>
              <div>
                <Label className="text-[10px] uppercase">Product Code *</Label>
                <Input
                  value={formData.code}
                  onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                  placeholder="SKU-001"
                  className="h-7 text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <Label className="text-[10px] uppercase">Item Type *</Label>
                <Select value={formData.item_type} onValueChange={(value) => setFormData({ ...formData, item_type: value })}>
                  <SelectTrigger className="h-7 text-[10px]">
                    <SelectValue placeholder="Select type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="product" className="text-xs">PRODUCT</SelectItem>
                    <SelectItem value="service" className="text-xs">SERVICE</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-[10px] uppercase">Category</Label>
                <Select value={formData.category_id || undefined} onValueChange={(value) => setFormData({ ...formData, category_id: value })}>
                  <SelectTrigger className="h-7 text-[10px]">
                    <SelectValue placeholder="Select" />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.filter(cat => cat.id).map(cat => (
                      <SelectItem key={cat.id} value={cat.id} className="text-xs">{cat.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-[10px] uppercase">Supplier</Label>
                <Select value={formData.supplier_id || undefined} onValueChange={(value) => setFormData({ ...formData, supplier_id: value })}>
                  <SelectTrigger className="h-7 text-[10px]">
                    <SelectValue placeholder="Select" />
                  </SelectTrigger>
                  <SelectContent>
                    {suppliers.filter(sup => sup.id).map(sup => (
                      <SelectItem key={sup.id} value={sup.id} className="text-xs">{sup.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <Label className="text-[10px] uppercase">Cost / Buying Price</Label>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  value={formData.cost_price}
                  onChange={(e) => setFormData({ ...formData, cost_price: e.target.value })}
                  placeholder="0.00"
                  className="h-7 text-xs"
                />
              </div>
              <div>
                <Label className="text-[10px] uppercase">Retail Price *</Label>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  value={formData.price}
                  onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                  placeholder="0.00"
                  className="h-7 text-xs"
                />
              </div>
              <div>
                <Label className="text-[10px] uppercase">Wholesale Price</Label>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  value={formData.wholesale_price}
                  onChange={(e) => setFormData({ ...formData, wholesale_price: e.target.value })}
                  placeholder="0.00"
                  className="h-7 text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label className="text-[10px] uppercase">Stock Quantity</Label>
                <Input
                  type="number"
                  min="0"
                  value={formData.stock_quantity}
                  onChange={(e) => setFormData({ ...formData, stock_quantity: e.target.value })}
                  placeholder="0"
                  className="h-7 text-xs"
                  disabled={!!editingProduct}
                />
              </div>
              <div>
                <Label className="text-[10px] uppercase">Min Stock Level</Label>
                <Input
                  type="number"
                  min="0"
                  value={formData.min_stock_level}
                  onChange={(e) => setFormData({ ...formData, min_stock_level: e.target.value })}
                  placeholder="0"
                  className="h-7 text-xs"
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => { resetForm(); setShowDialog(false); }} className="text-xs uppercase">
              CANCEL
            </Button>
            <Button size="sm" onClick={handleSubmit} className="text-xs uppercase">
              {editingProduct ? 'UPDATE PRODUCT' : 'CREATE PRODUCT'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default ProductCreation;
