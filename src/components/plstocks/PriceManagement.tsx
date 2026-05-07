import React, { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Search, Edit, Save, DollarSign } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { format } from "date-fns";

interface ProductPrice {
  id: string;
  code: string;
  name: string;
  price: number;
  cost_price: number | null;
  wholesale_price: number | null;
  updated_at: string;
}

export const PriceManagement: React.FC = () => {
  const { toast } = useToast();
  const { selectedCompany } = useAuth();
  const [products, setProducts] = useState<ProductPrice[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [editProduct, setEditProduct] = useState<ProductPrice | null>(null);
  const [newBuyPrice, setNewBuyPrice] = useState("");
  const [newSellPrice, setNewSellPrice] = useState("");
  const [newWholesalePrice, setNewWholesalePrice] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (selectedCompany?.id) fetchProducts();
  }, [selectedCompany]);

  const fetchProducts = async () => {
    if (!selectedCompany?.id) return;
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('products')
        .select('id, code, name, price, cost_price, wholesale_price, updated_at')
        .eq('company_id', selectedCompany.id)
        .eq('is_active', true)
        .order('name');
      if (error) throw error;
      setProducts(data || []);
    } catch (error) {
      toast({ title: "ERROR", description: "Failed to fetch products", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (product: ProductPrice) => {
    setEditProduct(product);
    setNewBuyPrice(String(product.cost_price || 0));
    setNewSellPrice(String(product.price));
    setNewWholesalePrice(String(product.wholesale_price || 0));
  };

  const handleSave = async () => {
    if (!editProduct) return;
    const buyPrice = parseFloat(newBuyPrice);
    const sellPrice = parseFloat(newSellPrice);

    if (isNaN(sellPrice) || sellPrice <= 0) {
      toast({ title: "ERROR", description: "Enter a valid selling price", variant: "destructive" });
      return;
    }
    if (isNaN(buyPrice) || buyPrice < 0) {
      toast({ title: "ERROR", description: "Enter a valid buying price", variant: "destructive" });
      return;
    }

    setSaving(true);
    try {
      const wholesalePrice = parseFloat(newWholesalePrice);
      const { error } = await supabase
        .from('products')
        .update({
          price: sellPrice,
          cost_price: buyPrice,
          wholesale_price: isNaN(wholesalePrice) ? null : wholesalePrice,
          updated_at: new Date().toISOString(),
        })
        .eq('id', editProduct.id)
        .eq('company_id', selectedCompany?.id);
      if (error) throw error;

      toast({ title: "SUCCESS", description: `Price updated for ${editProduct.name}` });
      setEditProduct(null);
      fetchProducts();
    } catch (error: any) {
      toast({ title: "ERROR", description: error.message || "Failed to update price", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const filtered = products.filter(p =>
    p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.code.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="h-full flex flex-col gap-3 p-2">
      <div className="flex items-center justify-between shrink-0">
        <h3 className="text-sm font-bold uppercase flex items-center gap-2">
          <DollarSign className="h-4 w-4" /> PRICE MANAGEMENT
        </h3>
        <div className="relative">
          <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            placeholder="SEARCH PRODUCT..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-48 h-8 text-xs uppercase pl-7"
          />
        </div>
      </div>

      <Card className="flex-1 flex flex-col overflow-hidden">
        <CardContent className="flex-1 overflow-hidden p-0">
          {loading ? (
            <div className="text-center py-8 text-xs uppercase">LOADING...</div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-8 text-xs text-muted-foreground uppercase">
              ⚠ NO PRODUCTS FOUND. PLEASE CREATE A RECORD.
            </div>
          ) : (
            <ScrollArea className="h-full">
              <Table>
                <TableHeader className="sticky top-0 bg-background z-10">
                  <TableRow>
                    <TableHead className="text-[10px] uppercase">CODE</TableHead>
                    <TableHead className="text-[10px] uppercase">PRODUCT NAME</TableHead>
                    <TableHead className="text-[10px] text-right uppercase">BUYING</TableHead>
                    <TableHead className="text-[10px] text-right uppercase">RETAIL</TableHead>
                    <TableHead className="text-[10px] text-right uppercase">WHOLESALE</TableHead>
                    <TableHead className="text-[10px] text-right uppercase">RETAIL MARGIN</TableHead>
                    <TableHead className="text-[10px] text-right uppercase">W/SALE MARGIN</TableHead>
                    <TableHead className="text-[10px] uppercase">UPDATED</TableHead>
                    <TableHead className="text-[10px] w-20 uppercase">ACTION</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((p) => {
                    const cost = p.cost_price || 0;
                    const retailMargin = cost > 0 ? ((p.price - cost) / cost * 100).toFixed(1) : 'N/A';
                    const wsMargin = cost > 0 && p.wholesale_price
                      ? (((p.wholesale_price - cost) / cost) * 100).toFixed(1)
                      : 'N/A';
                    return (
                      <TableRow key={p.id}>
                        <TableCell className="text-[10px] font-mono">{p.code}</TableCell>
                        <TableCell className="text-[10px] font-medium">{p.name}</TableCell>
                        <TableCell className="text-[10px] text-right">KES {cost.toLocaleString()}</TableCell>
                        <TableCell className="text-[10px] text-right font-bold">KES {p.price.toLocaleString()}</TableCell>
                        <TableCell className="text-[10px] text-right font-bold">
                          {p.wholesale_price ? `KES ${p.wholesale_price.toLocaleString()}` : '-'}
                        </TableCell>
                        <TableCell className="text-[10px] text-right">
                          <Badge variant={retailMargin !== 'N/A' && parseFloat(retailMargin) >= 20 ? 'default' : 'destructive'} className="text-[9px]">
                            {retailMargin}%
                          </Badge>
                        </TableCell>
                        <TableCell className="text-[10px] text-right">
                          <Badge variant={wsMargin !== 'N/A' && parseFloat(wsMargin) >= 10 ? 'default' : 'destructive'} className="text-[9px]">
                            {wsMargin}%
                          </Badge>
                        </TableCell>
                        <TableCell className="text-[10px]">{format(new Date(p.updated_at), 'dd/MM/yy')}</TableCell>
                        <TableCell>
                          <Button variant="outline" size="sm" className="h-6 text-[10px] uppercase" onClick={() => handleEdit(p)}>
                            <Edit className="h-3 w-3 mr-1" /> EDIT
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

      <Dialog open={!!editProduct} onOpenChange={(open) => !open && setEditProduct(null)}>
        <DialogContent className="sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle className="uppercase text-sm">EDIT PRICE - {editProduct?.name}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label className="text-xs uppercase">BUYING PRICE (KES)</Label>
              <Input type="number" step="0.01" value={newBuyPrice} onChange={(e) => setNewBuyPrice(e.target.value)} className="mt-1" />
            </div>
            <div>
              <Label className="text-xs uppercase">RETAIL / SELLING PRICE (KES)</Label>
              <Input type="number" step="0.01" value={newSellPrice} onChange={(e) => setNewSellPrice(e.target.value)} className="mt-1" />
            </div>
            <div>
              <Label className="text-xs uppercase">WHOLESALE PRICE (KES)</Label>
              <Input type="number" step="0.01" value={newWholesalePrice} onChange={(e) => setNewWholesalePrice(e.target.value)} className="mt-1" placeholder="Optional" />
            </div>
            {newBuyPrice && parseFloat(newBuyPrice) > 0 && (
              <div className="text-xs bg-muted p-2 rounded space-y-1">
                {newSellPrice && (
                  <div>RETAIL MARGIN: {(((parseFloat(newSellPrice) - parseFloat(newBuyPrice)) / parseFloat(newBuyPrice)) * 100).toFixed(1)}%</div>
                )}
                {newWholesalePrice && parseFloat(newWholesalePrice) > 0 && (
                  <div>WHOLESALE MARGIN: {(((parseFloat(newWholesalePrice) - parseFloat(newBuyPrice)) / parseFloat(newBuyPrice)) * 100).toFixed(1)}%</div>
                )}
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditProduct(null)}>CANCEL</Button>
            <Button onClick={handleSave} disabled={saving}>
              <Save className="h-3 w-3 mr-1" /> {saving ? "SAVING..." : "SAVE"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
