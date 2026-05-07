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
import { FileText, Download, TrendingDown, Filter } from 'lucide-react';
import { format, startOfMonth } from 'date-fns';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';

interface Expense {
  id: string;
  amount: number;
  reason: string;
  description: string | null;
  created_at: string;
  cashier_name: string;
}

interface ExpenseSummary {
  reason: string;
  total: number;
  count: number;
}

export const ExpenseLedger: React.FC = () => {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [summary, setSummary] = useState<ExpenseSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [dateFrom, setDateFrom] = useState(startOfMonth(new Date()).toISOString().split('T')[0]);
  const [dateTo, setDateTo] = useState(new Date().toISOString().split('T')[0]);
  const [reasonFilter, setReasonFilter] = useState('all');

  const { selectedCompany } = useAuth();

  useEffect(() => {
    if (selectedCompany?.id) {
      fetchExpenses();
    }
  }, [selectedCompany, dateFrom, dateTo]);

  const fetchExpenses = async () => {
    if (!selectedCompany?.id) return;
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('expenses')
        .select(`
          *,
          profiles!cashier_id(full_name)
        `)
        .eq('company_id', selectedCompany.id)
        .gte('created_at', `${dateFrom}T00:00:00`)
        .lte('created_at', `${dateTo}T23:59:59`)
        .order('created_at', { ascending: false });

      if (error) throw error;

      const formatted = (data || []).map(e => ({
        id: e.id,
        amount: Number(e.amount),
        reason: e.reason,
        description: e.description,
        created_at: e.created_at,
        cashier_name: (e.profiles as any)?.full_name || 'Unknown',
      }));

      setExpenses(formatted);

      // Summarize by reason
      const byReason: Record<string, ExpenseSummary> = {};
      formatted.forEach(e => {
        if (!byReason[e.reason]) {
          byReason[e.reason] = { reason: e.reason, total: 0, count: 0 };
        }
        byReason[e.reason].total += e.amount;
        byReason[e.reason].count += 1;
      });
      setSummary(Object.values(byReason).sort((a, b) => b.total - a.total));
    } catch (error) {
      console.error('Error fetching expenses:', error);
    } finally {
      setLoading(false);
    }
  };

  const reasons = ['all', ...new Set(expenses.map(e => e.reason))];
  const filteredExpenses = reasonFilter === 'all' ? expenses : expenses.filter(e => e.reason === reasonFilter);
  const totalExpenses = filteredExpenses.reduce((sum, e) => sum + e.amount, 0);

  const COLORS = ['#ef4444', '#f97316', '#eab308', '#22c55e', '#3b82f6', '#8b5cf6'];

  const exportData = () => {
    const csv = 'DATE,REASON,DESCRIPTION,AMOUNT,RECORDED BY\n' +
      filteredExpenses.map(e => 
        `${format(new Date(e.created_at), 'yyyy-MM-dd HH:mm')},${e.reason},"${e.description || ''}",${e.amount.toFixed(2)},${e.cashier_name}`
      ).join('\n');

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `expense_ledger_${format(new Date(), 'yyyy-MM-dd')}.csv`;
    a.click();
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold uppercase flex items-center gap-2">
          <FileText className="h-4 w-4" />
          EXPENSE LEDGER
        </h2>
        <Button size="sm" variant="outline" onClick={exportData} className="h-7 text-xs uppercase">
          <Download className="h-3 w-3 mr-1" /> EXPORT
        </Button>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-2">
          <div className="flex gap-2 items-end">
            <div>
              <Label className="text-xs uppercase">FROM</Label>
              <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="h-7 text-xs w-32" />
            </div>
            <div>
              <Label className="text-xs uppercase">TO</Label>
              <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="h-7 text-xs w-32" />
            </div>
            <div>
              <Label className="text-xs uppercase">CATEGORY</Label>
              <Select value={reasonFilter} onValueChange={setReasonFilter}>
                <SelectTrigger className="h-7 text-xs w-32">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {reasons.map(r => (
                    <SelectItem key={r} value={r}>{r === 'all' ? 'ALL' : r.toUpperCase()}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Summary Cards */}
      <div className="grid grid-cols-3 gap-2">
        <Card>
          <CardContent className="p-3">
            <p className="text-xs text-muted-foreground uppercase">TOTAL EXPENSES</p>
            <p className="text-xl font-bold text-destructive">KES {totalExpenses.toLocaleString()}</p>
            <p className="text-xs text-muted-foreground">{filteredExpenses.length} transactions</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3">
            <p className="text-xs text-muted-foreground uppercase">AVERAGE</p>
            <p className="text-xl font-bold">KES {filteredExpenses.length > 0 ? (totalExpenses / filteredExpenses.length).toFixed(0) : 0}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3">
            <p className="text-xs text-muted-foreground uppercase">TOP CATEGORY</p>
            <p className="text-xl font-bold uppercase">{summary.length > 0 ? summary[0].reason : 'N/A'}</p>
            {summary.length > 0 && <p className="text-xs text-muted-foreground">KES {summary[0].total.toFixed(0)}</p>}
          </CardContent>
        </Card>
      </div>

      {/* Chart & Summary */}
      <div className="grid grid-cols-2 gap-3">
        <Card>
          <CardHeader className="p-2">
            <CardTitle className="text-xs uppercase">EXPENSES BY CATEGORY</CardTitle>
          </CardHeader>
          <CardContent className="p-2">
            <ResponsiveContainer width="100%" height={180}>
              <PieChart>
                <Pie
                  data={summary}
                  cx="50%"
                  cy="50%"
                  outerRadius={60}
                  dataKey="total"
                  nameKey="reason"
                  label={({ reason, percent }) => `${reason} ${(percent * 100).toFixed(0)}%`}
                  labelLine={false}
                >
                  {summary.map((_, index) => (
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
            <CardTitle className="text-xs uppercase">CATEGORY BREAKDOWN</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <ScrollArea className="h-[180px]">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>CATEGORY</TableHead>
                    <TableHead className="text-right">AMOUNT</TableHead>
                    <TableHead className="text-right">#</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {summary.map((s) => (
                    <TableRow key={s.reason}>
                      <TableCell className="text-xs uppercase font-medium">{s.reason}</TableCell>
                      <TableCell className="text-right text-xs">KES {s.total.toFixed(0)}</TableCell>
                      <TableCell className="text-right text-xs">{s.count}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </ScrollArea>
          </CardContent>
        </Card>
      </div>

      {/* Expenses Table */}
      <Card>
        <CardHeader className="p-2">
          <CardTitle className="text-xs uppercase">EXPENSE TRANSACTIONS</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <ScrollArea className="h-[250px]">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>DATE</TableHead>
                  <TableHead>CATEGORY</TableHead>
                  <TableHead>DESCRIPTION</TableHead>
                  <TableHead className="text-right">AMOUNT</TableHead>
                  <TableHead>RECORDED BY</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredExpenses.map((e) => (
                  <TableRow key={e.id}>
                    <TableCell className="text-xs">{format(new Date(e.created_at), 'dd/MM/yy HH:mm')}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="text-xs uppercase">{e.reason}</Badge>
                    </TableCell>
                    <TableCell className="text-xs">{e.description || '-'}</TableCell>
                    <TableCell className="text-right text-xs font-medium text-destructive">KES {e.amount.toFixed(2)}</TableCell>
                    <TableCell className="text-xs">{e.cashier_name}</TableCell>
                  </TableRow>
                ))}
                {filteredExpenses.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-8 text-muted-foreground text-xs uppercase">
                      NO EXPENSES FOUND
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
