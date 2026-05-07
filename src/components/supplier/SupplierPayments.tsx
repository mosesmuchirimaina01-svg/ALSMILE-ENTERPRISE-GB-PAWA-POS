import React, { useState, useEffect } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Plus, Search } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

export const SupplierPayments: React.FC = () => {
  const [payments, setPayments] = useState<any[]>([]);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [showDialog, setShowDialog] = useState(false);
  const [form, setForm] = useState({ supplier_id: '', amount: '', payment_method: 'cash', reference_number: '', notes: '', payment_date: new Date().toISOString().split('T')[0] });
  const { toast } = useToast();
  const { selectedCompany, profile } = useAuth();

  useEffect(() => {
    if (selectedCompany?.id) { fetchPayments(); fetchSuppliers(); }
  }, [selectedCompany]);

  const fetchPayments = async () => {
    const { data } = await supabase
      .from('supplier_payments')
      .select('*, supplier:suppliers(name)')
      .eq('company_id', selectedCompany!.id)
      .order('payment_date', { ascending: false });
    setPayments(data || []);
  };

  const fetchSuppliers = async () => {
    const { data } = await supabase.from('suppliers').select('id, name').eq('company_id', selectedCompany!.id).eq('is_active', true).order('name');
    setSuppliers(data || []);
  };

  const handleSubmit = async () => {
    if (!form.supplier_id || !form.amount || parseFloat(form.amount) <= 0) {
      toast({ title: 'ERROR', description: 'Select supplier and enter amount', variant: 'destructive' }); return;
    }
    try {
      const amount = parseFloat(form.amount);
      const { error } = await supabase.from('supplier_payments').insert({
        supplier_id: form.supplier_id,
        amount,
        payment_method: form.payment_method,
        reference_number: form.reference_number || null,
        notes: form.notes || null,
        payment_date: form.payment_date,
        paid_by: profile?.id || null,
        company_id: selectedCompany!.id,
      });
      if (error) throw error;

      // Record in supplier ledger
      const supplier = suppliers.find(s => s.id === form.supplier_id);
      await supabase.from('supplier_ledger').insert({
        supplier_id: form.supplier_id,
        entry_date: form.payment_date,
        reference: form.reference_number || 'PMT',
        description: `Payment via ${form.payment_method}`,
        debit_amount: 0,
        credit_amount: amount,
        balance: 0,
        reference_type: 'payment',
        company_id: selectedCompany!.id,
      });

      toast({ title: 'SUCCESS', description: 'Payment recorded' });
      setShowDialog(false);
      setForm({ supplier_id: '', amount: '', payment_method: 'cash', reference_number: '', notes: '', payment_date: new Date().toISOString().split('T')[0] });
      fetchPayments();
    } catch (e: any) {
      toast({ title: 'ERROR', description: e.message, variant: 'destructive' });
    }
  };

  const totalPaid = payments.reduce((s, p) => s + (p.amount || 0), 0);
  const filtered = payments.filter(p =>
    (p.supplier as any)?.name?.toLowerCase().includes(search.toLowerCase()) ||
    p.reference_number?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="relative">
          <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <Input placeholder="SEARCH PAYMENTS..." value={search} onChange={e => setSearch(e.target.value)} className="w-48 h-8 text-xs pl-7 uppercase" />
        </div>
        <Button size="sm" onClick={() => setShowDialog(true)} className="uppercase text-xs">
          <Plus className="h-3 w-3 mr-1" /> RECORD PAYMENT
        </Button>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <Card><CardContent className="p-3"><p className="text-[10px] uppercase text-muted-foreground">Total Payments</p><p className="text-xl font-bold">{payments.length}</p></CardContent></Card>
        <Card><CardContent className="p-3"><p className="text-[10px] uppercase text-muted-foreground">Total Amount Paid</p><p className="text-xl font-bold text-green-600">{totalPaid.toLocaleString()}</p></CardContent></Card>
        <Card><CardContent className="p-3"><p className="text-[10px] uppercase text-muted-foreground">This Month</p><p className="text-xl font-bold">{payments.filter(p => new Date(p.payment_date).getMonth() === new Date().getMonth()).reduce((s, p) => s + (p.amount || 0), 0).toLocaleString()}</p></CardContent></Card>
      </div>

      <Card>
        <CardContent className="p-0">
          <ScrollArea className="max-h-[50vh]">
            <Table>
              <TableHeader className="sticky top-0 bg-background z-10">
                <TableRow>
                  <TableHead>DATE</TableHead><TableHead>SUPPLIER</TableHead><TableHead>METHOD</TableHead>
                  <TableHead className="text-right">AMOUNT</TableHead><TableHead>REFERENCE</TableHead><TableHead>NOTES</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.length === 0 ? (
                  <TableRow><TableCell colSpan={6} className="text-center text-xs text-muted-foreground py-6">No payments recorded</TableCell></TableRow>
                ) : filtered.map(p => (
                  <TableRow key={p.id}>
                    <TableCell className="text-xs">{new Date(p.payment_date).toLocaleDateString()}</TableCell>
                    <TableCell className="text-xs font-medium">{(p.supplier as any)?.name || '-'}</TableCell>
                    <TableCell className="text-xs uppercase">{p.payment_method}</TableCell>
                    <TableCell className="text-xs text-right font-medium">{(p.amount || 0).toLocaleString()}</TableCell>
                    <TableCell className="text-xs font-mono">{p.reference_number || '-'}</TableCell>
                    <TableCell className="text-xs">{p.notes || '-'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </ScrollArea>
        </CardContent>
      </Card>

      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent>
          <DialogHeader><DialogTitle className="uppercase text-sm">RECORD SUPPLIER PAYMENT</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div>
              <Label className="text-xs uppercase">Supplier *</Label>
              <Select value={form.supplier_id} onValueChange={v => setForm({ ...form, supplier_id: v })}>
                <SelectTrigger><SelectValue placeholder="Select supplier" /></SelectTrigger>
                <SelectContent>{suppliers.map(s => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label className="text-xs uppercase">Amount *</Label><Input type="number" value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })} /></div>
              <div><Label className="text-xs uppercase">Payment Date</Label><Input type="date" value={form.payment_date} onChange={e => setForm({ ...form, payment_date: e.target.value })} /></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs uppercase">Payment Method</Label>
                <Select value={form.payment_method} onValueChange={v => setForm({ ...form, payment_method: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="cash">Cash</SelectItem>
                    <SelectItem value="mpesa">M-Pesa</SelectItem>
                    <SelectItem value="bank_transfer">Bank Transfer</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div><Label className="text-xs uppercase">Reference #</Label><Input value={form.reference_number} onChange={e => setForm({ ...form, reference_number: e.target.value })} /></div>
            </div>
            <div><Label className="text-xs uppercase">Notes</Label><Textarea value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} rows={2} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDialog(false)} className="uppercase text-xs">Cancel</Button>
            <Button onClick={handleSubmit} className="uppercase text-xs">Record Payment</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
