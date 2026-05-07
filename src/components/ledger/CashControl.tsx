import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Wallet, TrendingUp, TrendingDown, Download, AlertTriangle } from 'lucide-react';
import { format, startOfMonth } from 'date-fns';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, ResponsiveContainer, Tooltip } from 'recharts';

interface CashTransaction {
  id: string;
  shift_id: string | null;
  transaction_type: string;
  amount: number;
  running_balance: number;
  reference_type: string | null;
  notes: string | null;
  recorded_at: string;
  cashier_name?: string;
}

interface ShiftSummary {
  shift_id: string;
  cashier_name: string;
  opened_at: string;
  closed_at: string | null;
  opening_cash: number;
  closing_cash: number | null;
  expected_cash: number;
  variance: number;
  status: string;
}

export const CashControl: React.FC = () => {
  const [transactions, setTransactions] = useState<CashTransaction[]>([]);
  const [shiftSummaries, setShiftSummaries] = useState<ShiftSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [dateFrom, setDateFrom] = useState(startOfMonth(new Date()).toISOString().split('T')[0]);
  const [dateTo, setDateTo] = useState(new Date().toISOString().split('T')[0]);
  const [viewType, setViewType] = useState('transactions');

  const { selectedCompany } = useAuth();

  useEffect(() => {
    if (selectedCompany?.id) {
      fetchCashData();
      fetchShiftData();
    }
  }, [selectedCompany, dateFrom, dateTo]);

  const fetchCashData = async () => {
    if (!selectedCompany?.id) return;
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('cash_register_ledger')
        .select(`
          *,
          profiles:recorded_by(full_name)
        `)
        .eq('company_id', selectedCompany.id)
        .gte('recorded_at', `${dateFrom}T00:00:00`)
        .lte('recorded_at', `${dateTo}T23:59:59`)
        .order('recorded_at', { ascending: false });

      if (error) throw error;
      
      const formatted = (data || []).map(t => ({
        ...t,
        cashier_name: (t.profiles as any)?.full_name || 'Unknown'
      }));
      setTransactions(formatted);
    } catch (error) {
      console.error('Error fetching cash data:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchShiftData = async () => {
    if (!selectedCompany?.id) return;
    try {
      const { data, error } = await supabase
        .from('shifts')
        .select(`
          *,
          profiles:cashier_id(full_name)
        `)
        .eq('company_id', selectedCompany.id)
        .gte('opened_at', `${dateFrom}T00:00:00`)
        .lte('opened_at', `${dateTo}T23:59:59`)
        .order('opened_at', { ascending: false });

      if (error) throw error;

      // Calculate expected cash and variance for each shift
      const summaries: ShiftSummary[] = await Promise.all((data || []).map(async (shift) => {
        // Get sales for this shift
        const { data: salesData } = await supabase
          .from('sales')
          .select('total_amount, payment_method')
          .eq('shift_id', shift.id)
          .eq('payment_method', 'cash');

        // Get expenses for this shift
        const { data: expensesData } = await supabase
          .from('expenses')
          .select('amount')
          .eq('shift_id', shift.id);

        const cashSales = (salesData || []).reduce((sum, s) => sum + Number(s.total_amount), 0);
        const expenses = (expensesData || []).reduce((sum, e) => sum + Number(e.amount), 0);
        const expectedCash = Number(shift.opening_cash) + cashSales - expenses;
        const variance = shift.closing_cash !== null ? Number(shift.closing_cash) - expectedCash : 0;

        return {
          shift_id: shift.id,
          cashier_name: (shift.profiles as any)?.full_name || 'Unknown',
          opened_at: shift.opened_at,
          closed_at: shift.closed_at,
          opening_cash: Number(shift.opening_cash),
          closing_cash: shift.closing_cash !== null ? Number(shift.closing_cash) : null,
          expected_cash: expectedCash,
          variance,
          status: shift.status,
        };
      }));

      setShiftSummaries(summaries);
    } catch (error) {
      console.error('Error fetching shift data:', error);
    }
  };

  const totalIn = transactions.filter(t => t.amount > 0).reduce((sum, t) => sum + t.amount, 0);
  const totalOut = transactions.filter(t => t.amount < 0).reduce((sum, t) => sum + Math.abs(t.amount), 0);
  const netCash = totalIn - totalOut;
  const currentBalance = transactions.length > 0 ? transactions[0].running_balance : 0;

  const totalShortages = shiftSummaries.filter(s => s.variance < 0).reduce((sum, s) => sum + Math.abs(s.variance), 0);
  const totalOverages = shiftSummaries.filter(s => s.variance > 0).reduce((sum, s) => sum + s.variance, 0);

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'sale': case 'payment_in': return 'bg-green-100 text-green-800';
      case 'expense': case 'payout': return 'bg-red-100 text-red-800';
      case 'opening': case 'closing': return 'bg-blue-100 text-blue-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const chartData = transactions.slice().reverse().map(t => ({
    time: format(new Date(t.recorded_at), 'HH:mm'),
    balance: t.running_balance,
  }));

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold uppercase flex items-center gap-2">
          <Wallet className="h-4 w-4" />
          CASH CONTROL & RECONCILIATION
        </h2>
        <div className="flex gap-1">
          <Select value={viewType} onValueChange={setViewType}>
            <SelectTrigger className="h-7 text-xs w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="transactions">TRANSACTIONS</SelectItem>
              <SelectItem value="shifts">SHIFT SUMMARY</SelectItem>
            </SelectContent>
          </Select>
        </div>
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
          </div>
        </CardContent>
      </Card>

      {/* Summary Cards */}
      <div className="grid grid-cols-5 gap-2">
        <Card>
          <CardContent className="p-2">
            <p className="text-xs text-muted-foreground uppercase">CASH IN</p>
            <p className="text-lg font-bold text-green-600">KES {totalIn.toLocaleString()}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-2">
            <p className="text-xs text-muted-foreground uppercase">CASH OUT</p>
            <p className="text-lg font-bold text-red-600">KES {totalOut.toLocaleString()}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-2">
            <p className="text-xs text-muted-foreground uppercase">NET CASH</p>
            <p className={`text-lg font-bold ${netCash >= 0 ? 'text-green-600' : 'text-red-600'}`}>
              KES {netCash.toLocaleString()}
            </p>
          </CardContent>
        </Card>
        <Card className={totalShortages > 0 ? 'border-red-200' : ''}>
          <CardContent className="p-2">
            <p className="text-xs text-muted-foreground uppercase flex items-center gap-1">
              {totalShortages > 0 && <AlertTriangle className="h-3 w-3 text-red-600" />}
              SHORTAGES
            </p>
            <p className="text-lg font-bold text-red-600">KES {totalShortages.toLocaleString()}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-2">
            <p className="text-xs text-muted-foreground uppercase">OVERAGES</p>
            <p className="text-lg font-bold text-blue-600">KES {totalOverages.toLocaleString()}</p>
          </CardContent>
        </Card>
      </div>

      {/* Cash Flow Chart */}
      {viewType === 'transactions' && chartData.length > 0 && (
        <Card>
          <CardHeader className="p-2">
            <CardTitle className="text-xs uppercase">CASH FLOW</CardTitle>
          </CardHeader>
          <CardContent className="p-2">
            <ResponsiveContainer width="100%" height={150}>
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="time" tick={{ fontSize: 8 }} />
                <YAxis tick={{ fontSize: 8 }} tickFormatter={(v) => `${(v/1000).toFixed(0)}K`} />
                <Tooltip formatter={(v: number) => `KES ${v.toLocaleString()}`} />
                <Line type="monotone" dataKey="balance" stroke="#10b981" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}

      {/* Transactions or Shifts */}
      {viewType === 'transactions' ? (
        <Card>
          <CardHeader className="p-2">
            <CardTitle className="text-xs uppercase">CASH TRANSACTIONS</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <ScrollArea className="h-[300px]">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>TIME</TableHead>
                    <TableHead>TYPE</TableHead>
                    <TableHead>CASHIER</TableHead>
                    <TableHead className="text-right">AMOUNT</TableHead>
                    <TableHead className="text-right">BALANCE</TableHead>
                    <TableHead>NOTES</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {transactions.map((t) => (
                    <TableRow key={t.id}>
                      <TableCell className="text-xs">{format(new Date(t.recorded_at), 'dd/MM HH:mm')}</TableCell>
                      <TableCell>
                        <Badge className={`text-xs uppercase ${getTypeColor(t.transaction_type)}`}>
                          {t.transaction_type}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs">{t.cashier_name}</TableCell>
                      <TableCell className={`text-right text-xs font-medium ${t.amount >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                        {t.amount >= 0 ? '+' : ''}{t.amount.toFixed(2)}
                      </TableCell>
                      <TableCell className="text-right text-xs font-mono">{t.running_balance.toFixed(2)}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{t.notes || '-'}</TableCell>
                    </TableRow>
                  ))}
                  {transactions.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center py-8 text-muted-foreground text-xs uppercase">
                        NO CASH TRANSACTIONS FOUND
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </ScrollArea>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader className="p-2">
            <CardTitle className="text-xs uppercase">SHIFT RECONCILIATION</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <ScrollArea className="h-[350px]">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>CASHIER</TableHead>
                    <TableHead>OPENED</TableHead>
                    <TableHead>CLOSED</TableHead>
                    <TableHead className="text-right">OPENING</TableHead>
                    <TableHead className="text-right">EXPECTED</TableHead>
                    <TableHead className="text-right">ACTUAL</TableHead>
                    <TableHead className="text-right">VARIANCE</TableHead>
                    <TableHead>STATUS</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {shiftSummaries.map((s) => (
                    <TableRow key={s.shift_id} className={s.variance < -10 ? 'bg-red-50' : s.variance > 10 ? 'bg-blue-50' : ''}>
                      <TableCell className="text-xs font-medium">{s.cashier_name}</TableCell>
                      <TableCell className="text-xs">{format(new Date(s.opened_at), 'dd/MM HH:mm')}</TableCell>
                      <TableCell className="text-xs">{s.closed_at ? format(new Date(s.closed_at), 'dd/MM HH:mm') : '-'}</TableCell>
                      <TableCell className="text-right text-xs">KES {s.opening_cash.toFixed(0)}</TableCell>
                      <TableCell className="text-right text-xs">KES {s.expected_cash.toFixed(0)}</TableCell>
                      <TableCell className="text-right text-xs">{s.closing_cash !== null ? `KES ${s.closing_cash.toFixed(0)}` : '-'}</TableCell>
                      <TableCell className={`text-right text-xs font-bold ${s.variance < 0 ? 'text-red-600' : s.variance > 0 ? 'text-blue-600' : ''}`}>
                        {s.variance !== 0 ? `${s.variance > 0 ? '+' : ''}${s.variance.toFixed(0)}` : '0'}
                      </TableCell>
                      <TableCell>
                        <Badge variant={s.status === 'closed' ? 'default' : 'secondary'} className="text-xs uppercase">
                          {s.status}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                  {shiftSummaries.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={8} className="text-center py-8 text-muted-foreground text-xs uppercase">
                        NO SHIFTS FOUND
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </ScrollArea>
          </CardContent>
        </Card>
      )}
    </div>
  );
};
