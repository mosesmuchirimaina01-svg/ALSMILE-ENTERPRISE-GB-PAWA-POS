import React, { useState, useRef } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Search, Save, X, ImagePlus } from "lucide-react";

type Product = {
  id: string;
  code: string;
  name: string;
  price: number;
  stock_quantity: number;
  min_stock_level: number;
  is_active: boolean;
  image_url?: string | null;
};

export const ProductEdit: React.FC = () => {
  const { profile } = useAuth();
  const { toast } = useToast();
  const [searchCode, setSearchCode] = useState("");
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [editForm, setEditForm] = useState({
    name: "",
    stock_quantity: 0,
    min_stock_level: 0,
  });
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSearch = async () => {
    if (!searchCode.trim() || !profile?.company_id) return;

    try {
      const { data, error } = await supabase
        .from('products')
        .select('*')
        .eq('company_id', profile.company_id)
        .eq('code', searchCode)
        .maybeSingle();

      if (error) throw error;

      if (data) {
        setSelectedProduct(data as Product);
        setEditForm({
          name: data.name,
          stock_quantity: data.stock_quantity,
          min_stock_level: data.min_stock_level || 0,
        });
        setImagePreview((data as any).image_url || null);
      } else {
        toast({ title: "Not Found", description: "Product not found", variant: "destructive" });
      }
    } catch (error) {
      console.error('Error searching product:', error);
      toast({ title: "Error", description: "Failed to search product", variant: "destructive" });
    }
  };

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      toast({ title: "Error", description: "Image must be less than 2MB", variant: "destructive" });
      return;
    }
    setImageFile(file);
    const reader = new FileReader();
    reader.onload = (e) => setImagePreview(e.target?.result as string);
    reader.readAsDataURL(file);
  };

  const handleSave = async () => {
    if (!selectedProduct || !profile?.company_id) return;

    try {
      let imageUrl = selectedProduct.image_url;

      if (imageFile) {
        const fileExt = imageFile.name.split('.').pop();
        const filePath = `${profile.company_id}/${selectedProduct.id}.${fileExt}`;
        const { error: uploadError } = await supabase.storage
          .from('product-images')
          .upload(filePath, imageFile, { upsert: true });
        if (uploadError) throw uploadError;
        const { data: urlData } = supabase.storage.from('product-images').getPublicUrl(filePath);
        imageUrl = urlData.publicUrl;
      }

      const { error } = await supabase
        .from('products')
        .update({
          name: editForm.name,
          stock_quantity: editForm.stock_quantity,
          min_stock_level: editForm.min_stock_level,
          image_url: imageUrl,
        })
        .eq('id', selectedProduct.id);

      if (error) throw error;

      toast({ title: "Success", description: "Product updated successfully" });
      setSelectedProduct(null);
      setSearchCode("");
      setEditForm({ name: "", stock_quantity: 0, min_stock_level: 0 });
      setImageFile(null);
      setImagePreview(null);
    } catch (error) {
      console.error('Error updating product:', error);
      toast({ title: "Error", description: "Failed to update product", variant: "destructive" });
    }
  };

  const handleCancel = () => {
    setSelectedProduct(null);
    setSearchCode("");
    setEditForm({ name: "", stock_quantity: 0, min_stock_level: 0 });
    setImageFile(null);
    setImagePreview(null);
  };

  return (
    <div className="p-4">
      <Card>
        <CardHeader>
          <CardTitle>Edit Product</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-2">
            <Input
              placeholder="Enter product code..."
              value={searchCode}
              onChange={(e) => setSearchCode(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
            />
            <Button onClick={handleSearch}>
              <Search className="h-4 w-4" />
            </Button>
          </div>

          {selectedProduct && (
            <div className="space-y-4 border-t pt-4">
              {/* Product Image */}
              <div className="flex items-center gap-4">
                <input ref={fileInputRef} type="file" accept="image/*" onChange={handleImageSelect} className="hidden" />
                {imagePreview ? (
                  <div className="relative">
                    <img src={imagePreview} alt="Product" className="w-16 h-16 object-cover rounded border" />
                    <Button size="sm" variant="destructive" className="absolute -top-1 -right-1 h-5 w-5 p-0"
                      onClick={() => { setImageFile(null); setImagePreview(null); }}>
                      <X className="h-3 w-3" />
                    </Button>
                  </div>
                ) : (
                  <button type="button" onClick={() => fileInputRef.current?.click()}
                    className="w-16 h-16 border-2 border-dashed rounded flex flex-col items-center justify-center text-muted-foreground hover:border-primary">
                    <ImagePlus className="h-5 w-5" />
                    <span className="text-[7px]">IMAGE</span>
                  </button>
                )}
                <div className="flex-1">
                  <Label>Product Code</Label>
                  <Input value={selectedProduct.code} disabled />
                </div>
              </div>

              <div className="grid gap-2">
                <Label>Product Name</Label>
                <Input value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} />
              </div>

              <div className="grid gap-2">
                <Label>Stock Quantity</Label>
                <Input type="number" value={editForm.stock_quantity}
                  onChange={(e) => setEditForm({ ...editForm, stock_quantity: parseInt(e.target.value) || 0 })} />
              </div>

              <div className="grid gap-2">
                <Label>Minimum Stock Level</Label>
                <Input type="number" value={editForm.min_stock_level}
                  onChange={(e) => setEditForm({ ...editForm, min_stock_level: parseInt(e.target.value) || 0 })} />
              </div>

              <div className="flex gap-2 justify-end">
                <Button variant="outline" onClick={handleCancel}>
                  <X className="h-4 w-4 mr-1" /> Cancel
                </Button>
                <Button onClick={handleSave}>
                  <Save className="h-4 w-4 mr-1" /> Save Changes
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
