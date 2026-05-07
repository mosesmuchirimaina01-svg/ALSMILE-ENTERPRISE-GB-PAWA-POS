import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Download, FileText } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';

type ReportType = 'purchase_summary' | 'supplier_payment' | 'supplier_balance' | 'purchase_vs_sales';

export const PurchaseReports: React.FC = () => {
  const { selectedCompany } = useAuth();
  const { toast } = useToast();
  const [reportType, setReportType] = useState<ReportType>('purchase_summary');
  const [dateRange, setDateRange] = useState('30');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [data, setData] = useState<any[]>([]);
  const [summary, setSummary] = useState<Record<string, number>>({});

  useEffect(() => {
    if (selectedCompany?.id) loadReport();
  }, [selectedCompany, reportType, dateRange, fromDate, toDate]);

  const getDateFilter = () => {
    if (dateRange === 'custom') return { from: fromDate, to: toDate };
    const now = new Date();
    const from = new Date(now);
    from.setDate(from.getDate() - parseInt(dateRange));
    return { from: from.toISOString().split('T')[0], to: now.toISOString().split('T')[0] };
  };

  const loadReport = async () => {
    const { from, to } = getDateFilter();
    if (!from || !to) return;
    const companyId = selectedCompany!.id;

    switch (reportType) {
      case 'purchase_summary': {
        const { data: pos } = await supabase.from('purchase_orders')
          .select('*, supplier:suppliers(name)')
          .eq('company_id', companyId)
          .gte('order_date', from).lte('order_date', to)
          .order('order_date', { ascending: false });
        setData(pos || []);
        const total = (pos || []).reduce((s, p) => s + (p.total_amount || 0), 0);
        setSummary({ total, count: (pos || []).length });
        break;
      }
      case 'supplier_payment': {
        const { data: payments } = await supabase.from('supplier_payments')
          .select('*, supplier:suppliers(name)')
          .eq('company_id', companyId)
          .gte('payment_date', from).lte('payment_date', to)
          .order('payment_date', { ascending: false });
        setData(payments || []);
        const total = (payments || []).reduce((s, p) => s + (p.amount || 0), 0);
        setSummary({ total, count: (payments || []).length });
        break;
      }
      case 'supplier_balance': {
        const { data: suppliers } = await supabase.from('suppliers')
          .select('id, name, opening_balance')
          .eq('company_id', companyId).eq('is_active', true).order('name');

        const balances = await Promise.all((suppliers || []).map(async s => {
          const { data: pos } = await supabase.from('purchase_orders').select('total_amount').eq('supplier_id', s.id).neq('status', 'cancelled');
          const { data: pmts } = await supabase.from('supplier_payments').select('amount').eq('supplier_id', s.id);
          const purchases = (pos || []).reduce((sum, p) => sum + (p.total_amount || 0), 0);
          const payments = (pmts || []).reduce((sum, p) => sum + (p.amount || 0), 0);
          return { ...s, purchases, payments, balance: purchases - payments + (s.opening_balance || 0) };
        }));
        setData(balances);
        setSummary({ totalBalance: balances.reduce((s, b) => s + b.balance, 0) });
        break;
      }
      case 'purchase_vs_sales': {
        const { data: pos } = await supabase.from('purchase_orders').select('total_amount').eq('company_id', companyId).gte('order_date', from).lte('order_date', to).neq('status', 'cancelled');
        const { data: sales } = await supabase.from('sales').select('total_amount').eq('company_id', companyId).gte('created_at', from).lte('created_at', to);
        const totalPurchases = (pos || []).reduce((s, p) => s + (p.total_amount || 0), 0);
        const totalSales = (sales || []).reduce((s, p) => s + ((p as any).total_amount || 0), 0);
        setData([{ totalPurchases, totalSales, grossMargin: totalSales - totalPurchases }]);
        setSummary({ totalPurchases, totalSales, margin: totalSales - totalPurchases });
        break;
      }
    }
  };

  const exportCSV = () => {
    if (data.length === 0) return;
    const headers = Object.keys(data[0]).filter(k => k !== 'supplier').join(',');
    const rows = data.map(r => Object.entries(r).filter(([k]) => k !== 'supplier').map(([, v]) => typeof v === 'object' ? JSON.stringify(v) : v).join(','));
    const csv = [headers, ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = `${reportType}_report.csv`; a.click();
    toast({ title: 'SUCCESS', description: 'Report exported' });
  };

  return (
    <div className="space-y-3">
      <div className="flex items-end gap-3 flex-wrap">
        <div>
          <Label className="text-xs uppercase">Report Type</Label>
          <Select value={reportType} onValueChange={v => setReportType(v as ReportType)}>
            <SelectTrigger className="w-48 h-8 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="purchase_summary">Purchase Summary</SelectItem>
              <SelectItem value="supplier_payment">Supplier Payments</SelectItem>
              <SelectItem value="supplier_balance">Supplier Balances</SelectItem>
              <SelectItem value="purchase_vs_sales">Purchase vs Sales</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label className="text-xs uppercase">Period</Label>
          <Select value={dateRange} onValueChange={setDateRange}>
            <SelectTrigger className="w-36 h-8 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="1">Today</SelectItem>
              <SelectItem value="7">Last 7 Days</SelectItem>
              <SelectItem value="14">Last 14 Days</SelectItem>
              <SelectItem value="30">Last 30 Days</SelectItem>
              <SelectItem value="custom">Custom</SelectItem>
            </SelectContent>
          </Select>
        </div>
        {dateRange === 'custom' && <>
          <div><Label className="text-xs uppercase">From</Label><Input type="date" value={fromDate} onChange={e => setFromDate(e.target.value)} className="h-8 text-xs" /></div>
          <div><Label className="text-xs uppercase">To</Label><Input type="date" value={toDate} onChange={e => setToDate(e.target.value)} className="h-8 text-xs" /></div>
        </>}
        <Button size="sm" variant="outline" onClick={exportCSV} className="text-xs uppercase"><Download className="h-3 w-3 mr-1" />Export CSV</Button>
      </div>

      {/* Summary */}
      {reportType === 'purchase_vs_sales' && data.length > 0 && (
        <div className="grid grid-cols-3 gap-3">
          <Card><CardContent className="p-3"><p className="text-[10px] uppercase text-muted-foreground">Total Purchases</p><p className="text-lg font-bold text-destructive">{(summary.totalPurchases || 0).toLocaleString()}</p></CardContent></Card>
          <Card><CardContent className="p-3"><p className="text-[10px] uppercase text-muted-foreground">Total Sales</p><p className="text-lg font-bold text-green-600">{(summary.totalSales || 0).toLocaleString()}</p></CardContent></Card>
          <Card><CardContent className="p-3"><p className="text-[10px] uppercase text-muted-foreground">Gross Margin</p><p className="text-lg font-bold">{(summary.margin || 0).toLocaleString()}</p></CardContent></Card>
        </div>
      )}

      {/* Data Table */}
      <Card>
        <CardContent className="p-0">
          <ScrollArea className="max-h-[50vh]">
            {reportType === 'purchase_summary' && (
              <Table>
                <TableHeader className="sticky top-0 bg-background z-10">
                  <TableRow><TableHead>PO #</TableHead><TableHead>SUPPLIER</TableHead><TableHead>DATE</TableHead><TableHead className="text-right">AMOUNT</TableHead><TableHead>STATUS</TableHead></TableRow>
                </TableHeader>
                <TableBody>
                  {data.map(r => (
                    <TableRow key={r.id}><TableCell className="text-xs font-mono">{r.order_number}</TableCell><TableCell className="text-xs">{r.supplier?.name}</TableCell><TableCell className="text-xs">{new Date(r.order_date).toLocaleDateString()}</TableCell><TableCell className="text-xs text-right">{(r.total_amount || 0).toLocaleString()}</TableCell><TableCell className="text-xs uppercase">{r.status}</TableCell></TableRow>
                  ))}
                  {data.length === 0 && <TableRow><TableCell colSpan={5} className="text-center text-xs text-muted-foreground py-6">No data</TableCell></TableRow>}
                </TableBody>
              </Table>
            )}
            {reportType === 'supplier_payment' && (
              <Table>
                <TableHeader className="sticky top-0 bg-background z-10">
                  <TableRow><TableHead>DATE</TableHead><TableHead>SUPPLIER</TableHead><TableHead>METHOD</TableHead><TableHead className="text-right">AMOUNT</TableHead><TableHead>REF</TableHead></TableRow>
                </TableHeader>
                <TableBody>
                  {data.map(r => (
                    <TableRow key={r.id}><TableCell className="text-xs">{new Date(r.payment_date).toLocaleDateString()}</TableCell><TableCell className="text-xs">{r.supplier?.name}</TableCell><TableCell className="text-xs uppercase">{r.payment_method}</TableCell><TableCell className="text-xs text-right">{(r.amount || 0).toLocaleString()}</TableCell><TableCell className="text-xs">{r.reference_number || '-'}</TableCell></TableRow>
                  ))}
                  {data.length === 0 && <TableRow><TableCell colSpan={5} className="text-center text-xs text-muted-foreground py-6">No data</TableCell></TableRow>}
                </TableBody>
              </Table>
            )}
            {reportType === 'supplier_balance' && (
              <Table>
                <TableHeader className="sticky top-0 bg-background z-10">
                  <TableRow><TableHead>SUPPLIER</TableHead><TableHead className="text-right">PURCHASES</TableHead><TableHead className="text-right">PAYMENTS</TableHead><TableHead className="text-right">OPENING BAL</TableHead><TableHead className="text-right">BALANCE</TableHead></TableRow>
                </TableHeader>
                <TableBody>
                  {data.map(r => (
                    <TableRow key={r.id}><TableCell className="text-xs font-medium">{r.name}</TableCell><TableCell className="text-xs text-right">{r.purchases.toLocaleString()}</TableCell><TableCell className="text-xs text-right text-green-600">{r.payments.toLocaleString()}</TableCell><TableCell className="text-xs text-right">{(r.opening_balance || 0).toLocaleString()}</TableCell><TableCell className="text-xs text-right font-bold">{r.balance.toLocaleString()}</TableCell></TableRow>
                  ))}
                  {data.length === 0 && <TableRow><TableCell colSpan={5} className="text-center text-xs text-muted-foreground py-6">No data</TableCell></TableRow>}
                </TableBody>
              </Table>
            )}
            {reportType === 'purchase_vs_sales' && (
              <Table>
                <TableHeader className="sticky top-0 bg-background z-10">
                  <TableRow><TableHead>METRIC</TableHead><TableHead className="text-right">AMOUNT</TableHead></TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow><TableCell className="text-xs font-medium">Total Purchases</TableCell><TableCell className="text-xs text-right">{(summary.totalPurchases || 0).toLocaleString()}</TableCell></TableRow>
                  <TableRow><TableCell className="text-xs font-medium">Total Sales Revenue</TableCell><TableCell className="text-xs text-right">{(summary.totalSales || 0).toLocaleString()}</TableCell></TableRow>
                  <TableRow><TableCell className="text-xs font-bold">Gross Margin</TableCell><TableCell className="text-xs text-right font-bold">{(summary.margin || 0).toLocaleString()}</TableCell></TableRow>
                </TableBody>
              </Table>
            )}
          </ScrollArea>
        </CardContent>
      </Card>
    </div>
  );
};
