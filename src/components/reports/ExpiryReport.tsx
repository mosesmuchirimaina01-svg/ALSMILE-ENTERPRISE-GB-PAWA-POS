import React, { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { AlertTriangle, XCircle, Clock, Download, Package, DollarSign, Calendar, Search, Plus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/components/ui/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { format, differenceInDays } from "date-fns";
import { PieChart, Pie, Cell, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from "recharts";

interface ExpiryProduct {
  id: string;
  name: string;
  code: string;
  stock_quantity: number;
  expiry_date: string;
  batch_number: string | null;
  price: number;
  cost_price: number;
  status: 'expired' | 'critical' | 'warning' | 'ok';
  days_to_expiry: number;
}

const COLORS = ['#ef4444', '#f97316', '#eab308', '#22c55e'];

export const ExpiryReport: React.FC = () => {
  const [products, setProducts] = useState<ExpiryProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [addSearch, setAddSearch] = useState('');
  const [addResults, setAddResults] = useState<any[]>([]);
  const [selectedProduct, setSelectedProduct] = useState<any>(null);
  const [expiryDate, setExpiryDate] = useState('');
  const [batchNumber, setBatchNumber] = useState('');
  const [addLoading, setAddLoading] = useState(false);

  const { toast } = useToast();
  const { selectedCompany } = useAuth();

  useEffect(() => {
    if (selectedCompany?.id) {
      fetchProducts();
    }
  }, [selectedCompany]);

  const fetchProducts = async () => {
    if (!selectedCompany?.id) return;
    setLoading(true);

    try {
      const { data, error } = await supabase
        .from('products')
        .select('*')
        .eq('company_id', selectedCompany.id)
        .eq('is_active', true)
        .not('expiry_date', 'is', null)
        .order('expiry_date');

      if (error) throw error;

      const productsWithStatus = data?.map(p => {
        const daysToExpiry = differenceInDays(new Date(p.expiry_date), new Date());
        let status: 'expired' | 'critical' | 'warning' | 'ok' = 'ok';
        if (daysToExpiry <= 0) status = 'expired';
        else if (daysToExpiry <= 7) status = 'critical';
        else if (daysToExpiry <= 30) status = 'warning';

        return {
          ...p,
          status,
          days_to_expiry: daysToExpiry
        };
      }) || [];

      setProducts(productsWithStatus);
    } catch (error) {
      console.error('Error fetching products:', error);
      toast({
        title: "Error",
        description: "Failed to fetch expiry data",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const expiredProducts = products.filter(p => p.status === 'expired');
  const criticalProducts = products.filter(p => p.status === 'critical');
  const warningProducts = products.filter(p => p.status === 'warning');
  const okProducts = products.filter(p => p.status === 'ok');

  const expiredValue = expiredProducts.reduce((sum, p) => sum + (p.cost_price || 0) * p.stock_quantity, 0);
  const criticalValue = criticalProducts.reduce((sum, p) => sum + (p.cost_price || 0) * p.stock_quantity, 0);
  const warningValue = warningProducts.reduce((sum, p) => sum + (p.cost_price || 0) * p.stock_quantity, 0);
  const atRiskValue = expiredValue + criticalValue + warningValue;

  const pieData = [
    { name: 'Expired', value: expiredProducts.length, color: '#ef4444' },
    { name: 'Critical (<7d)', value: criticalProducts.length, color: '#f97316' },
    { name: 'Warning (<30d)', value: warningProducts.length, color: '#eab308' },
    { name: 'OK', value: okProducts.length, color: '#22c55e' },
  ];

  const valueData = [
    { name: 'Expired', value: expiredValue },
    { name: 'Critical', value: criticalValue },
    { name: 'Warning', value: warningValue },
  ];

  const filteredProducts = products.filter(p => {
    const matchesFilter = filter === 'all' || p.status === filter;
    const matchesSearch = !searchTerm || 
      p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.code.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesFilter && matchesSearch;
  });

  const searchProductsToAdd = async (term: string) => {
    if (!selectedCompany?.id || term.length < 2) {
      setAddResults([]);
      return;
    }
    const { data } = await supabase
      .from('products')
      .select('id, code, name, price, cost_price, stock_quantity')
      .eq('company_id', selectedCompany.id)
      .eq('is_active', true)
      .or(`name.ilike.%${term}%,code.ilike.%${term}%`)
      .limit(10);
    setAddResults(data || []);
  };

  const handleAddExpiry = async () => {
    if (!selectedProduct || !expiryDate || !selectedCompany?.id) return;
    setAddLoading(true);
    try {
      const { error } = await supabase
        .from('products')
        .update({ expiry_date: expiryDate, batch_number: batchNumber || null })
        .eq('id', selectedProduct.id)
        .eq('company_id', selectedCompany.id);
      if (error) throw error;
      toast({ title: "Success", description: `Expiry date set for ${selectedProduct.name}` });
      setShowAddDialog(false);
      setSelectedProduct(null);
      setExpiryDate('');
      setBatchNumber('');
      setAddSearch('');
      setAddResults([]);
      fetchProducts();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } finally {
      setAddLoading(false);
    }
  };

  const getStatusBadge = (status: string, days: number) => {
    switch (status) {
      case 'expired':
        return <Badge variant="destructive" className="gap-1"><XCircle className="h-3 w-3" /> Expired</Badge>;
      case 'critical':
        return <Badge className="gap-1 bg-orange-500"><AlertTriangle className="h-3 w-3" /> {days}d left</Badge>;
      case 'warning':
        return <Badge variant="secondary" className="gap-1 bg-yellow-100 text-yellow-800"><Clock className="h-3 w-3" /> {days}d left</Badge>;
      default:
        return <Badge variant="outline" className="gap-1 text-green-600"><Calendar className="h-3 w-3" /> {days}d</Badge>;
    }
  };

  const exportToCSV = () => {
    const headers = ['Code', 'Product', 'Batch', 'Stock', 'Expiry Date', 'Days Left', 'Status', 'Value at Risk'];
    const rows = filteredProducts.map(p => [
      p.code,
      p.name,
      p.batch_number || '',
      p.stock_quantity,
      format(new Date(p.expiry_date), 'yyyy-MM-dd'),
      p.days_to_expiry,
      p.status,
      ((p.cost_price || 0) * p.stock_quantity).toFixed(2)
    ]);

    const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `expiry_report_${format(new Date(), 'yyyy-MM-dd')}.csv`;
    a.click();
  };

  if (loading) {
    return <div className="flex items-center justify-center h-64">Loading...</div>;
  }

  return (
    <div className="h-full flex flex-col space-y-4">
      {/* Summary Cards */}
      <div className="grid grid-cols-5 gap-3">
        <Card className="p-3 border-l-4 border-l-red-500">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">Expired</p>
              <p className="text-xl font-bold text-red-600">{expiredProducts.length}</p>
            </div>
            <XCircle className="h-5 w-5 text-red-500" />
          </div>
        </Card>
        <Card className="p-3 border-l-4 border-l-orange-500">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">Critical</p>
              <p className="text-xl font-bold text-orange-600">{criticalProducts.length}</p>
            </div>
            <AlertTriangle className="h-5 w-5 text-orange-500" />
          </div>
        </Card>
        <Card className="p-3 border-l-4 border-l-yellow-500">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">Warning</p>
              <p className="text-xl font-bold text-yellow-600">{warningProducts.length}</p>
            </div>
            <Clock className="h-5 w-5 text-yellow-500" />
          </div>
        </Card>
        <Card className="p-3 border-l-4 border-l-green-500">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">OK</p>
              <p className="text-xl font-bold text-green-600">{okProducts.length}</p>
            </div>
            <Package className="h-5 w-5 text-green-500" />
          </div>
        </Card>
        <Card className="p-3 border-l-4 border-l-primary">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">At Risk Value</p>
              <p className="text-xl font-bold">KES {atRiskValue.toLocaleString()}</p>
            </div>
            <DollarSign className="h-5 w-5 text-primary" />
          </div>
        </Card>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-2 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Products by Status</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={180}>
              <PieChart>
                <Pie
                  data={pieData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={70}
                  label={({ name, value }) => `${name}: ${value}`}
                >
                  {pieData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Value at Risk by Status</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={valueData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" fontSize={10} />
                <YAxis fontSize={10} />
                <Tooltip formatter={(v: number) => `KES ${v.toLocaleString()}`} />
                <Bar dataKey="value" fill="#ef4444" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Search, Filter and Actions */}
      <div className="flex items-center gap-2 flex-wrap">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by code or name..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-8 h-9 text-sm"
          />
        </div>
        <Select value={filter} onValueChange={setFilter}>
          <SelectTrigger className="w-40">
            <SelectValue placeholder="Filter by status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Products</SelectItem>
            <SelectItem value="expired">Expired</SelectItem>
            <SelectItem value="critical">Critical (&lt;7 days)</SelectItem>
            <SelectItem value="warning">Warning (&lt;30 days)</SelectItem>
            <SelectItem value="ok">OK</SelectItem>
          </SelectContent>
        </Select>
        <Button size="sm" onClick={() => setShowAddDialog(true)}>
          <Plus className="h-4 w-4 mr-1" /> Add Expiry
        </Button>
        <Button variant="outline" size="sm" onClick={exportToCSV}>
          <Download className="h-4 w-4 mr-1" /> Export
        </Button>
      </div>

      <Card className="flex-1 flex flex-col">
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
                  <TableHead className="text-xs text-right">Value at Risk</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredProducts.map((product) => (
                  <TableRow 
                    key={product.id} 
                    className={product.status === 'expired' ? 'bg-destructive/10' : product.status === 'critical' ? 'bg-orange-50' : ''}
                  >
                    <TableCell className="text-xs font-mono">{product.code}</TableCell>
                    <TableCell className="text-xs font-medium">{product.name}</TableCell>
                    <TableCell className="text-xs">{product.batch_number || '-'}</TableCell>
                    <TableCell className="text-xs text-right font-bold">{product.stock_quantity}</TableCell>
                    <TableCell className="text-xs">
                      {format(new Date(product.expiry_date), 'dd MMM yyyy')}
                    </TableCell>
                    <TableCell>
                      {getStatusBadge(product.status, product.days_to_expiry)}
                    </TableCell>
                    <TableCell className="text-xs text-right">
                      KES {((product.cost_price || 0) * product.stock_quantity).toLocaleString()}
                    </TableCell>
                  </TableRow>
                ))}
                {filteredProducts.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center text-muted-foreground py-8">
                      No products match the selected filter
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Add Expiry Dialog */}
      <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-sm uppercase font-semibold">Add / Update Product Expiry</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label className="text-xs">Search Product (code or name)</Label>
              <Input
                placeholder="Type to search..."
                value={addSearch}
                onChange={(e) => {
                  setAddSearch(e.target.value);
                  searchProductsToAdd(e.target.value);
                }}
                className="mt-1"
              />
              {addResults.length > 0 && !selectedProduct && (
                <div className="border rounded mt-1 max-h-40 overflow-auto">
                  {addResults.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => {
                        setSelectedProduct(p);
                        setAddSearch(`${p.code} - ${p.name}`);
                        setAddResults([]);
                      }}
                      className="w-full text-left px-3 py-2 text-xs hover:bg-accent border-b last:border-b-0"
                    >
                      <span className="font-mono">{p.code}</span> — {p.name} (Stock: {p.stock_quantity})
                    </button>
                  ))}
                </div>
              )}
              {selectedProduct && (
                <div className="mt-2 p-2 bg-muted rounded text-xs flex justify-between items-center">
                  <span><strong>{selectedProduct.code}</strong> — {selectedProduct.name}</span>
                  <Button variant="ghost" size="sm" className="h-6 text-xs" onClick={() => {
                    setSelectedProduct(null);
                    setAddSearch('');
                  }}>Change</Button>
                </div>
              )}
            </div>
            <div>
              <Label className="text-xs">Expiry Date</Label>
              <Input type="date" value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} className="mt-1" />
            </div>
            <div>
              <Label className="text-xs">Batch Number (optional)</Label>
              <Input value={batchNumber} onChange={(e) => setBatchNumber(e.target.value)} placeholder="e.g. BATCH-001" className="mt-1" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddDialog(false)}>Cancel</Button>
            <Button onClick={handleAddExpiry} disabled={!selectedProduct || !expiryDate || addLoading}>
              {addLoading ? 'Saving...' : 'Save Expiry'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default ExpiryReport;
