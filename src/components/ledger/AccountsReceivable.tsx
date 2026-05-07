import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Users, Download, Plus, DollarSign, Clock, AlertTriangle } from 'lucide-react';
import { format, differenceInDays } from 'date-fns';

interface AREntry {
  id: string;
  customer_name: string;
  customer_phone: string | null;
  invoice_number: string | null;
  invoice_date: string;
  due_date: string | null;
  original_amount: number;
  paid_amount: number;
  balance: number;
  status: string;
  aging_bucket: string | null;
  notes: string | null;
}

interface AgingSummary {
  bucket: string;
  count: number;
  amount: number;
}

export const AccountsReceivable: React.FC = () => {
  const [entries, setEntries] = useState<AREntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [showPaymentDialog, setShowPaymentDialog] = useState(false);
  const [selectedEntry, setSelectedEntry] = useState<AREntry | null>(null);
  const [paymentAmount, setPaymentAmount] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { toast } = useToast();
  const { profile, selectedCompany } = useAuth();

  useEffect(() => {
    if (selectedCompany?.id) {
      fetchAREntries();
    }
  }, [selectedCompany]);

  const fetchAREntries = async () => {
    if (!selectedCompany?.id) return;
    setLoading(true);
    try {
      // Get from credit_sales table as AR
      const { data, error } = await supabase
        .from('credit_sales')
        .select('*')
        .eq('company_id', selectedCompany.id)
        .order('created_at', { ascending: false });

      if (error) throw error;

      const formatted: AREntry[] = (data || []).map(cs => {
        const dueDate = cs.due_date ? new Date(cs.due_date) : null;
        const daysOverdue = dueDate ? differenceInDays(new Date(), dueDate) : 0;
        let agingBucket = '0-30';
        if (daysOverdue > 90) agingBucket = '90+';
        else if (daysOverdue > 60) agingBucket = '61-90';
        else if (daysOverdue > 30) agingBucket = '31-60';

        return {
          id: cs.id,
          customer_name: cs.customer_name,
          customer_phone: cs.customer_phone,
          invoice_number: cs.sale_id?.slice(0, 8) || null,
          invoice_date: cs.created_at.split('T')[0],
          due_date: cs.due_date,
          original_amount: Number(cs.amount),
          paid_amount: Number(cs.amount_paid),
          balance: Number(cs.balance),
          status: cs.status,
          aging_bucket: agingBucket,
          notes: null,
        };
      });

      setEntries(formatted);
    } catch (error) {
      console.error('Error fetching AR:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleRecordPayment = async () => {
    if (!selectedEntry || !paymentAmount || !profile?.id) return;

    const amount = parseFloat(paymentAmount);
    if (amount <= 0 || amount > selectedEntry.balance) {
      toast({ title: 'ERROR', description: 'Invalid payment amount', variant: 'destructive' });
      return;
    }

    setIsSubmitting(true);
    try {
      const newPaidAmount = selectedEntry.paid_amount + amount;
      const newBalance = selectedEntry.original_amount - newPaidAmount;
      const newStatus = newBalance <= 0 ? 'paid' : newBalance < selectedEntry.original_amount ? 'partial' : 'outstanding';

      const { error } = await supabase
        .from('credit_sales')
        .update({
          amount_paid: newPaidAmount,
          balance: newBalance,
          status: newStatus,
          updated_at: new Date().toISOString(),
        })
        .eq('id', selectedEntry.id);

      if (error) throw error;

      toast({ title: 'SUCCESS', description: `Payment of KES ${amount.toFixed(2)} recorded` });
      setShowPaymentDialog(false);
      setPaymentAmount('');
      setSelectedEntry(null);
      fetchAREntries();
    } catch (error) {
      toast({ title: 'ERROR', description: 'Failed to record payment', variant: 'destructive' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const filteredEntries = entries.filter(e => {
    const matchSearch = e.customer_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                       e.customer_phone?.includes(searchTerm) ||
                       e.invoice_number?.includes(searchTerm);
    const matchStatus = statusFilter === 'all' || e.status === statusFilter;
    return matchSearch && matchStatus;
  });

  const totalOutstanding = entries.filter(e => e.status !== 'paid').reduce((sum, e) => sum + e.balance, 0);
  const totalOverdue = entries.filter(e => e.aging_bucket !== '0-30' && e.status !== 'paid').reduce((sum, e) => sum + e.balance, 0);

  const agingSummary: AgingSummary[] = [
    { bucket: '0-30 Days', count: entries.filter(e => e.aging_bucket === '0-30').length, amount: entries.filter(e => e.aging_bucket === '0-30').reduce((s, e) => s + e.balance, 0) },
    { bucket: '31-60 Days', count: entries.filter(e => e.aging_bucket === '31-60').length, amount: entries.filter(e => e.aging_bucket === '31-60').reduce((s, e) => s + e.balance, 0) },
    { bucket: '61-90 Days', count: entries.filter(e => e.aging_bucket === '61-90').length, amount: entries.filter(e => e.aging_bucket === '61-90').reduce((s, e) => s + e.balance, 0) },
    { bucket: '90+ Days', count: entries.filter(e => e.aging_bucket === '90+').length, amount: entries.filter(e => e.aging_bucket === '90+').reduce((s, e) => s + e.balance, 0) },
  ];

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'paid': return <Badge className="text-xs bg-green-100 text-green-800">PAID</Badge>;
      case 'partial': return <Badge className="text-xs bg-yellow-100 text-yellow-800">PARTIAL</Badge>;
      case 'overdue': return <Badge className="text-xs bg-red-100 text-red-800">OVERDUE</Badge>;
      default: return <Badge className="text-xs bg-blue-100 text-blue-800">OUTSTANDING</Badge>;
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold uppercase flex items-center gap-2">
          <Users className="h-4 w-4" />
          ACCOUNTS RECEIVABLE
        </h2>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-4 gap-2">
        <Card>
          <CardContent className="p-2">
            <p className="text-xs text-muted-foreground uppercase">TOTAL OUTSTANDING</p>
            <p className="text-lg font-bold">KES {totalOutstanding.toLocaleString()}</p>
          </CardContent>
        </Card>
        <Card className={totalOverdue > 0 ? 'border-red-200' : ''}>
          <CardContent className="p-2">
            <p className="text-xs text-muted-foreground uppercase flex items-center gap-1">
              {totalOverdue > 0 && <AlertTriangle className="h-3 w-3 text-red-600" />}
              OVERDUE
            </p>
            <p className="text-lg font-bold text-red-600">KES {totalOverdue.toLocaleString()}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-2">
            <p className="text-xs text-muted-foreground uppercase">CUSTOMERS</p>
            <p className="text-lg font-bold">{new Set(entries.map(e => e.customer_name)).size}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-2">
            <p className="text-xs text-muted-foreground uppercase">INVOICES</p>
            <p className="text-lg font-bold">{entries.length}</p>
          </CardContent>
        </Card>
      </div>

      {/* Aging Summary */}
      <Card>
        <CardHeader className="p-2">
          <CardTitle className="text-xs uppercase flex items-center gap-1">
            <Clock className="h-3 w-3" /> AGING REPORT
          </CardTitle>
        </CardHeader>
        <CardContent className="p-2">
          <div className="grid grid-cols-4 gap-2">
            {agingSummary.map((a, i) => (
              <div key={i} className={`p-2 rounded ${i === 3 && a.amount > 0 ? 'bg-red-50 border border-red-200' : 'bg-muted'}`}>
                <p className="text-xs text-muted-foreground uppercase">{a.bucket}</p>
                <p className="text-sm font-bold">KES {a.amount.toLocaleString()}</p>
                <p className="text-xs text-muted-foreground">{a.count} invoices</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Filters */}
      <Card>
        <CardContent className="p-2">
          <div className="flex gap-2">
            <div className="flex-1">
              <Input
                placeholder="Search customer, phone, invoice..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="h-7 text-xs"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-7 text-xs border rounded px-2"
            >
              <option value="all">ALL STATUS</option>
              <option value="outstanding">OUTSTANDING</option>
              <option value="partial">PARTIAL</option>
              <option value="overdue">OVERDUE</option>
              <option value="paid">PAID</option>
            </select>
          </div>
        </CardContent>
      </Card>

      {/* AR Table */}
      <Card>
        <CardContent className="p-0">
          <ScrollArea className="h-[350px]">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>CUSTOMER</TableHead>
                  <TableHead>INVOICE</TableHead>
                  <TableHead>DATE</TableHead>
                  <TableHead>DUE</TableHead>
                  <TableHead className="text-right">ORIGINAL</TableHead>
                  <TableHead className="text-right">PAID</TableHead>
                  <TableHead className="text-right">BALANCE</TableHead>
                  <TableHead>AGING</TableHead>
                  <TableHead>STATUS</TableHead>
                  <TableHead>ACTION</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredEntries.map((entry) => (
                  <TableRow key={entry.id} className={entry.aging_bucket === '90+' ? 'bg-red-50' : ''}>
                    <TableCell className="text-xs font-medium">{entry.customer_name}</TableCell>
                    <TableCell className="text-xs font-mono">{entry.invoice_number || '-'}</TableCell>
                    <TableCell className="text-xs">{format(new Date(entry.invoice_date), 'dd/MM/yy')}</TableCell>
                    <TableCell className="text-xs">{entry.due_date ? format(new Date(entry.due_date), 'dd/MM/yy') : '-'}</TableCell>
                    <TableCell className="text-right text-xs">KES {entry.original_amount.toFixed(0)}</TableCell>
                    <TableCell className="text-right text-xs text-green-600">KES {entry.paid_amount.toFixed(0)}</TableCell>
                    <TableCell className="text-right text-xs font-bold">KES {entry.balance.toFixed(0)}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className={`text-xs ${entry.aging_bucket === '90+' ? 'border-red-500 text-red-600' : ''}`}>
                        {entry.aging_bucket}
                      </Badge>
                    </TableCell>
                    <TableCell>{getStatusBadge(entry.status)}</TableCell>
                    <TableCell>
                      {entry.status !== 'paid' && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setSelectedEntry(entry);
                            setShowPaymentDialog(true);
                          }}
                          className="h-6 text-xs"
                        >
                          <DollarSign className="h-3 w-3" />
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
                {filteredEntries.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={10} className="text-center py-8 text-muted-foreground text-xs uppercase">
                      NO RECEIVABLES FOUND
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </ScrollArea>
        </CardContent>
      </Card>

      {/* Payment Dialog */}
      <Dialog open={showPaymentDialog} onOpenChange={setShowPaymentDialog}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="uppercase font-semibold text-sm">RECORD PAYMENT</DialogTitle>
          </DialogHeader>
          {selectedEntry && (
            <div className="space-y-3">
              <div className="p-2 bg-muted rounded">
                <p className="text-xs"><span className="text-muted-foreground">CUSTOMER:</span> {selectedEntry.customer_name}</p>
                <p className="text-xs"><span className="text-muted-foreground">BALANCE:</span> KES {selectedEntry.balance.toFixed(2)}</p>
              </div>
              <div>
                <Label className="text-xs uppercase">PAYMENT AMOUNT</Label>
                <Input
                  type="number"
                  min="0"
                  max={selectedEntry.balance}
                  step="0.01"
                  value={paymentAmount}
                  onChange={(e) => setPaymentAmount(e.target.value)}
                  placeholder="0.00"
                  className="h-7 text-xs"
                />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowPaymentDialog(false)} className="uppercase text-xs">CANCEL</Button>
            <Button onClick={handleRecordPayment} disabled={isSubmitting} className="uppercase text-xs">
              {isSubmitting ? 'PROCESSING...' : 'RECORD PAYMENT'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
