import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ScrollArea } from '@/components/ui/scroll-area';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Package, Download, TrendingDown, AlertTriangle, Calculator } from 'lucide-react';
import { format } from 'date-fns';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, BarChart, Bar, XAxis, YAxis, CartesianGrid } from 'recharts';

interface ProductValuation {
  id: string;
  code: string;
  name: string;
  category: string;
  quantity: number;
  unit_cost: number;
  total_value: number;
  selling_price: number;
  potential_revenue: number;
  margin_percentage: number;
}

interface CategorySummary {
  category: string;
  total_value: number;
  item_count: number;
  total_quantity: number;
}

export const InventoryValuation: React.FC = () => {
  const [products, setProducts] = useState<ProductValuation[]>([]);
  const [categorySummary, setCategorySummary] = useState<CategorySummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [valuationMethod, setValuationMethod] = useState<'weighted_avg' | 'fifo' | 'lifo'>('weighted_avg');
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');

  const { selectedCompany } = useAuth();

  useEffect(() => {
    if (selectedCompany?.id) {
      fetchInventoryData();
    }
  }, [selectedCompany, valuationMethod]);

  const fetchInventoryData = async () => {
    if (!selectedCompany?.id) return;
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('products')
        .select(`
          id, code, name, category_name, stock_quantity, cost_price, price
        `)
        .eq('company_id', selectedCompany.id)
        .eq('is_active', true)
        .order('name');

      if (error) throw error;

      const valuations: ProductValuation[] = (data || []).map(p => {
        const qty = Number(p.stock_quantity) || 0;
        const unitCost = Number(p.cost_price) || 0;
        const sellingPrice = Number(p.price) || 0;
        const totalValue = qty * unitCost;
        const potentialRevenue = qty * sellingPrice;
        const marginPct = unitCost > 0 ? ((sellingPrice - unitCost) / unitCost) * 100 : 0;

        return {
          id: p.id,
          code: p.code,
          name: p.name,
          category: p.category_name || 'Uncategorized',
          quantity: qty,
          unit_cost: unitCost,
          total_value: totalValue,
          selling_price: sellingPrice,
          potential_revenue: potentialRevenue,
          margin_percentage: marginPct,
        };
      });

      setProducts(valuations);

      // Calculate category summary
      const byCategory: Record<string, CategorySummary> = {};
      valuations.forEach(p => {
        if (!byCategory[p.category]) {
          byCategory[p.category] = { category: p.category, total_value: 0, item_count: 0, total_quantity: 0 };
        }
        byCategory[p.category].total_value += p.total_value;
        byCategory[p.category].item_count += 1;
        byCategory[p.category].total_quantity += p.quantity;
      });
      setCategorySummary(Object.values(byCategory).sort((a, b) => b.total_value - a.total_value));
    } catch (error) {
      console.error('Error fetching inventory:', error);
    } finally {
      setLoading(false);
    }
  };

  const categories = ['all', ...new Set(products.map(p => p.category))];

  const filteredProducts = products.filter(p => {
    const matchSearch = p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                       p.code.toLowerCase().includes(searchTerm.toLowerCase());
    const matchCategory = categoryFilter === 'all' || p.category === categoryFilter;
    return matchSearch && matchCategory;
  });

  const totalInventoryValue = products.reduce((sum, p) => sum + p.total_value, 0);
  const totalPotentialRevenue = products.reduce((sum, p) => sum + p.potential_revenue, 0);
  const totalUnits = products.reduce((sum, p) => sum + p.quantity, 0);
  const potentialProfit = totalPotentialRevenue - totalInventoryValue;
  const lowMarginProducts = products.filter(p => p.margin_percentage < 20 && p.margin_percentage > 0);

  const COLORS = ['#10b981', '#3b82f6', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#6366f1', '#14b8a6'];

  const exportData = () => {
    const csv = 'CODE,NAME,CATEGORY,QTY,UNIT COST,TOTAL VALUE,SELLING PRICE,MARGIN %\n' +
      filteredProducts.map(p => 
        `${p.code},"${p.name}",${p.category},${p.quantity},${p.unit_cost.toFixed(2)},${p.total_value.toFixed(2)},${p.selling_price.toFixed(2)},${p.margin_percentage.toFixed(1)}%`
      ).join('\n');

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `inventory_valuation_${format(new Date(), 'yyyy-MM-dd')}.csv`;
    a.click();
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold uppercase flex items-center gap-2">
          <Package className="h-4 w-4" />
          INVENTORY VALUATION & COGS
        </h2>
        <div className="flex gap-1">
          <Select value={valuationMethod} onValueChange={(v: any) => setValuationMethod(v)}>
            <SelectTrigger className="h-7 text-xs w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="weighted_avg">WEIGHTED AVG</SelectItem>
              <SelectItem value="fifo">FIFO</SelectItem>
              <SelectItem value="lifo">LIFO</SelectItem>
            </SelectContent>
          </Select>
          <Button size="sm" variant="outline" onClick={exportData} className="h-7 text-xs uppercase">
            <Download className="h-3 w-3 mr-1" /> EXPORT
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-5 gap-2">
        <Card>
          <CardContent className="p-2">
            <p className="text-xs text-muted-foreground uppercase">TOTAL VALUE</p>
            <p className="text-lg font-bold">KES {totalInventoryValue.toLocaleString()}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-2">
            <p className="text-xs text-muted-foreground uppercase">POTENTIAL REVENUE</p>
            <p className="text-lg font-bold text-green-600">KES {totalPotentialRevenue.toLocaleString()}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-2">
            <p className="text-xs text-muted-foreground uppercase">POTENTIAL PROFIT</p>
            <p className="text-lg font-bold text-blue-600">KES {potentialProfit.toLocaleString()}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-2">
            <p className="text-xs text-muted-foreground uppercase">TOTAL UNITS</p>
            <p className="text-lg font-bold">{totalUnits.toLocaleString()}</p>
          </CardContent>
        </Card>
        <Card className={lowMarginProducts.length > 0 ? 'border-orange-200' : ''}>
          <CardContent className="p-2">
            <p className="text-xs text-muted-foreground uppercase flex items-center gap-1">
              {lowMarginProducts.length > 0 && <AlertTriangle className="h-3 w-3 text-orange-600" />}
              LOW MARGIN
            </p>
            <p className="text-lg font-bold text-orange-600">{lowMarginProducts.length}</p>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-2 gap-3">
        <Card>
          <CardHeader className="p-2">
            <CardTitle className="text-xs uppercase">VALUE BY CATEGORY</CardTitle>
          </CardHeader>
          <CardContent className="p-2">
            <ResponsiveContainer width="100%" height={180}>
              <PieChart>
                <Pie
                  data={categorySummary.slice(0, 8)}
                  cx="50%"
                  cy="50%"
                  outerRadius={60}
                  dataKey="total_value"
                  nameKey="category"
                  label={({ category, percent }) => `${category} ${(percent * 100).toFixed(0)}%`}
                  labelLine={false}
                >
                  {categorySummary.slice(0, 8).map((_, index) => (
                    <Cell key={index} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(v: number) => `KES ${v.toLocaleString()}`} />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="p-2">
            <CardTitle className="text-xs uppercase">TOP CATEGORIES BY VALUE</CardTitle>
          </CardHeader>
          <CardContent className="p-2">
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={categorySummary.slice(0, 6)} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis type="number" tick={{ fontSize: 8 }} tickFormatter={(v) => `${(v/1000).toFixed(0)}K`} />
                <YAxis dataKey="category" type="category" tick={{ fontSize: 8 }} width={80} />
                <Tooltip formatter={(v: number) => `KES ${v.toLocaleString()}`} />
                <Bar dataKey="total_value" fill="#3b82f6" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-2">
          <div className="flex gap-2">
            <div className="flex-1">
              <Input
                placeholder="Search product..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="h-7 text-xs"
              />
            </div>
            <Select value={categoryFilter} onValueChange={setCategoryFilter}>
              <SelectTrigger className="h-7 text-xs w-40">
                <SelectValue placeholder="Category" />
              </SelectTrigger>
              <SelectContent>
                {categories.map(c => (
                  <SelectItem key={c} value={c}>{c === 'all' ? 'ALL CATEGORIES' : c.toUpperCase()}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Products Table */}
      <Card>
        <CardContent className="p-0">
          <ScrollArea className="h-[300px]">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>CODE</TableHead>
                  <TableHead>NAME</TableHead>
                  <TableHead>CATEGORY</TableHead>
                  <TableHead className="text-right">QTY</TableHead>
                  <TableHead className="text-right">UNIT COST</TableHead>
                  <TableHead className="text-right">TOTAL VALUE</TableHead>
                  <TableHead className="text-right">SELL PRICE</TableHead>
                  <TableHead className="text-right">MARGIN</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredProducts.map((p) => (
                  <TableRow key={p.id} className={p.margin_percentage < 10 && p.margin_percentage > 0 ? 'bg-red-50' : p.margin_percentage < 20 ? 'bg-orange-50' : ''}>
                    <TableCell className="font-mono text-xs">{p.code}</TableCell>
                    <TableCell className="text-xs font-medium">{p.name}</TableCell>
                    <TableCell className="text-xs">{p.category}</TableCell>
                    <TableCell className="text-right text-xs">{p.quantity}</TableCell>
                    <TableCell className="text-right text-xs">KES {p.unit_cost.toFixed(2)}</TableCell>
                    <TableCell className="text-right text-xs font-medium">KES {p.total_value.toFixed(2)}</TableCell>
                    <TableCell className="text-right text-xs">KES {p.selling_price.toFixed(2)}</TableCell>
                    <TableCell className="text-right">
                      <Badge 
                        variant="outline" 
                        className={`text-xs ${
                          p.margin_percentage >= 30 ? 'text-green-600 border-green-200' :
                          p.margin_percentage >= 20 ? 'text-blue-600 border-blue-200' :
                          p.margin_percentage >= 10 ? 'text-orange-600 border-orange-200' :
                          'text-red-600 border-red-200'
                        }`}
                      >
                        {p.margin_percentage.toFixed(1)}%
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
                {filteredProducts.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-8 text-muted-foreground text-xs uppercase">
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
