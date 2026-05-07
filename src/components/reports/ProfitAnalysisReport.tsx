import React, { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TrendingUp, TrendingDown, DollarSign, Package, Calendar, Download, ArrowUpRight, ArrowDownRight } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/components/ui/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { format, subDays, startOfMonth, endOfMonth, startOfWeek, endOfWeek } from "date-fns";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line, PieChart, Pie, Cell, Legend } from "recharts";

interface ProductProfit {
  product_id: string;
  product_name: string;
  product_code: string;
  quantity_sold: number;
  total_revenue: number;
  total_cost: number;
  profit: number;
  profit_margin: number;
}

interface DailySales {
  date: string;
  revenue: number;
  cost: number;
  profit: number;
}

const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884D8', '#82CA9D'];

export const ProfitAnalysisReport: React.FC = () => {
  const [productProfits, setProductProfits] = useState<ProductProfit[]>([]);
  const [dailySales, setDailySales] = useState<DailySales[]>([]);
  const [loading, setLoading] = useState(true);
  const [dateRange, setDateRange] = useState('month');
  const [startDate, setStartDate] = useState(format(startOfMonth(new Date()), 'yyyy-MM-dd'));
  const [endDate, setEndDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [activeTab, setActiveTab] = useState('overview');

  const { toast } = useToast();
  const { selectedCompany } = useAuth();

  useEffect(() => {
    updateDateRange(dateRange);
  }, [dateRange]);

  useEffect(() => {
    if (selectedCompany?.id) {
      fetchProfitData();
    }
  }, [selectedCompany, startDate, endDate]);

  const updateDateRange = (range: string) => {
    const today = new Date();
    switch (range) {
      case 'today':
        setStartDate(format(today, 'yyyy-MM-dd'));
        setEndDate(format(today, 'yyyy-MM-dd'));
        break;
      case 'week':
        setStartDate(format(startOfWeek(today, { weekStartsOn: 1 }), 'yyyy-MM-dd'));
        setEndDate(format(endOfWeek(today, { weekStartsOn: 1 }), 'yyyy-MM-dd'));
        break;
      case 'month':
        setStartDate(format(startOfMonth(today), 'yyyy-MM-dd'));
        setEndDate(format(endOfMonth(today), 'yyyy-MM-dd'));
        break;
      case 'quarter':
        setStartDate(format(subDays(today, 90), 'yyyy-MM-dd'));
        setEndDate(format(today, 'yyyy-MM-dd'));
        break;
    }
  };

  const fetchProfitData = async () => {
    if (!selectedCompany?.id) return;
    setLoading(true);

    try {
      // Fetch sales with items for profit calculation
      const { data: salesData, error: salesError } = await supabase
        .from('sales')
        .select(`
          id,
          total_amount,
          created_at,
          sale_items (
            id,
            product_id,
            quantity,
            unit_price,
            total_price,
            product:products (
              id,
              name,
              code,
              cost_price
            )
          )
        `)
        .eq('company_id', selectedCompany.id)
        .gte('created_at', `${startDate}T00:00:00`)
        .lte('created_at', `${endDate}T23:59:59`);

      if (salesError) throw salesError;

      // Calculate product-level profits
      const productMap = new Map<string, ProductProfit>();
      const dailyMap = new Map<string, DailySales>();

      salesData?.forEach(sale => {
        const saleDate = format(new Date(sale.created_at), 'yyyy-MM-dd');
        
        sale.sale_items?.forEach((item: any) => {
          const product = item.product;
          if (!product) return;

          const revenue = item.total_price;
          const cost = (product.cost_price || 0) * item.quantity;
          const profit = revenue - cost;

          // Update product totals
          if (productMap.has(product.id)) {
            const existing = productMap.get(product.id)!;
            existing.quantity_sold += item.quantity;
            existing.total_revenue += revenue;
            existing.total_cost += cost;
            existing.profit += profit;
          } else {
            productMap.set(product.id, {
              product_id: product.id,
              product_name: product.name,
              product_code: product.code,
              quantity_sold: item.quantity,
              total_revenue: revenue,
              total_cost: cost,
              profit: profit,
              profit_margin: 0
            });
          }

          // Update daily totals
          if (dailyMap.has(saleDate)) {
            const existing = dailyMap.get(saleDate)!;
            existing.revenue += revenue;
            existing.cost += cost;
            existing.profit += profit;
          } else {
            dailyMap.set(saleDate, {
              date: saleDate,
              revenue: revenue,
              cost: cost,
              profit: profit
            });
          }
        });
      });

      // Calculate profit margins
      const profits = Array.from(productMap.values()).map(p => ({
        ...p,
        profit_margin: p.total_revenue > 0 ? (p.profit / p.total_revenue) * 100 : 0
      }));

      setProductProfits(profits.sort((a, b) => b.profit - a.profit));
      setDailySales(Array.from(dailyMap.values()).sort((a, b) => a.date.localeCompare(b.date)));

    } catch (error) {
      console.error('Error fetching profit data:', error);
      toast({
        title: "Error",
        description: "Failed to fetch profit data",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const totalRevenue = productProfits.reduce((sum, p) => sum + p.total_revenue, 0);
  const totalCost = productProfits.reduce((sum, p) => sum + p.total_cost, 0);
  const totalProfit = productProfits.reduce((sum, p) => sum + p.profit, 0);
  const overallMargin = totalRevenue > 0 ? (totalProfit / totalRevenue) * 100 : 0;

  const topProducts = productProfits.slice(0, 5);
  const lowMarginProducts = [...productProfits].sort((a, b) => a.profit_margin - b.profit_margin).slice(0, 5);

  const pieData = topProducts.map(p => ({
    name: p.product_name.substring(0, 15),
    value: p.profit
  }));

  const exportToCSV = () => {
    const headers = ['Product Code', 'Product Name', 'Qty Sold', 'Revenue', 'Cost', 'Profit', 'Margin %'];
    const rows = productProfits.map(p => [
      p.product_code,
      p.product_name,
      p.quantity_sold,
      p.total_revenue.toFixed(2),
      p.total_cost.toFixed(2),
      p.profit.toFixed(2),
      p.profit_margin.toFixed(1)
    ]);

    const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `profit_analysis_${startDate}_${endDate}.csv`;
    a.click();
  };

  if (loading) {
    return <div className="flex items-center justify-center h-64">Loading...</div>;
  }

  return (
    <div className="h-full flex flex-col space-y-4">
      {/* Summary Cards */}
      <div className="grid grid-cols-4 gap-4">
        <Card className="p-4 border-l-4 border-l-primary">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">Total Revenue</p>
              <p className="text-2xl font-bold">KES {totalRevenue.toLocaleString()}</p>
            </div>
            <DollarSign className="h-8 w-8 text-primary opacity-50" />
          </div>
        </Card>
        <Card className="p-4 border-l-4 border-l-orange-500">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">Total Cost</p>
              <p className="text-2xl font-bold">KES {totalCost.toLocaleString()}</p>
            </div>
            <Package className="h-8 w-8 text-orange-500 opacity-50" />
          </div>
        </Card>
        <Card className="p-4 border-l-4 border-l-green-500">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">Net Profit</p>
              <p className={`text-2xl font-bold ${totalProfit >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                KES {totalProfit.toLocaleString()}
              </p>
            </div>
            {totalProfit >= 0 ? (
              <TrendingUp className="h-8 w-8 text-green-500 opacity-50" />
            ) : (
              <TrendingDown className="h-8 w-8 text-red-500 opacity-50" />
            )}
          </div>
        </Card>
        <Card className="p-4 border-l-4 border-l-blue-500">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">Profit Margin</p>
              <p className="text-2xl font-bold">{overallMargin.toFixed(1)}%</p>
            </div>
            <ArrowUpRight className="h-8 w-8 text-blue-500 opacity-50" />
          </div>
        </Card>
      </div>

      {/* Date Filter */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Select value={dateRange} onValueChange={(v) => { setDateRange(v); }}>
            <SelectTrigger className="w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="today">Today</SelectItem>
              <SelectItem value="week">This Week</SelectItem>
              <SelectItem value="month">This Month</SelectItem>
              <SelectItem value="quarter">Last 90 Days</SelectItem>
              <SelectItem value="custom">Custom</SelectItem>
            </SelectContent>
          </Select>
          {dateRange === 'custom' && (
            <>
              <Input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-40"
              />
              <span>to</span>
              <Input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-40"
              />
            </>
          )}
        </div>
        <Button variant="outline" size="sm" onClick={exportToCSV}>
          <Download className="h-4 w-4 mr-1" /> Export CSV
        </Button>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="by-product">By Product</TabsTrigger>
          <TabsTrigger value="trends">Trends</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="flex-1 m-0 mt-4">
          <div className="grid grid-cols-2 gap-4 h-full">
            {/* Daily Profit Chart */}
            <Card className="flex flex-col">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Daily Profit Trend</CardTitle>
              </CardHeader>
              <CardContent className="flex-1">
                <ResponsiveContainer width="100%" height={250}>
                  <LineChart data={dailySales}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="date" tickFormatter={(v) => format(new Date(v), 'dd MMM')} fontSize={10} />
                    <YAxis fontSize={10} />
                    <Tooltip formatter={(v: number) => `KES ${v.toLocaleString()}`} />
                    <Line type="monotone" dataKey="profit" stroke="#22c55e" strokeWidth={2} name="Profit" />
                    <Line type="monotone" dataKey="revenue" stroke="#3b82f6" strokeWidth={2} name="Revenue" />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* Top Products Pie */}
            <Card className="flex flex-col">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Top 5 Profitable Products</CardTitle>
              </CardHeader>
              <CardContent className="flex-1">
                <ResponsiveContainer width="100%" height={250}>
                  <PieChart>
                    <Pie
                      data={pieData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      outerRadius={80}
                      label={({ name, percent }) => `${name} (${(percent * 100).toFixed(0)}%)`}
                      labelLine={false}
                    >
                      {pieData.map((_, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(v: number) => `KES ${v.toLocaleString()}`} />
                  </PieChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* Low Margin Alert */}
            <Card className="col-span-2">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <ArrowDownRight className="h-4 w-4 text-orange-500" />
                  Low Margin Products (Attention Required)
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-5 gap-4">
                  {lowMarginProducts.filter(p => p.profit_margin < 20).map(product => (
                    <div key={product.product_id} className="border rounded p-3">
                      <p className="font-medium text-sm truncate">{product.product_name}</p>
                      <p className="text-xs text-muted-foreground">{product.product_code}</p>
                      <Badge variant={product.profit_margin < 10 ? 'destructive' : 'secondary'} className="mt-2">
                        {product.profit_margin.toFixed(1)}% margin
                      </Badge>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="by-product" className="flex-1 m-0 mt-4">
          <Card className="h-full flex flex-col">
            <CardContent className="flex-1 overflow-hidden p-0">
              <div className="overflow-auto h-full">
                <Table>
                  <TableHeader className="sticky top-0 bg-background z-10">
                    <TableRow>
                      <TableHead className="text-xs">Code</TableHead>
                      <TableHead className="text-xs">Product</TableHead>
                      <TableHead className="text-xs text-right">Qty Sold</TableHead>
                      <TableHead className="text-xs text-right">Revenue</TableHead>
                      <TableHead className="text-xs text-right">Cost</TableHead>
                      <TableHead className="text-xs text-right">Profit</TableHead>
                      <TableHead className="text-xs text-right">Margin</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {productProfits.map((product) => (
                      <TableRow key={product.product_id}>
                        <TableCell className="text-xs font-mono">{product.product_code}</TableCell>
                        <TableCell className="text-xs font-medium">{product.product_name}</TableCell>
                        <TableCell className="text-xs text-right">{product.quantity_sold}</TableCell>
                        <TableCell className="text-xs text-right">KES {product.total_revenue.toLocaleString()}</TableCell>
                        <TableCell className="text-xs text-right">KES {product.total_cost.toLocaleString()}</TableCell>
                        <TableCell className={`text-xs text-right font-bold ${product.profit >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                          KES {product.profit.toLocaleString()}
                        </TableCell>
                        <TableCell className="text-right">
                          <Badge variant={product.profit_margin >= 20 ? 'default' : product.profit_margin >= 10 ? 'secondary' : 'destructive'}>
                            {product.profit_margin.toFixed(1)}%
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="trends" className="flex-1 m-0 mt-4">
          <Card className="h-full flex flex-col">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Revenue vs Cost vs Profit</CardTitle>
            </CardHeader>
            <CardContent className="flex-1">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dailySales}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" tickFormatter={(v) => format(new Date(v), 'dd')} fontSize={10} />
                  <YAxis fontSize={10} />
                  <Tooltip formatter={(v: number) => `KES ${v.toLocaleString()}`} />
                  <Legend />
                  <Bar dataKey="revenue" fill="#3b82f6" name="Revenue" />
                  <Bar dataKey="cost" fill="#f97316" name="Cost" />
                  <Bar dataKey="profit" fill="#22c55e" name="Profit" />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default ProfitAnalysisReport;
