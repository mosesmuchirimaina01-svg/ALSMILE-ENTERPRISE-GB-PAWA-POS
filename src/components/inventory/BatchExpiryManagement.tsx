import React, { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertTriangle, Calendar, Package, Plus, Search, Clock, XCircle, AlertCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/components/ui/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { format, differenceInDays, addDays } from "date-fns";

interface ExpiringProduct {
  id: string;
  name: string;
  code: string;
  stock_quantity: number;
  expiry_date: string;
  batch_number: string | null;
  price: number;
  cost_price: number;
  expiry_status: 'expired' | 'critical' | 'warning' | 'ok';
  days_to_expiry: number;
}

interface ProductBatch {
  id: string;
  product_id: string;
  batch_number: string;
  quantity: number;
  manufacturing_date: string | null;
  expiry_date: string | null;
  cost_price: number | null;
  selling_price: number | null;
  received_date: string;
  notes: string | null;
  is_active: boolean;
  product?: {
    name: string;
    code: string;
  };
}

export const BatchExpiryManagement: React.FC = () => {
  const [expiringProducts, setExpiringProducts] = useState<ExpiringProduct[]>([]);
  const [batches, setBatches] = useState<ProductBatch[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [activeTab, setActiveTab] = useState("expiry-alerts");
  const [showBatchDialog, setShowBatchDialog] = useState(false);
  const [batchForm, setBatchForm] = useState({
    product_id: '',
    batch_number: '',
    quantity: '',
    manufacturing_date: '',
    expiry_date: '',
    cost_price: '',
    selling_price: '',
    notes: ''
  });

  const { toast } = useToast();
  const { selectedCompany } = useAuth();

  useEffect(() => {
    if (selectedCompany?.id) {
      fetchData();
    }
  }, [selectedCompany]);

  const fetchData = async () => {
    if (!selectedCompany?.id) return;
    setLoading(true);

    try {
      // Fetch products with expiry dates
      const { data: productsData, error: productsError } = await supabase
        .from('products')
        .select('*')
        .eq('company_id', selectedCompany.id)
        .eq('is_active', true)
        .not('expiry_date', 'is', null)
        .order('expiry_date');

      if (productsError) throw productsError;

      // Calculate expiry status for each product
      const expProducts = productsData?.map(p => {
        const daysToExpiry = differenceInDays(new Date(p.expiry_date), new Date());
        let status: 'expired' | 'critical' | 'warning' | 'ok' = 'ok';
        if (daysToExpiry <= 0) status = 'expired';
        else if (daysToExpiry <= 7) status = 'critical';
        else if (daysToExpiry <= 30) status = 'warning';

        return {
          ...p,
          expiry_status: status,
          days_to_expiry: daysToExpiry
        };
      }) || [];

      setExpiringProducts(expProducts);

      // Fetch all products for batch creation
      const { data: allProducts } = await supabase
        .from('products')
        .select('id, name, code')
        .eq('company_id', selectedCompany.id)
        .eq('is_active', true)
        .order('name');

      setProducts(allProducts || []);

      // Fetch batches
      const { data: batchesData } = await supabase
        .from('product_batches')
        .select(`
          *,
          product:products(name, code)
        `)
        .eq('company_id', selectedCompany.id)
        .eq('is_active', true)
        .order('expiry_date');

      setBatches(batchesData || []);

    } catch (error) {
      console.error('Error fetching data:', error);
      toast({
        title: "Error",
        description: "Failed to fetch expiry data",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleAddBatch = async () => {
    if (!batchForm.product_id || !batchForm.batch_number || !batchForm.quantity) {
      toast({ title: "Error", description: "Fill required fields", variant: "destructive" });
      return;
    }

    try {
      const { error } = await supabase.from('product_batches').insert({
        product_id: batchForm.product_id,
        batch_number: batchForm.batch_number,
        quantity: parseInt(batchForm.quantity),
        manufacturing_date: batchForm.manufacturing_date || null,
        expiry_date: batchForm.expiry_date || null,
        cost_price: batchForm.cost_price ? parseFloat(batchForm.cost_price) : null,
        selling_price: batchForm.selling_price ? parseFloat(batchForm.selling_price) : null,
        notes: batchForm.notes || null,
        company_id: selectedCompany?.id
      });

      if (error) throw error;

      toast({ title: "Success", description: "Batch added successfully" });
      setShowBatchDialog(false);
      resetBatchForm();
      fetchData();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    }
  };

  const resetBatchForm = () => {
    setBatchForm({
      product_id: '',
      batch_number: '',
      quantity: '',
      manufacturing_date: '',
      expiry_date: '',
      cost_price: '',
      selling_price: '',
      notes: ''
    });
  };

  const getExpiryBadge = (status: string, days: number) => {
    switch (status) {
      case 'expired':
        return <Badge variant="destructive" className="gap-1"><XCircle className="h-3 w-3" /> Expired</Badge>;
      case 'critical':
        return <Badge variant="destructive" className="gap-1 bg-orange-500"><AlertTriangle className="h-3 w-3" /> {days} days</Badge>;
      case 'warning':
        return <Badge variant="secondary" className="gap-1 bg-yellow-100 text-yellow-800"><AlertCircle className="h-3 w-3" /> {days} days</Badge>;
      default:
        return <Badge variant="outline" className="gap-1"><Calendar className="h-3 w-3" /> {days} days</Badge>;
    }
  };

  const expiredCount = expiringProducts.filter(p => p.expiry_status === 'expired').length;
  const criticalCount = expiringProducts.filter(p => p.expiry_status === 'critical').length;
  const warningCount = expiringProducts.filter(p => p.expiry_status === 'warning').length;

  const filteredProducts = expiringProducts.filter(p =>
    p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.code.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (loading) {
    return <div className="flex items-center justify-center h-64">Loading...</div>;
  }

  return (
    <div className="h-full flex flex-col space-y-4">
      {/* Summary Cards */}
      <div className="grid grid-cols-4 gap-3">
        <Card className="p-3 border-l-4 border-l-red-500">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">Expired</p>
              <p className="text-2xl font-bold text-red-600">{expiredCount}</p>
            </div>
            <XCircle className="h-6 w-6 text-red-500" />
          </div>
        </Card>
        <Card className="p-3 border-l-4 border-l-orange-500">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">Critical (&lt;7 days)</p>
              <p className="text-2xl font-bold text-orange-600">{criticalCount}</p>
            </div>
            <AlertTriangle className="h-6 w-6 text-orange-500" />
          </div>
        </Card>
        <Card className="p-3 border-l-4 border-l-yellow-500">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">Warning (&lt;30 days)</p>
              <p className="text-2xl font-bold text-yellow-600">{warningCount}</p>
            </div>
            <Clock className="h-6 w-6 text-yellow-500" />
          </div>
        </Card>
        <Card className="p-3 border-l-4 border-l-primary">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">Total Batches</p>
              <p className="text-2xl font-bold">{batches.length}</p>
            </div>
            <Package className="h-6 w-6 text-primary" />
          </div>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col">
        <div className="flex items-center justify-between mb-3">
          <TabsList>
            <TabsTrigger value="expiry-alerts">Expiry Alerts</TabsTrigger>
            <TabsTrigger value="batch-management">Batch Management</TabsTrigger>
          </TabsList>
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search products..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-8 w-48 h-9"
              />
            </div>
            <Button size="sm" onClick={() => setShowBatchDialog(true)}>
              <Plus className="h-4 w-4 mr-1" /> Add Batch
            </Button>
          </div>
        </div>

        <TabsContent value="expiry-alerts" className="flex-1 m-0">
          <Card className="h-full flex flex-col">
            <CardContent className="flex-1 overflow-hidden p-0">
              <div className="overflow-auto h-full">
                <Table>
                  <TableHeader className="sticky top-0 bg-background z-10">
                    <TableRow>
                      <TableHead className="text-xs">Code</TableHead>
                      <TableHead className="text-xs">Product</TableHead>
                      <TableHead className="text-xs">Batch</TableHead>
                      <TableHead className="text-xs text-right">Stock</TableHead>
                      <TableHead className="text-xs">Expiry Date</TableHead>
                      <TableHead className="text-xs">Status</TableHead>
                      <TableHead className="text-xs text-right">Value</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredProducts.map((product) => (
                      <TableRow key={product.id} className={product.expiry_status === 'expired' ? 'bg-red-50' : ''}>
                        <TableCell className="text-xs font-mono">{product.code}</TableCell>
                        <TableCell className="text-xs font-medium">{product.name}</TableCell>
                        <TableCell className="text-xs">{product.batch_number || '-'}</TableCell>
                        <TableCell className="text-xs text-right">{product.stock_quantity}</TableCell>
                        <TableCell className="text-xs">
                          {format(new Date(product.expiry_date), 'dd MMM yyyy')}
                        </TableCell>
                        <TableCell>
                          {getExpiryBadge(product.expiry_status, product.days_to_expiry)}
                        </TableCell>
                        <TableCell className="text-xs text-right">
                          KES {((product.cost_price || 0) * product.stock_quantity).toLocaleString()}
                        </TableCell>
                      </TableRow>
                    ))}
                    {filteredProducts.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={7} className="text-center text-muted-foreground py-8">
                          No products with expiry dates found
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="batch-management" className="flex-1 m-0">
          <Card className="h-full flex flex-col">
            <CardContent className="flex-1 overflow-hidden p-0">
              <div className="overflow-auto h-full">
                <Table>
                  <TableHeader className="sticky top-0 bg-background z-10">
                    <TableRow>
                      <TableHead className="text-xs">Product</TableHead>
                      <TableHead className="text-xs">Batch No.</TableHead>
                      <TableHead className="text-xs text-right">Qty</TableHead>
                      <TableHead className="text-xs">Mfg Date</TableHead>
                      <TableHead className="text-xs">Expiry Date</TableHead>
                      <TableHead className="text-xs">Received</TableHead>
                      <TableHead className="text-xs text-right">Cost</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {batches.map((batch) => (
                      <TableRow key={batch.id}>
                        <TableCell className="text-xs">
                          <div>
                            <div className="font-medium">{batch.product?.name}</div>
                            <div className="text-muted-foreground font-mono">{batch.product?.code}</div>
                          </div>
                        </TableCell>
                        <TableCell className="text-xs font-mono">{batch.batch_number}</TableCell>
                        <TableCell className="text-xs text-right font-bold">{batch.quantity}</TableCell>
                        <TableCell className="text-xs">
                          {batch.manufacturing_date ? format(new Date(batch.manufacturing_date), 'dd/MM/yy') : '-'}
                        </TableCell>
                        <TableCell className="text-xs">
                          {batch.expiry_date ? format(new Date(batch.expiry_date), 'dd/MM/yy') : '-'}
                        </TableCell>
                        <TableCell className="text-xs">
                          {format(new Date(batch.received_date), 'dd/MM/yy')}
                        </TableCell>
                        <TableCell className="text-xs text-right">
                          {batch.cost_price ? `KES ${batch.cost_price}` : '-'}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Add Batch Dialog */}
      <Dialog open={showBatchDialog} onOpenChange={setShowBatchDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Add New Batch</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <Label className="text-xs">Product *</Label>
              <Select value={batchForm.product_id} onValueChange={(v) => setBatchForm({...batchForm, product_id: v})}>
                <SelectTrigger>
                  <SelectValue placeholder="Select product" />
                </SelectTrigger>
                <SelectContent>
                  {products.map(p => (
                    <SelectItem key={p.id} value={p.id}>{p.name} ({p.code})</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs">Batch Number *</Label>
                <Input
                  value={batchForm.batch_number}
                  onChange={(e) => setBatchForm({...batchForm, batch_number: e.target.value})}
                  placeholder="e.g. BTN001"
                />
              </div>
              <div>
                <Label className="text-xs">Quantity *</Label>
                <Input
                  type="number"
                  value={batchForm.quantity}
                  onChange={(e) => setBatchForm({...batchForm, quantity: e.target.value})}
                  placeholder="0"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs">Manufacturing Date</Label>
                <Input
                  type="date"
                  value={batchForm.manufacturing_date}
                  onChange={(e) => setBatchForm({...batchForm, manufacturing_date: e.target.value})}
                />
              </div>
              <div>
                <Label className="text-xs">Expiry Date</Label>
                <Input
                  type="date"
                  value={batchForm.expiry_date}
                  onChange={(e) => setBatchForm({...batchForm, expiry_date: e.target.value})}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs">Cost Price</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={batchForm.cost_price}
                  onChange={(e) => setBatchForm({...batchForm, cost_price: e.target.value})}
                  placeholder="0.00"
                />
              </div>
              <div>
                <Label className="text-xs">Selling Price</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={batchForm.selling_price}
                  onChange={(e) => setBatchForm({...batchForm, selling_price: e.target.value})}
                  placeholder="0.00"
                />
              </div>
            </div>
            <div>
              <Label className="text-xs">Notes</Label>
              <Input
                value={batchForm.notes}
                onChange={(e) => setBatchForm({...batchForm, notes: e.target.value})}
                placeholder="Optional notes"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowBatchDialog(false)}>Cancel</Button>
            <Button onClick={handleAddBatch}>Add Batch</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default BatchExpiryManagement;
