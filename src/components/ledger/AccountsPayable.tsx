import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Building2, Download, Plus, DollarSign, Clock, AlertTriangle, Calendar } from 'lucide-react';
import { format, differenceInDays, addDays } from 'date-fns';

interface APEntry {
  id: string;
  supplier_id: string;
  supplier_name: string;
  invoice_number: string;
  invoice_date: string;
  due_date: string | null;
  original_amount: number;
  paid_amount: number;
  balance: number;
  status: string;
  payment_terms: string | null;
  notes: string | null;
}

interface Supplier {
  id: string;
  name: string;
}

export const AccountsPayable: React.FC = () => {
  const [entries, setEntries] = useState<APEntry[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(false);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [showPaymentDialog, setShowPaymentDialog] = useState(false);
  const [selectedEntry, setSelectedEntry] = useState<APEntry | null>(null);
  const [paymentAmount, setPaymentAmount] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // New AP form
  const [formData, setFormData] = useState({
    supplier_id: '',
    invoice_number: '',
    invoice_date: new Date().toISOString().split('T')[0],
    due_date: addDays(new Date(), 30).toISOString().split('T')[0],
    amount: '',
    payment_terms: '30 days',
    notes: '',
  });

  const { toast } = useToast();
  const { profile, selectedCompany } = useAuth();

  useEffect(() => {
    if (selectedCompany?.id) {
      fetchAPEntries();
      fetchSuppliers();
    }
  }, [selectedCompany]);

  const fetchAPEntries = async () => {
    if (!selectedCompany?.id) return;
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('accounts_payable')
        .select(`
          *,
          suppliers(name)
        `)
        .eq('company_id', selectedCompany.id)
        .order('due_date', { ascending: true });

      if (error) throw error;

      const formatted: APEntry[] = (data || []).map(ap => ({
        id: ap.id,
        supplier_id: ap.supplier_id || '',
        supplier_name: (ap.suppliers as any)?.name || 'Unknown',
        invoice_number: ap.invoice_number,
        invoice_date: ap.invoice_date,
        due_date: ap.due_date,
        original_amount: Number(ap.original_amount),
        paid_amount: Number(ap.paid_amount),
        balance: Number(ap.original_amount) - Number(ap.paid_amount),
        status: ap.status,
        payment_terms: ap.payment_terms,
        notes: ap.notes,
      }));

      setEntries(formatted);
    } catch (error) {
      console.error('Error fetching AP:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchSuppliers = async () => {
    if (!selectedCompany?.id) return;
    try {
      const { data } = await supabase
        .from('suppliers')
        .select('id, name')
        .eq('company_id', selectedCompany.id)
        .eq('is_active', true)
        .order('name');
      setSuppliers(data || []);
    } catch (error) {
      console.error('Error fetching suppliers:', error);
    }
  };

  const handleCreateAP = async () => {
    if (!formData.supplier_id || !formData.invoice_number || !formData.amount || !selectedCompany?.id) {
      toast({ title: 'ERROR', description: 'Please fill required fields', variant: 'destructive' });
      return;
    }

    setIsSubmitting(true);
    try {
      const { error } = await supabase
        .from('accounts_payable')
        .insert({
          company_id: selectedCompany.id,
          supplier_id: formData.supplier_id,
          invoice_number: formData.invoice_number,
          invoice_date: formData.invoice_date,
          due_date: formData.due_date,
          original_amount: parseFloat(formData.amount),
          paid_amount: 0,
          status: 'pending',
          payment_terms: formData.payment_terms,
          notes: formData.notes || null,
        });

      if (error) throw error;

      toast({ title: 'SUCCESS', description: 'Payable created successfully' });
      setShowCreateDialog(false);
      setFormData({
        supplier_id: '',
        invoice_number: '',
        invoice_date: new Date().toISOString().split('T')[0],
        due_date: addDays(new Date(), 30).toISOString().split('T')[0],
        amount: '',
        payment_terms: '30 days',
        notes: '',
      });
      fetchAPEntries();
    } catch (error: any) {
      toast({ title: 'ERROR', description: error.message || 'Failed to create payable', variant: 'destructive' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRecordPayment = async () => {
    if (!selectedEntry || !paymentAmount) return;

    const amount = parseFloat(paymentAmount);
    if (amount <= 0 || amount > selectedEntry.balance) {
      toast({ title: 'ERROR', description: 'Invalid payment amount', variant: 'destructive' });
      return;
    }

    setIsSubmitting(true);
    try {
      const newPaidAmount = selectedEntry.paid_amount + amount;
      const newBalance = selectedEntry.original_amount - newPaidAmount;
      const newStatus = newBalance <= 0 ? 'paid' : 'partial';

      const { error } = await supabase
        .from('accounts_payable')
        .update({
          paid_amount: newPaidAmount,
          status: newStatus,
          updated_at: new Date().toISOString(),
        })
        .eq('id', selectedEntry.id);

      if (error) throw error;

      toast({ title: 'SUCCESS', description: `Payment of KES ${amount.toFixed(2)} recorded` });
      setShowPaymentDialog(false);
      setPaymentAmount('');
      setSelectedEntry(null);
      fetchAPEntries();
    } catch (error) {
      toast({ title: 'ERROR', description: 'Failed to record payment', variant: 'destructive' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const filteredEntries = entries.filter(e =>
    e.supplier_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    e.invoice_number.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const totalPayable = entries.filter(e => e.status !== 'paid').reduce((sum, e) => sum + e.balance, 0);
  const overdueAmount = entries.filter(e => e.due_date && new Date(e.due_date) < new Date() && e.status !== 'paid').reduce((sum, e) => sum + e.balance, 0);
  const dueThisWeek = entries.filter(e => {
    if (!e.due_date || e.status === 'paid') return false;
    const daysUntilDue = differenceInDays(new Date(e.due_date), new Date());
    return daysUntilDue >= 0 && daysUntilDue <= 7;
  }).reduce((sum, e) => sum + e.balance, 0);

  const getStatusBadge = (entry: APEntry) => {
    if (entry.status === 'paid') return <Badge className="text-xs bg-green-100 text-green-800">PAID</Badge>;
    if (entry.due_date && new Date(entry.due_date) < new Date()) return <Badge className="text-xs bg-red-100 text-red-800">OVERDUE</Badge>;
    if (entry.status === 'partial') return <Badge className="text-xs bg-yellow-100 text-yellow-800">PARTIAL</Badge>;
    return <Badge className="text-xs bg-blue-100 text-blue-800">PENDING</Badge>;
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold uppercase flex items-center gap-2">
          <Building2 className="h-4 w-4" />
          ACCOUNTS PAYABLE
        </h2>
        <Button size="sm" onClick={() => setShowCreateDialog(true)} className="h-7 text-xs uppercase">
          <Plus className="h-3 w-3 mr-1" /> NEW PAYABLE
        </Button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-4 gap-2">
        <Card>
          <CardContent className="p-2">
            <p className="text-xs text-muted-foreground uppercase">TOTAL PAYABLE</p>
            <p className="text-lg font-bold">KES {totalPayable.toLocaleString()}</p>
          </CardContent>
        </Card>
        <Card className={overdueAmount > 0 ? 'border-red-200' : ''}>
          <CardContent className="p-2">
            <p className="text-xs text-muted-foreground uppercase flex items-center gap-1">
              {overdueAmount > 0 && <AlertTriangle className="h-3 w-3 text-red-600" />}
              OVERDUE
            </p>
            <p className="text-lg font-bold text-red-600">KES {overdueAmount.toLocaleString()}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-2">
            <p className="text-xs text-muted-foreground uppercase flex items-center gap-1">
              <Calendar className="h-3 w-3" /> DUE THIS WEEK
            </p>
            <p className="text-lg font-bold text-orange-600">KES {dueThisWeek.toLocaleString()}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-2">
            <p className="text-xs text-muted-foreground uppercase">SUPPLIERS</p>
            <p className="text-lg font-bold">{new Set(entries.map(e => e.supplier_id)).size}</p>
          </CardContent>
        </Card>
      </div>

      {/* Search */}
      <Card>
        <CardContent className="p-2">
          <Input
            placeholder="Search supplier or invoice..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="h-7 text-xs"
          />
        </CardContent>
      </Card>

      {/* AP Table */}
      <Card>
        <CardContent className="p-0">
          <ScrollArea className="h-[400px]">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>SUPPLIER</TableHead>
                  <TableHead>INVOICE #</TableHead>
                  <TableHead>DATE</TableHead>
                  <TableHead>DUE DATE</TableHead>
                  <TableHead className="text-right">AMOUNT</TableHead>
                  <TableHead className="text-right">PAID</TableHead>
                  <TableHead className="text-right">BALANCE</TableHead>
                  <TableHead>STATUS</TableHead>
                  <TableHead>ACTION</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredEntries.map((entry) => (
                  <TableRow key={entry.id} className={entry.due_date && new Date(entry.due_date) < new Date() && entry.status !== 'paid' ? 'bg-red-50' : ''}>
                    <TableCell className="text-xs font-medium">{entry.supplier_name}</TableCell>
                    <TableCell className="text-xs font-mono">{entry.invoice_number}</TableCell>
                    <TableCell className="text-xs">{format(new Date(entry.invoice_date), 'dd/MM/yy')}</TableCell>
                    <TableCell className="text-xs">{entry.due_date ? format(new Date(entry.due_date), 'dd/MM/yy') : '-'}</TableCell>
                    <TableCell className="text-right text-xs">KES {entry.original_amount.toFixed(0)}</TableCell>
                    <TableCell className="text-right text-xs text-green-600">KES {entry.paid_amount.toFixed(0)}</TableCell>
                    <TableCell className="text-right text-xs font-bold">KES {entry.balance.toFixed(0)}</TableCell>
                    <TableCell>{getStatusBadge(entry)}</TableCell>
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
                    <TableCell colSpan={9} className="text-center py-8 text-muted-foreground text-xs uppercase">
                      NO PAYABLES FOUND
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </ScrollArea>
        </CardContent>
      </Card>

      {/* Create Dialog */}
      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="uppercase font-semibold text-sm">CREATE NEW PAYABLE</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label className="text-xs uppercase">SUPPLIER *</Label>
              <Select value={formData.supplier_id} onValueChange={(v) => setFormData({ ...formData, supplier_id: v })}>
                <SelectTrigger className="h-7 text-xs">
                  <SelectValue placeholder="Select supplier" />
                </SelectTrigger>
                <SelectContent>
                  {suppliers.map(s => (
                    <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label className="text-xs uppercase">INVOICE # *</Label>
                <Input
                  value={formData.invoice_number}
                  onChange={(e) => setFormData({ ...formData, invoice_number: e.target.value })}
                  className="h-7 text-xs"
                />
              </div>
              <div>
                <Label className="text-xs uppercase">AMOUNT *</Label>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  value={formData.amount}
                  onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                  className="h-7 text-xs"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label className="text-xs uppercase">INVOICE DATE</Label>
                <Input type="date" value={formData.invoice_date} onChange={(e) => setFormData({ ...formData, invoice_date: e.target.value })} className="h-7 text-xs" />
              </div>
              <div>
                <Label className="text-xs uppercase">DUE DATE</Label>
                <Input type="date" value={formData.due_date} onChange={(e) => setFormData({ ...formData, due_date: e.target.value })} className="h-7 text-xs" />
              </div>
            </div>
            <div>
              <Label className="text-xs uppercase">NOTES</Label>
              <Input
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                className="h-7 text-xs"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreateDialog(false)} className="uppercase text-xs">CANCEL</Button>
            <Button onClick={handleCreateAP} disabled={isSubmitting} className="uppercase text-xs">
              {isSubmitting ? 'CREATING...' : 'CREATE'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Payment Dialog */}
      <Dialog open={showPaymentDialog} onOpenChange={setShowPaymentDialog}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="uppercase font-semibold text-sm">RECORD PAYMENT</DialogTitle>
          </DialogHeader>
          {selectedEntry && (
            <div className="space-y-3">
              <div className="p-2 bg-muted rounded">
                <p className="text-xs"><span className="text-muted-foreground">SUPPLIER:</span> {selectedEntry.supplier_name}</p>
                <p className="text-xs"><span className="text-muted-foreground">INVOICE:</span> {selectedEntry.invoice_number}</p>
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
