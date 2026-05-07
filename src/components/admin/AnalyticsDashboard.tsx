import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { BarChart3, TrendingUp, Package, Calendar, Download, RefreshCw } from 'lucide-react';
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";

interface RevenueData {
  period: string;
  revenue: number;
  growth: number;
}

interface TopProduct {
  name: string;
  sales: number;
  revenue: number;
}

interface CustomerMetric {
  metric: string;
  value: number;
  change: number;
}

const AnalyticsDashboard = () => {
  const { toast } = useToast();
  const { selectedCompany } = useAuth();
  const [selectedPeriod, setSelectedPeriod] = useState('monthly');
  const [loading, setLoading] = useState(true);
  const [revenueData, setRevenueData] = useState<RevenueData[]>([]);
  const [topProducts, setTopProducts] = useState<TopProduct[]>([]);
  const [customerMetrics, setCustomerMetrics] = useState<CustomerMetric[]>([]);
  const [totalSales, setTotalSales] = useState(0);
  const [totalTransactions, setTotalTransactions] = useState(0);

  useEffect(() => {
    fetchAnalyticsData();
  }, [selectedCompany, selectedPeriod]);

  const fetchAnalyticsData = async () => {
    if (!selectedCompany) {
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      // Fetch sales data
      const { data: salesData, error: salesError } = await supabase
        .from('sales')
        .select('id, total_amount, created_at, payment_method')
        .eq('company_id', selectedCompany.id)
        .order('created_at', { ascending: false });

      if (salesError) throw salesError;

      // Calculate total sales and transactions
      const total = salesData?.reduce((sum, sale) => sum + Number(sale.total_amount), 0) || 0;
      const count = salesData?.length || 0;
      setTotalSales(total);
      setTotalTransactions(count);

      // Group sales by period for revenue trends
      const revenueByPeriod = groupSalesByPeriod(salesData || [], selectedPeriod);
      setRevenueData(revenueByPeriod);

      // Fetch top selling products
      const { data: saleItemsData, error: itemsError } = await supabase
        .from('sale_items')
        .select(`
          quantity,
          total_price,
          products!inner(name, company_id)
        `)
        .eq('products.company_id', selectedCompany.id);

      if (!itemsError && saleItemsData) {
        const productSales: Record<string, { sales: number; revenue: number }> = {};
        saleItemsData.forEach((item: any) => {
          const productName = item.products?.name || 'Unknown';
          if (!productSales[productName]) {
            productSales[productName] = { sales: 0, revenue: 0 };
          }
          productSales[productName].sales += item.quantity;
          productSales[productName].revenue += Number(item.total_price);
        });

        const topProductsList = Object.entries(productSales)
          .map(([name, data]) => ({ name, ...data }))
          .sort((a, b) => b.revenue - a.revenue)
          .slice(0, 10);

        setTopProducts(topProductsList);
      }

      // Calculate customer metrics
      const avgTransaction = count > 0 ? total / count : 0;
      setCustomerMetrics([
        { metric: 'Total Revenue', value: total, change: 0 },
        { metric: 'Transactions', value: count, change: 0 },
        { metric: 'Average Transaction', value: avgTransaction, change: 0 },
        { metric: 'Products Sold', value: saleItemsData?.reduce((sum, item) => sum + item.quantity, 0) || 0, change: 0 }
      ]);

    } catch (error) {
      console.error('Error fetching analytics:', error);
    } finally {
      setLoading(false);
    }
  };

  const groupSalesByPeriod = (sales: any[], period: string): RevenueData[] => {
    const grouped: Record<string, number> = {};

    sales.forEach(sale => {
      const date = new Date(sale.created_at);
      let key: string;

      switch (period) {
        case 'daily':
          key = date.toLocaleDateString();
          break;
        case 'weekly':
          const weekStart = new Date(date);
          weekStart.setDate(date.getDate() - date.getDay());
          key = `Week of ${weekStart.toLocaleDateString()}`;
          break;
        case 'monthly':
          key = date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
          break;
        case 'yearly':
          key = date.getFullYear().toString();
          break;
        default:
          key = date.toLocaleDateString();
      }

      grouped[key] = (grouped[key] || 0) + Number(sale.total_amount);
    });

    return Object.entries(grouped)
      .map(([period, revenue], index, arr) => ({
        period,
        revenue,
        growth: index > 0 && arr[index - 1][1] > 0
          ? Math.round(((revenue - arr[index - 1][1]) / arr[index - 1][1]) * 100)
          : 0
      }))
      .slice(0, 10);
  };

  const handleExportData = (type: string) => {
    toast({
      title: "Export Started",
      description: `${type} analytics data is being prepared for download`,
    });
  };

  const getGrowthBadge = (growth: number) => {
    if (growth > 5) return <Badge className="bg-green-100 text-green-800 text-xs">+{growth}%</Badge>;
    if (growth > 0) return <Badge className="bg-blue-100 text-blue-800 text-xs">+{growth}%</Badge>;
    if (growth === 0) return <Badge className="bg-gray-100 text-gray-800 text-xs">0%</Badge>;
    return <Badge className="bg-red-100 text-red-800 text-xs">{growth}%</Badge>;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <RefreshCw className="h-5 w-5 animate-spin mr-2" />
        Loading analytics...
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <BarChart3 className="h-4 w-4" />
          Business Analytics Dashboard
        </h2>
        <div className="flex gap-2">
          <Select value={selectedPeriod} onValueChange={setSelectedPeriod}>
            <SelectTrigger className="w-32 h-7 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="daily">Daily</SelectItem>
              <SelectItem value="weekly">Weekly</SelectItem>
              <SelectItem value="monthly">Monthly</SelectItem>
              <SelectItem value="yearly">Yearly</SelectItem>
            </SelectContent>
          </Select>
          <Button size="sm" variant="outline" onClick={() => fetchAnalyticsData()}>
            <RefreshCw className="h-3 w-3 mr-1" />
            Refresh
          </Button>
          <Button size="sm" variant="outline" onClick={() => handleExportData('All')}>
            <Download className="h-3 w-3 mr-1" />
            Export
          </Button>
        </div>
      </div>

      {/* Key Metrics Cards */}
      <div className="grid grid-cols-4 gap-2">
        {customerMetrics.length === 0 ? (
          <div className="col-span-4 text-center py-8 text-muted-foreground text-sm">
            No analytics data available. Data will appear once you have sales.
          </div>
        ) : (
          customerMetrics.map((metric, idx) => (
            <Card key={idx}>
              <CardContent className="p-2">
                <div className="text-center">
                  <div className="text-lg font-bold">
                    {metric.metric.includes('Revenue') || metric.metric.includes('Transaction') 
                      ? `KES ${metric.value.toLocaleString()}` 
                      : metric.value.toLocaleString()}
                  </div>
                  <div className="text-xs text-muted-foreground">{metric.metric}</div>
                  <div className="mt-1">
                    {getGrowthBadge(metric.change)}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      {/* Revenue Trends */}
      <Card>
        <CardHeader className="p-2">
          <CardTitle className="text-sm flex items-center gap-2">
            <TrendingUp className="h-3 w-3" />
            Revenue Trends Analysis
          </CardTitle>
        </CardHeader>
        <CardContent className="p-2">
          {revenueData.length === 0 ? (
            <div className="text-center py-4 text-muted-foreground text-sm">
              No revenue data available yet.
            </div>
          ) : (
            <div className="overflow-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-xs h-6">Period</TableHead>
                    <TableHead className="text-xs h-6">Revenue (KES)</TableHead>
                    <TableHead className="text-xs h-6">Growth Rate</TableHead>
                    <TableHead className="text-xs h-6">Trend</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {revenueData.map((trend, idx) => (
                    <TableRow key={idx}>
                      <TableCell className="text-xs font-medium">{trend.period}</TableCell>
                      <TableCell className="text-xs">KES {trend.revenue.toLocaleString()}</TableCell>
                      <TableCell className="text-xs">{getGrowthBadge(trend.growth)}</TableCell>
                      <TableCell className="text-xs">
                        <TrendingUp className={`h-3 w-3 inline ${trend.growth >= 0 ? 'text-green-600' : 'text-red-600'}`} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid grid-cols-2 gap-3">
        {/* Top Performing Products */}
        <Card>
          <CardHeader className="p-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <Package className="h-3 w-3" />
              Top Performing Products
            </CardTitle>
          </CardHeader>
          <CardContent className="p-2">
            {topProducts.length === 0 ? (
              <div className="text-center py-4 text-muted-foreground text-sm">
                No product data available yet.
              </div>
            ) : (
              <div className="overflow-auto max-h-64">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="text-xs h-6">Product</TableHead>
                      <TableHead className="text-xs h-6">Sales</TableHead>
                      <TableHead className="text-xs h-6">Revenue</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {topProducts.map((product, idx) => (
                      <TableRow key={idx}>
                        <TableCell className="text-xs font-medium">{product.name}</TableCell>
                        <TableCell className="text-xs">{product.sales}</TableCell>
                        <TableCell className="text-xs">KES {product.revenue.toLocaleString()}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Summary */}
        <Card>
          <CardHeader className="p-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <Calendar className="h-3 w-3" />
              Performance Summary
            </CardTitle>
          </CardHeader>
          <CardContent className="p-2">
            <div className="grid grid-cols-1 gap-2 text-xs">
              <div className="bg-green-50 p-2 rounded">
                <div className="font-medium text-green-800">Total Sales</div>
                <div className="text-green-600 text-lg font-bold">KES {totalSales.toLocaleString()}</div>
              </div>
              <div className="bg-blue-50 p-2 rounded">
                <div className="font-medium text-blue-800">Total Transactions</div>
                <div className="text-blue-600 text-lg font-bold">{totalTransactions}</div>
              </div>
              <div className="bg-purple-50 p-2 rounded">
                <div className="font-medium text-purple-800">Avg. Transaction Value</div>
                <div className="text-purple-600 text-lg font-bold">
                  KES {totalTransactions > 0 ? (totalSales / totalTransactions).toFixed(2) : '0'}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default AnalyticsDashboard;
