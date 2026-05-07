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
import { DollarSign, TrendingUp, Users, Download, Filter } from 'lucide-react';
import { format, startOfWeek, startOfMonth, endOfMonth } from 'date-fns';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, ResponsiveContainer, Tooltip, PieChart, Pie, Cell } from 'recharts';

interface SaleSummary {
  date: string;
  gross_sales: number;
  discounts: number;
  refunds: number;
  net_sales: number;
  transaction_count: number;
}

interface CashierSummary {
  cashier_name: string;
  total_sales: number;
  transaction_count: number;
  avg_sale: number;
}

interface PaymentSummary {
  method: string;
  amount: number;
  count: number;
}

export const SalesRevenueLedger: React.FC = () => {
  const [salesData, setSalesData] = useState<any[]>([]);
  const [summaryByPeriod, setSummaryByPeriod] = useState<SaleSummary[]>([]);
  const [cashierSummary, setCashierSummary] = useState<CashierSummary[]>([]);
  const [paymentSummary, setPaymentSummary] = useState<PaymentSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [dateFrom, setDateFrom] = useState(startOfMonth(new Date()).toISOString().split('T')[0]);
  const [dateTo, setDateTo] = useState(new Date().toISOString().split('T')[0]);
  const [viewType, setViewType] = useState<'daily' | 'weekly' | 'monthly'>('daily');

  const { selectedCompany } = useAuth();

  useEffect(() => {
    if (selectedCompany?.id) {
      fetchSalesData();
    }
  }, [selectedCompany, dateFrom, dateTo, viewType]);

  const fetchSalesData = async () => {
    if (!selectedCompany?.id) return;
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('sales')
        .select(`
          *,
          profiles!inner(full_name)
        `)
        .eq('company_id', selectedCompany.id)
        .gte('created_at', `${dateFrom}T00:00:00`)
        .lte('created_at', `${dateTo}T23:59:59`)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setSalesData(data || []);
      processData(data || []);
    } catch (error) {
      console.error('Error fetching sales:', error);
    } finally {
      setLoading(false);
    }
  };

  const processData = (data: any[]) => {
    // Group by date
    const byDate: Record<string, SaleSummary> = {};
    const byCashier: Record<string, CashierSummary> = {};
    const byPayment: Record<string, PaymentSummary> = {};

    data.forEach(sale => {
      const date = format(new Date(sale.created_at), 'yyyy-MM-dd');
      const cashier = (sale.profiles as any)?.full_name || 'Unknown';
      const method = sale.payment_method;
      const amount = Number(sale.total_amount);
      const discount = Number(sale.discount_amount || 0);

      // By Date
      if (!byDate[date]) {
        byDate[date] = { date, gross_sales: 0, discounts: 0, refunds: 0, net_sales: 0, transaction_count: 0 };
      }
      byDate[date].gross_sales += amount + discount;
      byDate[date].discounts += discount;
      byDate[date].net_sales += amount;
      byDate[date].transaction_count += 1;

      // By Cashier
      if (!byCashier[cashier]) {
        byCashier[cashier] = { cashier_name: cashier, total_sales: 0, transaction_count: 0, avg_sale: 0 };
      }
      byCashier[cashier].total_sales += amount;
      byCashier[cashier].transaction_count += 1;

      // By Payment
      if (!byPayment[method]) {
        byPayment[method] = { method, amount: 0, count: 0 };
      }
      byPayment[method].amount += amount;
      byPayment[method].count += 1;
    });

    // Calculate averages
    Object.values(byCashier).forEach(c => {
      c.avg_sale = c.transaction_count > 0 ? c.total_sales / c.transaction_count : 0;
    });

    setSummaryByPeriod(Object.values(byDate).sort((a, b) => a.date.localeCompare(b.date)));
    setCashierSummary(Object.values(byCashier).sort((a, b) => b.total_sales - a.total_sales));
    setPaymentSummary(Object.values(byPayment).sort((a, b) => b.amount - a.amount));
  };

  const totals = {
    gross: summaryByPeriod.reduce((sum, s) => sum + s.gross_sales, 0),
    discounts: summaryByPeriod.reduce((sum, s) => sum + s.discounts, 0),
    refunds: summaryByPeriod.reduce((sum, s) => sum + s.refunds, 0),
    net: summaryByPeriod.reduce((sum, s) => sum + s.net_sales, 0),
    transactions: summaryByPeriod.reduce((sum, s) => sum + s.transaction_count, 0),
  };

  const COLORS = ['#10b981', '#3b82f6', '#f59e0b', '#ef4444', '#8b5cf6'];

  const exportData = () => {
    const csv = 'DATE,GROSS SALES,DISCOUNTS,REFUNDS,NET SALES,TRANSACTIONS\n' +
      summaryByPeriod.map(s => 
        `${s.date},${s.gross_sales.toFixed(2)},${s.discounts.toFixed(2)},${s.refunds.toFixed(2)},${s.net_sales.toFixed(2)},${s.transaction_count}`
      ).join('\n');

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sales_revenue_${format(new Date(), 'yyyy-MM-dd')}.csv`;
    a.click();
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold uppercase flex items-center gap-2">
          <DollarSign className="h-4 w-4" />
          SALES & REVENUE LEDGER
        </h2>
        <div className="flex gap-1">
          <Button size="sm" variant="outline" onClick={exportData} className="h-7 text-xs uppercase">
            <Download className="h-3 w-3 mr-1" /> EXPORT
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-2">
          <div className="flex flex-wrap gap-2 items-end">
            <div>
              <Label className="text-xs uppercase">FROM</Label>
              <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="h-7 text-xs w-32" />
            </div>
            <div>
              <Label className="text-xs uppercase">TO</Label>
              <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="h-7 text-xs w-32" />
            </div>
            <div>
              <Label className="text-xs uppercase">VIEW</Label>
              <Select value={viewType} onValueChange={(v: any) => setViewType(v)}>
                <SelectTrigger className="h-7 text-xs w-28">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="daily">DAILY</SelectItem>
                  <SelectItem value="weekly">WEEKLY</SelectItem>
                  <SelectItem value="monthly">MONTHLY</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Summary Cards */}
      <div className="grid grid-cols-5 gap-2">
        <Card>
          <CardContent className="p-2">
            <p className="text-xs text-muted-foreground uppercase">GROSS SALES</p>
            <p className="text-lg font-bold">KES {totals.gross.toLocaleString()}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-2">
            <p className="text-xs text-muted-foreground uppercase">DISCOUNTS</p>
            <p className="text-lg font-bold text-orange-600">KES {totals.discounts.toLocaleString()}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-2">
            <p className="text-xs text-muted-foreground uppercase">REFUNDS</p>
            <p className="text-lg font-bold text-red-600">KES {totals.refunds.toLocaleString()}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-2">
            <p className="text-xs text-muted-foreground uppercase">NET SALES</p>
            <p className="text-lg font-bold text-green-600">KES {totals.net.toLocaleString()}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-2">
            <p className="text-xs text-muted-foreground uppercase">TRANSACTIONS</p>
            <p className="text-lg font-bold">{totals.transactions}</p>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-2 gap-3">
        <Card>
          <CardHeader className="p-2">
            <CardTitle className="text-xs uppercase">DAILY SALES TREND</CardTitle>
          </CardHeader>
          <CardContent className="p-2">
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={summaryByPeriod.slice(-14)}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" tick={{ fontSize: 8 }} tickFormatter={(v) => format(new Date(v), 'dd/MM')} />
                <YAxis tick={{ fontSize: 8 }} tickFormatter={(v) => `${(v/1000).toFixed(0)}K`} />
                <Tooltip formatter={(v: number) => `KES ${v.toLocaleString()}`} />
                <Bar dataKey="net_sales" fill="#10b981" name="Net Sales" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="p-2">
            <CardTitle className="text-xs uppercase">PAYMENT METHODS</CardTitle>
          </CardHeader>
          <CardContent className="p-2">
            <ResponsiveContainer width="100%" height={180}>
              <PieChart>
                <Pie
                  data={paymentSummary}
                  cx="50%"
                  cy="50%"
                  outerRadius={60}
                  dataKey="amount"
                  nameKey="method"
                  label={({ method, percent }) => `${method} ${(percent * 100).toFixed(0)}%`}
                  labelLine={false}
                >
                  {paymentSummary.map((_, index) => (
                    <Cell key={index} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(v: number) => `KES ${v.toLocaleString()}`} />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Tables */}
      <div className="grid grid-cols-2 gap-3">
        {/* Daily Summary */}
        <Card>
          <CardHeader className="p-2">
            <CardTitle className="text-xs uppercase">SALES BY DATE</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <ScrollArea className="h-[200px]">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>DATE</TableHead>
                    <TableHead className="text-right">GROSS</TableHead>
                    <TableHead className="text-right">NET</TableHead>
                    <TableHead className="text-right">#</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {summaryByPeriod.slice().reverse().map((s) => (
                    <TableRow key={s.date}>
                      <TableCell className="text-xs">{format(new Date(s.date), 'dd/MM/yyyy')}</TableCell>
                      <TableCell className="text-right text-xs">KES {s.gross_sales.toFixed(0)}</TableCell>
                      <TableCell className="text-right text-xs font-medium">KES {s.net_sales.toFixed(0)}</TableCell>
                      <TableCell className="text-right text-xs">{s.transaction_count}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </ScrollArea>
          </CardContent>
        </Card>

        {/* Cashier Summary */}
        <Card>
          <CardHeader className="p-2">
            <CardTitle className="text-xs uppercase flex items-center gap-1">
              <Users className="h-3 w-3" /> SALES BY CASHIER
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <ScrollArea className="h-[200px]">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>CASHIER</TableHead>
                    <TableHead className="text-right">TOTAL</TableHead>
                    <TableHead className="text-right">AVG</TableHead>
                    <TableHead className="text-right">#</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {cashierSummary.map((c) => (
                    <TableRow key={c.cashier_name}>
                      <TableCell className="text-xs font-medium">{c.cashier_name}</TableCell>
                      <TableCell className="text-right text-xs">KES {c.total_sales.toFixed(0)}</TableCell>
                      <TableCell className="text-right text-xs">KES {c.avg_sale.toFixed(0)}</TableCell>
                      <TableCell className="text-right text-xs">{c.transaction_count}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </ScrollArea>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
