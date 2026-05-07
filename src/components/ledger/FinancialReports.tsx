import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { BarChart3, Download, FileText, TrendingUp, TrendingDown, DollarSign, Printer } from 'lucide-react';
import { format, startOfMonth, endOfMonth, startOfYear, endOfYear, subMonths } from 'date-fns';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, ResponsiveContainer, Tooltip, LineChart, Line, Legend } from 'recharts';

interface FinancialData {
  revenue: number;
  cogs: number;
  grossProfit: number;
  expenses: number;
  netProfit: number;
  grossMargin: number;
  netMargin: number;
}

interface MonthlyData {
  month: string;
  revenue: number;
  expenses: number;
  profit: number;
}

export const FinancialReports: React.FC = () => {
  const [activeReport, setActiveReport] = useState('pnl');
  const [loading, setLoading] = useState(false);
  const [period, setPeriod] = useState('month');
  const [dateFrom, setDateFrom] = useState(startOfMonth(new Date()).toISOString().split('T')[0]);
  const [dateTo, setDateTo] = useState(new Date().toISOString().split('T')[0]);
  
  // Financial data
  const [financialData, setFinancialData] = useState<FinancialData>({
    revenue: 0, cogs: 0, grossProfit: 0, expenses: 0, netProfit: 0, grossMargin: 0, netMargin: 0
  });
  const [monthlyTrend, setMonthlyTrend] = useState<MonthlyData[]>([]);
  const [assets, setAssets] = useState({ cash: 0, receivables: 0, inventory: 0, total: 0 });
  const [liabilities, setLiabilities] = useState({ payables: 0, total: 0 });

  const { selectedCompany } = useAuth();

  useEffect(() => {
    if (selectedCompany?.id) {
      fetchFinancialData();
    }
  }, [selectedCompany, dateFrom, dateTo, period]);

  const fetchFinancialData = async () => {
    if (!selectedCompany?.id) return;
    setLoading(true);
    try {
      // Fetch sales (revenue)
      const { data: salesData } = await supabase
        .from('sales')
        .select('total_amount, created_at')
        .eq('company_id', selectedCompany.id)
        .gte('created_at', `${dateFrom}T00:00:00`)
        .lte('created_at', `${dateTo}T23:59:59`);

      // Fetch expenses
      const { data: expensesData } = await supabase
        .from('expenses')
        .select('amount, created_at')
        .eq('company_id', selectedCompany.id)
        .gte('created_at', `${dateFrom}T00:00:00`)
        .lte('created_at', `${dateTo}T23:59:59`);

      // Fetch credit sales (receivables)
      const { data: arData } = await supabase
        .from('credit_sales')
        .select('balance')
        .eq('company_id', selectedCompany.id)
        .neq('status', 'paid');

      // Fetch payables
      const { data: apData } = await supabase
        .from('accounts_payable')
        .select('original_amount, paid_amount')
        .eq('company_id', selectedCompany.id)
        .neq('status', 'paid');

      // Fetch inventory value
      const { data: inventoryData } = await supabase
        .from('products')
        .select('stock_quantity, cost_price')
        .eq('company_id', selectedCompany.id)
        .eq('is_active', true);

      // Calculate totals
      const totalRevenue = (salesData || []).reduce((sum, s) => sum + Number(s.total_amount), 0);
      const totalExpenses = (expensesData || []).reduce((sum, e) => sum + Number(e.amount), 0);
      
      // Calculate COGS from actual inventory cost data
      const totalInventoryCost = (inventoryData || []).reduce((sum, p) => sum + (Number(p.stock_quantity) * Number(p.cost_price || 0)), 0);
      const totalInventoryRevenue = (inventoryData || []).reduce((sum, p) => {
        const costPrice = Number(p.cost_price || 0);
        return sum + (Number(p.stock_quantity) * costPrice);
      }, 0);
      // COGS = revenue * (avg cost ratio) when we have cost data, else 0
      const avgCostRatio = totalInventoryRevenue > 0 && totalInventoryCost > 0 ? totalInventoryCost / (totalInventoryCost + totalRevenue) : 0;
      const estimatedCogs = totalRevenue > 0 ? totalRevenue * avgCostRatio : 0;
      const grossProfit = totalRevenue - estimatedCogs;
      const netProfit = grossProfit - totalExpenses;

      setFinancialData({
        revenue: totalRevenue,
        cogs: estimatedCogs,
        grossProfit,
        expenses: totalExpenses,
        netProfit,
        grossMargin: totalRevenue > 0 ? (grossProfit / totalRevenue) * 100 : 0,
        netMargin: totalRevenue > 0 ? (netProfit / totalRevenue) * 100 : 0,
      });

      // Assets
      const totalReceivables = (arData || []).reduce((sum, ar) => sum + Number(ar.balance), 0);
      const totalInventory = (inventoryData || []).reduce((sum, p) => sum + (Number(p.stock_quantity) * Number(p.cost_price || 0)), 0);
      
      setAssets({
        cash: netProfit, // Simplified
        receivables: totalReceivables,
        inventory: totalInventory,
        total: totalReceivables + totalInventory,
      });

      // Liabilities
      const totalPayables = (apData || []).reduce((sum, ap) => sum + (Number(ap.original_amount) - Number(ap.paid_amount)), 0);
      setLiabilities({
        payables: totalPayables,
        total: totalPayables,
      });

      // Monthly trend (last 6 months)
      const trend: MonthlyData[] = [];
      for (let i = 5; i >= 0; i--) {
        const monthStart = startOfMonth(subMonths(new Date(), i));
        const monthEnd = endOfMonth(subMonths(new Date(), i));
        
        const monthSales = (salesData || []).filter(s => {
          const date = new Date(s.created_at);
          return date >= monthStart && date <= monthEnd;
        }).reduce((sum, s) => sum + Number(s.total_amount), 0);

        const monthExpenses = (expensesData || []).filter(e => {
          const date = new Date(e.created_at);
          return date >= monthStart && date <= monthEnd;
        }).reduce((sum, e) => sum + Number(e.amount), 0);

        trend.push({
          month: format(monthStart, 'MMM'),
          revenue: monthSales,
          expenses: monthExpenses,
          profit: monthSales - monthExpenses,
        });
      }
      setMonthlyTrend(trend);

    } catch (error) {
      console.error('Error fetching financial data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const setPeriodDates = (p: string) => {
    setPeriod(p);
    const now = new Date();
    switch (p) {
      case 'month':
        setDateFrom(startOfMonth(now).toISOString().split('T')[0]);
        setDateTo(now.toISOString().split('T')[0]);
        break;
      case 'quarter':
        setDateFrom(subMonths(now, 3).toISOString().split('T')[0]);
        setDateTo(now.toISOString().split('T')[0]);
        break;
      case 'year':
        setDateFrom(startOfYear(now).toISOString().split('T')[0]);
        setDateTo(now.toISOString().split('T')[0]);
        break;
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold uppercase flex items-center gap-2">
          <BarChart3 className="h-4 w-4" />
          FINANCIAL REPORTS
        </h2>
        <div className="flex gap-1">
          <Select value={period} onValueChange={setPeriodDates}>
            <SelectTrigger className="h-7 text-xs w-28">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="month">THIS MONTH</SelectItem>
              <SelectItem value="quarter">QUARTER</SelectItem>
              <SelectItem value="year">THIS YEAR</SelectItem>
            </SelectContent>
          </Select>
          <Button size="sm" variant="outline" onClick={handlePrint} className="h-7 text-xs uppercase">
            <Printer className="h-3 w-3 mr-1" /> PRINT
          </Button>
        </div>
      </div>

      {/* Report Tabs */}
      <Tabs value={activeReport} onValueChange={setActiveReport}>
        <TabsList className="grid grid-cols-3 w-full max-w-md">
          <TabsTrigger value="pnl" className="text-xs uppercase">P&L</TabsTrigger>
          <TabsTrigger value="balance" className="text-xs uppercase">BALANCE SHEET</TabsTrigger>
          <TabsTrigger value="cashflow" className="text-xs uppercase">CASH FLOW</TabsTrigger>
        </TabsList>

        {/* P&L Statement */}
        <TabsContent value="pnl" className="space-y-3 mt-3">
          <div className="grid grid-cols-4 gap-2">
            <Card>
              <CardContent className="p-3">
                <p className="text-xs text-muted-foreground uppercase">REVENUE</p>
                <p className="text-xl font-bold text-green-600">KES {financialData.revenue.toLocaleString()}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-3">
                <p className="text-xs text-muted-foreground uppercase">COGS</p>
                <p className="text-xl font-bold text-orange-600">KES {financialData.cogs.toLocaleString()}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-3">
                <p className="text-xs text-muted-foreground uppercase">GROSS PROFIT</p>
                <p className="text-xl font-bold">KES {financialData.grossProfit.toLocaleString()}</p>
                <p className="text-xs text-muted-foreground">{financialData.grossMargin.toFixed(1)}% margin</p>
              </CardContent>
            </Card>
            <Card className={financialData.netProfit >= 0 ? 'border-green-200' : 'border-red-200'}>
              <CardContent className="p-3">
                <p className="text-xs text-muted-foreground uppercase">NET PROFIT</p>
                <p className={`text-xl font-bold ${financialData.netProfit >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                  KES {financialData.netProfit.toLocaleString()}
                </p>
                <p className="text-xs text-muted-foreground">{financialData.netMargin.toFixed(1)}% margin</p>
              </CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Card>
              <CardHeader className="p-2">
                <CardTitle className="text-xs uppercase">P&L STATEMENT</CardTitle>
              </CardHeader>
              <CardContent className="p-2">
                <Table>
                  <TableBody>
                    <TableRow>
                      <TableCell className="text-xs font-medium">REVENUE</TableCell>
                      <TableCell className="text-right text-xs text-green-600">KES {financialData.revenue.toFixed(2)}</TableCell>
                    </TableRow>
                    <TableRow>
                      <TableCell className="text-xs">Less: Cost of Goods Sold</TableCell>
                      <TableCell className="text-right text-xs text-red-600">(KES {financialData.cogs.toFixed(2)})</TableCell>
                    </TableRow>
                    <TableRow className="bg-muted">
                      <TableCell className="text-xs font-bold">GROSS PROFIT</TableCell>
                      <TableCell className="text-right text-xs font-bold">KES {financialData.grossProfit.toFixed(2)}</TableCell>
                    </TableRow>
                    <TableRow>
                      <TableCell className="text-xs">Less: Operating Expenses</TableCell>
                      <TableCell className="text-right text-xs text-red-600">(KES {financialData.expenses.toFixed(2)})</TableCell>
                    </TableRow>
                    <TableRow className="bg-muted">
                      <TableCell className="text-xs font-bold">NET PROFIT</TableCell>
                      <TableCell className={`text-right text-xs font-bold ${financialData.netProfit >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                        KES {financialData.netProfit.toFixed(2)}
                      </TableCell>
                    </TableRow>
                  </TableBody>
                </Table>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="p-2">
                <CardTitle className="text-xs uppercase">MONTHLY TREND</CardTitle>
              </CardHeader>
              <CardContent className="p-2">
                <ResponsiveContainer width="100%" height={200}>
                  <LineChart data={monthlyTrend}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="month" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 10 }} tickFormatter={(v) => `${(v/1000).toFixed(0)}K`} />
                    <Tooltip formatter={(v: number) => `KES ${v.toLocaleString()}`} />
                    <Legend />
                    <Line type="monotone" dataKey="revenue" stroke="#10b981" strokeWidth={2} name="Revenue" />
                    <Line type="monotone" dataKey="expenses" stroke="#ef4444" strokeWidth={2} name="Expenses" />
                    <Line type="monotone" dataKey="profit" stroke="#3b82f6" strokeWidth={2} name="Profit" />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Balance Sheet */}
        <TabsContent value="balance" className="space-y-3 mt-3">
          <div className="grid grid-cols-2 gap-3">
            <Card>
              <CardHeader className="p-2">
                <CardTitle className="text-xs uppercase flex items-center gap-1">
                  <TrendingUp className="h-3 w-3 text-green-600" /> ASSETS
                </CardTitle>
              </CardHeader>
              <CardContent className="p-2">
                <Table>
                  <TableBody>
                    <TableRow>
                      <TableCell className="text-xs">Cash & Bank</TableCell>
                      <TableCell className="text-right text-xs">KES {assets.cash.toFixed(2)}</TableCell>
                    </TableRow>
                    <TableRow>
                      <TableCell className="text-xs">Accounts Receivable</TableCell>
                      <TableCell className="text-right text-xs">KES {assets.receivables.toFixed(2)}</TableCell>
                    </TableRow>
                    <TableRow>
                      <TableCell className="text-xs">Inventory</TableCell>
                      <TableCell className="text-right text-xs">KES {assets.inventory.toFixed(2)}</TableCell>
                    </TableRow>
                    <TableRow className="bg-muted">
                      <TableCell className="text-xs font-bold">TOTAL ASSETS</TableCell>
                      <TableCell className="text-right text-xs font-bold text-green-600">
                        KES {(assets.cash + assets.receivables + assets.inventory).toFixed(2)}
                      </TableCell>
                    </TableRow>
                  </TableBody>
                </Table>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="p-2">
                <CardTitle className="text-xs uppercase flex items-center gap-1">
                  <TrendingDown className="h-3 w-3 text-red-600" /> LIABILITIES
                </CardTitle>
              </CardHeader>
              <CardContent className="p-2">
                <Table>
                  <TableBody>
                    <TableRow>
                      <TableCell className="text-xs">Accounts Payable</TableCell>
                      <TableCell className="text-right text-xs">KES {liabilities.payables.toFixed(2)}</TableCell>
                    </TableRow>
                    <TableRow className="bg-muted">
                      <TableCell className="text-xs font-bold">TOTAL LIABILITIES</TableCell>
                      <TableCell className="text-right text-xs font-bold text-red-600">
                        KES {liabilities.total.toFixed(2)}
                      </TableCell>
                    </TableRow>
                    <TableRow>
                      <TableCell className="text-xs font-bold">EQUITY</TableCell>
                      <TableCell className="text-right text-xs font-bold text-blue-600">
                        KES {((assets.cash + assets.receivables + assets.inventory) - liabilities.total).toFixed(2)}
                      </TableCell>
                    </TableRow>
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Cash Flow */}
        <TabsContent value="cashflow" className="space-y-3 mt-3">
          <Card>
            <CardHeader className="p-2">
              <CardTitle className="text-xs uppercase">CASH FLOW SUMMARY</CardTitle>
            </CardHeader>
            <CardContent className="p-2">
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={monthlyTrend}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="month" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 10 }} tickFormatter={(v) => `${(v/1000).toFixed(0)}K`} />
                  <Tooltip formatter={(v: number) => `KES ${v.toLocaleString()}`} />
                  <Legend />
                  <Bar dataKey="revenue" fill="#10b981" name="Cash In" />
                  <Bar dataKey="expenses" fill="#ef4444" name="Cash Out" />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};
