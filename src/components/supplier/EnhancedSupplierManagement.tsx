import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Plus, Edit, Trash2, Search, Eye, Building2, Phone, Mail } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { SupplierProfile } from './SupplierProfile';

interface Supplier {
  id: string;
  name: string;
  contact_person: string;
  phone: string;
  email: string;
  address: string;
  tax_pin: string | null;
  payment_terms: string;
  opening_balance: number;
  notes: string | null;
  is_active: boolean;
  created_at: string;
}

export const EnhancedSupplierManagement: React.FC = () => {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [search, setSearch] = useState('');
  const [showDialog, setShowDialog] = useState(false);
  const [editing, setEditing] = useState<Supplier | null>(null);
  const [viewingSupplier, setViewingSupplier] = useState<Supplier | null>(null);
  const [form, setForm] = useState({
    name: '', contact_person: '', phone: '', email: '', address: '',
    tax_pin: '', payment_terms: 'cash', opening_balance: '0', notes: ''
  });
  const { toast } = useToast();
  const { selectedCompany } = useAuth();

  useEffect(() => {
    if (selectedCompany?.id) fetchSuppliers();
  }, [selectedCompany]);

  const fetchSuppliers = async () => {
    if (!selectedCompany?.id) return;
    const { data, error } = await supabase
      .from('suppliers')
      .select('*')
      .eq('company_id', selectedCompany.id)
      .order('name');
    if (error) { toast({ title: 'ERROR', description: error.message, variant: 'destructive' }); return; }
    setSuppliers(data || []);
  };

  const handleSubmit = async () => {
    if (!selectedCompany?.id || !form.name.trim()) {
      toast({ title: 'ERROR', description: 'Supplier name is required', variant: 'destructive' });
      return;
    }
    const payload = {
      name: form.name, contact_person: form.contact_person, phone: form.phone,
      email: form.email, address: form.address, tax_pin: form.tax_pin || null,
      payment_terms: form.payment_terms, opening_balance: parseFloat(form.opening_balance) || 0,
      notes: form.notes || null
    };
    try {
      if (editing) {
        const { error } = await supabase.from('suppliers').update(payload).eq('id', editing.id);
        if (error) throw error;
        toast({ title: 'SUCCESS', description: 'Supplier updated' });
      } else {
        const { error } = await supabase.from('suppliers').insert({ ...payload, company_id: selectedCompany.id, is_active: true });
        if (error) throw error;
        toast({ title: 'SUCCESS', description: 'Supplier created' });
      }
      resetForm();
      fetchSuppliers();
    } catch (e: any) {
      toast({ title: 'ERROR', description: e.message, variant: 'destructive' });
    }
  };

  const handleEdit = (s: Supplier) => {
    setEditing(s);
    setForm({
      name: s.name, contact_person: s.contact_person, phone: s.phone,
      email: s.email || '', address: s.address || '', tax_pin: s.tax_pin || '',
      payment_terms: s.payment_terms || 'cash', opening_balance: String(s.opening_balance || 0),
      notes: s.notes || ''
    });
    setShowDialog(true);
  };

  const handleDeactivate = async (id: string) => {
    if (!confirm('Deactivate this supplier?')) return;
    const { error } = await supabase.from('suppliers').update({ is_active: false }).eq('id', id);
    if (error) toast({ title: 'ERROR', description: error.message, variant: 'destructive' });
    else { toast({ title: 'SUCCESS', description: 'Supplier deactivated' }); fetchSuppliers(); }
  };

  const resetForm = () => {
    setShowDialog(false); setEditing(null);
    setForm({ name: '', contact_person: '', phone: '', email: '', address: '', tax_pin: '', payment_terms: 'cash', opening_balance: '0', notes: '' });
  };

  const filtered = suppliers.filter(s =>
    s.name.toLowerCase().includes(search.toLowerCase()) ||
    s.contact_person?.toLowerCase().includes(search.toLowerCase()) ||
    s.phone?.includes(search)
  );

  if (viewingSupplier) {
    return <SupplierProfile supplier={viewingSupplier} onBack={() => setViewingSupplier(null)} />;
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="relative">
          <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <Input placeholder="SEARCH SUPPLIERS..." value={search} onChange={e => setSearch(e.target.value)} className="w-56 h-8 text-xs pl-7 uppercase" />
        </div>
        <Button size="sm" onClick={() => { resetForm(); setShowDialog(true); }} className="uppercase text-xs">
          <Plus className="h-3 w-3 mr-1" /> ADD SUPPLIER
        </Button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-3 gap-3">
        <Card><CardContent className="p-3"><p className="text-[10px] uppercase text-muted-foreground">Total Suppliers</p><p className="text-xl font-bold">{suppliers.length}</p></CardContent></Card>
        <Card><CardContent className="p-3"><p className="text-[10px] uppercase text-muted-foreground">Active</p><p className="text-xl font-bold text-green-600">{suppliers.filter(s => s.is_active).length}</p></CardContent></Card>
        <Card><CardContent className="p-3"><p className="text-[10px] uppercase text-muted-foreground">Inactive</p><p className="text-xl font-bold text-destructive">{suppliers.filter(s => !s.is_active).length}</p></CardContent></Card>
      </div>

      <Card>
        <CardContent className="p-0">
          {filtered.length === 0 ? (
            <div className="text-center py-8 text-xs text-muted-foreground uppercase">No suppliers found</div>
          ) : (
            <ScrollArea className="max-h-[50vh]">
              <Table>
                <TableHeader className="sticky top-0 bg-background z-10">
                  <TableRow>
                    <TableHead>NAME</TableHead>
                    <TableHead>CONTACT</TableHead>
                    <TableHead>PHONE</TableHead>
                    <TableHead>TERMS</TableHead>
                    <TableHead>OPENING BAL</TableHead>
                    <TableHead>STATUS</TableHead>
                    <TableHead>ACTIONS</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map(s => (
                    <TableRow key={s.id}>
                      <TableCell className="font-medium text-xs">{s.name}</TableCell>
                      <TableCell className="text-xs">{s.contact_person}</TableCell>
                      <TableCell className="text-xs">{s.phone}</TableCell>
                      <TableCell className="text-xs uppercase">{s.payment_terms || 'cash'}</TableCell>
                      <TableCell className="text-xs">{(s.opening_balance || 0).toLocaleString()}</TableCell>
                      <TableCell><Badge variant={s.is_active ? 'default' : 'secondary'} className="text-[9px]">{s.is_active ? 'ACTIVE' : 'INACTIVE'}</Badge></TableCell>
                      <TableCell>
                        <div className="flex gap-1">
                          <Button variant="outline" size="sm" className="h-6 px-2" onClick={() => setViewingSupplier(s)}><Eye className="h-3 w-3" /></Button>
                          <Button variant="outline" size="sm" className="h-6 px-2" onClick={() => handleEdit(s)}><Edit className="h-3 w-3" /></Button>
                          <Button variant="outline" size="sm" className="h-6 px-2" onClick={() => handleDeactivate(s.id)}><Trash2 className="h-3 w-3" /></Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </ScrollArea>
          )}
        </CardContent>
      </Card>

      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle className="uppercase text-sm">{editing ? 'EDIT SUPPLIER' : 'ADD SUPPLIER'}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div><Label className="text-xs uppercase">Name *</Label><Input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></div>
              <div><Label className="text-xs uppercase">Contact Person</Label><Input value={form.contact_person} onChange={e => setForm({ ...form, contact_person: e.target.value })} /></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label className="text-xs uppercase">Phone</Label><Input value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} /></div>
              <div><Label className="text-xs uppercase">Email</Label><Input type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} /></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label className="text-xs uppercase">Tax PIN</Label><Input value={form.tax_pin} onChange={e => setForm({ ...form, tax_pin: e.target.value })} /></div>
              <div>
                <Label className="text-xs uppercase">Payment Terms</Label>
                <Select value={form.payment_terms} onValueChange={v => setForm({ ...form, payment_terms: v })}>
                  <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="cash">Cash</SelectItem>
                    <SelectItem value="credit">Credit</SelectItem>
                    <SelectItem value="7_days">7 Days</SelectItem>
                    <SelectItem value="14_days">14 Days</SelectItem>
                    <SelectItem value="30_days">30 Days</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label className="text-xs uppercase">Opening Balance</Label><Input type="number" value={form.opening_balance} onChange={e => setForm({ ...form, opening_balance: e.target.value })} /></div>
              <div><Label className="text-xs uppercase">Address</Label><Input value={form.address} onChange={e => setForm({ ...form, address: e.target.value })} /></div>
            </div>
            <div><Label className="text-xs uppercase">Notes</Label><Textarea value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} rows={2} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={resetForm} className="uppercase text-xs">Cancel</Button>
            <Button onClick={handleSubmit} className="uppercase text-xs">{editing ? 'Update' : 'Create'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
