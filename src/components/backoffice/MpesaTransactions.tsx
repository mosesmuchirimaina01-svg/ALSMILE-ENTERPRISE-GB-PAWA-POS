import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Smartphone, Search, RefreshCw, Download, Phone, User, Hash, Clock, Receipt } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import { format } from 'date-fns';

interface MpesaTransaction {
  id: string;
  phone_number: string;
  amount: number;
  mpesa_receipt_number: string | null;
  reference_number: string;
  reference_type: string;
  status: string;
  created_at: string;
  transaction_date: string | null;
  initiated_by: string | null;
  result_description: string | null;
  cashier?: {
    full_name: string;
  };
}

export const MpesaTransactions: React.FC = () => {
  const { toast } = useToast();
  const { selectedCompany } = useAuth();
  
  const [transactions, setTransactions] = useState<MpesaTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState(format(new Date(), 'yyyy-MM-dd'));

  useEffect(() => {
    if (selectedCompany?.id) {
      fetchTransactions();
    }
  }, [selectedCompany, dateFilter, statusFilter]);

  const fetchTransactions = async () => {
    if (!selectedCompany?.id) return;
    setLoading(true);

    try {
      let query = supabase
        .from('mpesa_transactions')
        .select(`
          *,
          cashier:profiles!mpesa_transactions_initiated_by_fkey(full_name)
        `)
        .eq('company_id', selectedCompany.id)
        .order('created_at', { ascending: false });

      if (dateFilter) {
        query = query
          .gte('created_at', `${dateFilter}T00:00:00`)
          .lte('created_at', `${dateFilter}T23:59:59`);
      }

      if (statusFilter !== 'all') {
        query = query.eq('status', statusFilter);
      }

      const { data, error } = await query.limit(200);

      if (error) throw error;
      setTransactions(data || []);
    } catch (error) {
      console.error('Error fetching M-Pesa transactions:', error);
      toast({ title: 'ERROR', description: 'Failed to fetch transactions', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'paid':
        return <Badge className="bg-green-600 text-[9px] uppercase">PAID</Badge>;
      case 'pending':
        return <Badge variant="secondary" className="text-[9px] uppercase">PENDING</Badge>;
      case 'failed':
        return <Badge variant="destructive" className="text-[9px] uppercase">FAILED</Badge>;
      case 'cancelled':
        return <Badge variant="outline" className="text-[9px] uppercase">CANCELLED</Badge>;
      default:
        return <Badge variant="outline" className="text-[9px] uppercase">{status}</Badge>;
    }
  };

  const filteredTransactions = transactions.filter(tx =>
    tx.phone_number.includes(searchTerm) ||
    tx.mpesa_receipt_number?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    tx.reference_number.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const totalPaid = transactions
    .filter(tx => tx.status === 'paid')
    .reduce((sum, tx) => sum + Number(tx.amount), 0);

  const exportToCSV = () => {
    const headers = ['Phone', 'Amount', 'M-Pesa Code', 'Reference', 'Status', 'Cashier', 'Time'];
    const rows = filteredTransactions.map(tx => [
      tx.phone_number,
      tx.amount,
      tx.mpesa_receipt_number || '',
      tx.reference_number,
      tx.status,
      tx.cashier?.full_name || '',
      format(new Date(tx.created_at), 'dd/MM/yyyy HH:mm')
    ]);

    const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mpesa-transactions-${dateFilter}.csv`;
    a.click();
  };

  return (
    <div className="h-full flex flex-col gap-3 p-2">
      {/* Header */}
      <div className="flex items-center justify-between shrink-0">
        <h3 className="text-sm font-bold uppercase flex items-center gap-2">
          <Smartphone className="h-4 w-4 text-green-600" />
          M-PESA TRANSACTIONS
        </h3>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="text-xs">
            TOTAL PAID: KES {totalPaid.toLocaleString()}
          </Badge>
        </div>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-2 shrink-0">
        <div className="relative flex-1 max-w-xs">
          <Search className="h-3 w-3 absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search phone, code, reference..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-7 h-7 text-xs"
          />
        </div>
        <Input
          type="date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          className="w-36 h-7 text-xs"
        />
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-28 h-7 text-xs uppercase">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all" className="uppercase">ALL</SelectItem>
            <SelectItem value="paid" className="uppercase">PAID</SelectItem>
            <SelectItem value="pending" className="uppercase">PENDING</SelectItem>
            <SelectItem value="failed" className="uppercase">FAILED</SelectItem>
          </SelectContent>
        </Select>
        <Button size="sm" variant="outline" onClick={fetchTransactions} className="h-7 text-xs uppercase">
          <RefreshCw className="h-3 w-3 mr-1" /> REFRESH
        </Button>
        <Button size="sm" variant="outline" onClick={exportToCSV} className="h-7 text-xs uppercase">
          <Download className="h-3 w-3 mr-1" /> EXPORT
        </Button>
      </div>

      {/* Transactions Table */}
      <Card className="flex-1 flex flex-col overflow-hidden">
        <CardContent className="flex-1 overflow-hidden p-0">
          {loading ? (
            <div className="flex items-center justify-center h-32 text-xs uppercase">
              LOADING TRANSACTIONS...
            </div>
          ) : filteredTransactions.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-32 text-muted-foreground">
              <Smartphone className="h-8 w-8 mb-2" />
              <span className="text-xs uppercase">NO TRANSACTIONS FOUND</span>
            </div>
          ) : (
            <ScrollArea className="h-full">
              <Table>
                <TableHeader className="sticky top-0 bg-background z-10">
                  <TableRow>
                    <TableHead className="text-[10px] uppercase">
                      <div className="flex items-center gap-1"><Phone className="h-3 w-3" /> PHONE</div>
                    </TableHead>
                    <TableHead className="text-[10px] text-right uppercase">AMOUNT</TableHead>
                    <TableHead className="text-[10px] uppercase">
                      <div className="flex items-center gap-1"><Hash className="h-3 w-3" /> M-PESA CODE</div>
                    </TableHead>
                    <TableHead className="text-[10px] uppercase">REFERENCE</TableHead>
                    <TableHead className="text-[10px] uppercase">STATUS</TableHead>
                    <TableHead className="text-[10px] uppercase">
                      <div className="flex items-center gap-1"><User className="h-3 w-3" /> CASHIER</div>
                    </TableHead>
                    <TableHead className="text-[10px] uppercase">
                      <div className="flex items-center gap-1"><Clock className="h-3 w-3" /> TIME</div>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredTransactions.map((tx) => (
                    <TableRow key={tx.id} className="hover:bg-accent/50">
                      <TableCell className="text-[10px] font-mono">{tx.phone_number}</TableCell>
                      <TableCell className="text-[10px] text-right font-bold">
                        KES {Number(tx.amount).toLocaleString()}
                      </TableCell>
                      <TableCell className="text-[10px] font-mono text-green-600">
                        {tx.mpesa_receipt_number || '-'}
                      </TableCell>
                      <TableCell className="text-[10px]">{tx.reference_number}</TableCell>
                      <TableCell>{getStatusBadge(tx.status)}</TableCell>
                      <TableCell className="text-[10px]">{tx.cashier?.full_name || '-'}</TableCell>
                      <TableCell className="text-[10px] text-muted-foreground">
                        {format(new Date(tx.created_at), 'HH:mm:ss')}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </ScrollArea>
          )}
        </CardContent>
      </Card>

      {/* Summary Footer */}
      <div className="shrink-0 grid grid-cols-4 gap-2">
        <Card className="p-2">
          <div className="text-[10px] text-muted-foreground uppercase">TOTAL</div>
          <div className="text-sm font-bold">{filteredTransactions.length}</div>
        </Card>
        <Card className="p-2">
          <div className="text-[10px] text-muted-foreground uppercase">PAID</div>
          <div className="text-sm font-bold text-green-600">
            {filteredTransactions.filter(t => t.status === 'paid').length}
          </div>
        </Card>
        <Card className="p-2">
          <div className="text-[10px] text-muted-foreground uppercase">PENDING</div>
          <div className="text-sm font-bold text-orange-600">
            {filteredTransactions.filter(t => t.status === 'pending').length}
          </div>
        </Card>
        <Card className="p-2">
          <div className="text-[10px] text-muted-foreground uppercase">FAILED</div>
          <div className="text-sm font-bold text-red-600">
            {filteredTransactions.filter(t => t.status === 'failed').length}
          </div>
        </Card>
      </div>
    </div>
  );
};

export default MpesaTransactions;
