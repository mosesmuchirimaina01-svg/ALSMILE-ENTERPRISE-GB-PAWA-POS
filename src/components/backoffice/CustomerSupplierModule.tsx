import React, { useState, useEffect } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Plus, Edit, Trash2, Building2, Users, Phone, Mail, Search } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

interface ContactRecord {
  id: string;
  name: string;
  contact_person: string;
  phone: string;
  email: string;
  address: string;
  is_active: boolean;
  created_at: string;
}

export const CustomerSupplierModule: React.FC = () => {
  const [activeTab, setActiveTab] = useState('suppliers');
  const { toast } = useToast();
  const { selectedCompany } = useAuth();

  // Suppliers state
  const [suppliers, setSuppliers] = useState<ContactRecord[]>([]);
  const [supplierSearch, setSupplierSearch] = useState('');
  const [supplierDialog, setSupplierDialog] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<ContactRecord | null>(null);
  const [supplierForm, setSupplierForm] = useState({ name: '', contact_person: '', phone: '', email: '', address: '' });

  // Customers state
  const [customers, setCustomers] = useState<ContactRecord[]>([]);
  const [customerSearch, setCustomerSearch] = useState('');
  const [customerDialog, setCustomerDialog] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<ContactRecord | null>(null);
  const [customerForm, setCustomerForm] = useState({ name: '', contact_person: '', phone: '', email: '', address: '' });

  useEffect(() => {
    if (selectedCompany?.id) {
      fetchSuppliers();
      fetchCustomers();
    }
  }, [selectedCompany]);

  const fetchSuppliers = async () => {
    if (!selectedCompany?.id) return;
    try {
      const { data, error } = await supabase
        .from('suppliers')
        .select('*')
        .eq('company_id', selectedCompany.id)
        .order('name');
      if (error) throw error;
      setSuppliers(data || []);
    } catch {
      toast({ title: "ERROR", description: "Failed to fetch suppliers", variant: "destructive" });
    }
  };

  const fetchCustomers = async () => {
    if (!selectedCompany?.id) return;
    try {
      const { data, error } = await supabase
        .from('accounts_receivable')
        .select('*')
        .eq('company_id', selectedCompany.id)
        .order('customer_name');
      if (error) throw error;
      // Map to ContactRecord format
      setCustomers((data || []).map(c => ({
        id: c.id,
        name: c.customer_name,
        contact_person: c.customer_name,
        phone: c.customer_phone || '',
        email: '',
        address: '',
        is_active: c.status !== 'closed',
        created_at: c.created_at || '',
      })));
    } catch {
      toast({ title: "ERROR", description: "Failed to fetch customers", variant: "destructive" });
    }
  };

  // Supplier CRUD
  const handleSupplierSubmit = async () => {
    if (!selectedCompany?.id || !supplierForm.name.trim()) {
      toast({ title: "ERROR", description: "Supplier name is required", variant: "destructive" });
      return;
    }
    try {
      if (editingSupplier) {
        const { error } = await supabase.from('suppliers').update(supplierForm).eq('id', editingSupplier.id);
        if (error) throw error;
        toast({ title: "SUCCESS", description: "Supplier updated" });
      } else {
        const { error } = await supabase.from('suppliers').insert({ ...supplierForm, company_id: selectedCompany.id, is_active: true });
        if (error) throw error;
        toast({ title: "SUCCESS", description: "Supplier created" });
      }
      setSupplierDialog(false);
      setEditingSupplier(null);
      setSupplierForm({ name: '', contact_person: '', phone: '', email: '', address: '' });
      fetchSuppliers();
    } catch (error: any) {
      toast({ title: "ERROR", description: error.message, variant: "destructive" });
    }
  };

  const handleSupplierEdit = (s: ContactRecord) => {
    setEditingSupplier(s);
    setSupplierForm({ name: s.name, contact_person: s.contact_person, phone: s.phone, email: s.email, address: s.address });
    setSupplierDialog(true);
  };

  const handleSupplierDelete = async (id: string) => {
    if (!confirm("Deactivate this supplier?")) return;
    try {
      const { error } = await supabase.from('suppliers').update({ is_active: false }).eq('id', id);
      if (error) throw error;
      toast({ title: "SUCCESS", description: "Supplier deactivated" });
      fetchSuppliers();
    } catch (error: any) {
      toast({ title: "ERROR", description: error.message, variant: "destructive" });
    }
  };

  const filteredSuppliers = suppliers.filter(s =>
    s.name.toLowerCase().includes(supplierSearch.toLowerCase()) ||
    s.contact_person?.toLowerCase().includes(supplierSearch.toLowerCase())
  );

  const filteredCustomers = customers.filter(c =>
    c.name.toLowerCase().includes(customerSearch.toLowerCase()) ||
    c.phone?.toLowerCase().includes(customerSearch.toLowerCase())
  );

  const renderContactForm = (form: typeof supplierForm, setForm: (f: typeof supplierForm) => void) => (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <div><Label className="text-xs uppercase">NAME *</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></div>
        <div><Label className="text-xs uppercase">CONTACT PERSON</Label><Input value={form.contact_person} onChange={(e) => setForm({ ...form, contact_person: e.target.value })} /></div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div><Label className="text-xs uppercase">PHONE</Label><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
        <div><Label className="text-xs uppercase">EMAIL</Label><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
      </div>
      <div><Label className="text-xs uppercase">ADDRESS</Label><Input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></div>
    </div>
  );

  const renderContactTable = (
    contacts: ContactRecord[],
    search: string,
    setSearch: (s: string) => void,
    onEdit: (c: ContactRecord) => void,
    onDelete: (id: string) => void,
    onAdd: () => void,
    type: string
  ) => (
    <div className="h-full flex flex-col gap-3">
      <div className="flex items-center justify-between shrink-0">
        <div className="relative">
          <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <Input placeholder={`SEARCH ${type.toUpperCase()}S...`} value={search} onChange={(e) => setSearch(e.target.value)} className="w-48 h-8 text-xs pl-7 uppercase" />
        </div>
        <Button size="sm" onClick={onAdd} className="uppercase text-xs"><Plus className="h-3 w-3 mr-1" /> ADD {type.toUpperCase()}</Button>
      </div>
      <Card className="flex-1 overflow-hidden">
        <CardContent className="p-0 h-full">
          {contacts.length === 0 ? (
            <div className="text-center py-8 text-xs text-muted-foreground uppercase">⚠ NO {type.toUpperCase()}S FOUND. PLEASE CREATE A RECORD.</div>
          ) : (
            <ScrollArea className="h-full">
              <Table>
                <TableHeader className="sticky top-0 bg-background z-10">
                  <TableRow>
                    <TableHead className="text-[10px] uppercase">NAME</TableHead>
                    <TableHead className="text-[10px] uppercase">CONTACT</TableHead>
                    <TableHead className="text-[10px] uppercase">PHONE</TableHead>
                    <TableHead className="text-[10px] uppercase">EMAIL</TableHead>
                    <TableHead className="text-[10px] uppercase">STATUS</TableHead>
                    <TableHead className="text-[10px] uppercase">ACTIONS</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {contacts.map(c => (
                    <TableRow key={c.id}>
                      <TableCell className="text-[10px] font-medium">{c.name}</TableCell>
                      <TableCell className="text-[10px]">{c.contact_person}</TableCell>
                      <TableCell className="text-[10px]">{c.phone}</TableCell>
                      <TableCell className="text-[10px]">{c.email}</TableCell>
                      <TableCell><Badge variant={c.is_active ? 'default' : 'secondary'} className="text-[9px]">{c.is_active ? 'ACTIVE' : 'INACTIVE'}</Badge></TableCell>
                      <TableCell>
                        <div className="flex gap-1">
                          <Button variant="outline" size="sm" className="h-6 text-[10px]" onClick={() => onEdit(c)}><Edit className="h-3 w-3" /></Button>
                          <Button variant="outline" size="sm" className="h-6 text-[10px]" onClick={() => onDelete(c.id)}><Trash2 className="h-3 w-3" /></Button>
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
    </div>
  );

  return (
    <div className="h-full flex flex-col">
      <Tabs value={activeTab} onValueChange={setActiveTab} className="h-full flex flex-col">
        <TabsList className="grid grid-cols-2 w-full max-w-sm shrink-0">
          <TabsTrigger value="suppliers" className="text-[10px] uppercase font-semibold gap-1">
            <Building2 className="h-3 w-3" /> SUPPLIERS
          </TabsTrigger>
          <TabsTrigger value="customers" className="text-[10px] uppercase font-semibold gap-1">
            <Users className="h-3 w-3" /> CUSTOMERS
          </TabsTrigger>
        </TabsList>

        <TabsContent value="suppliers" className="flex-1 overflow-hidden mt-2">
          {renderContactTable(
            filteredSuppliers, supplierSearch, setSupplierSearch,
            handleSupplierEdit, handleSupplierDelete,
            () => { setEditingSupplier(null); setSupplierForm({ name: '', contact_person: '', phone: '', email: '', address: '' }); setSupplierDialog(true); },
            'supplier'
          )}
        </TabsContent>

        <TabsContent value="customers" className="flex-1 overflow-hidden mt-2">
          {renderContactTable(
            filteredCustomers, customerSearch, setCustomerSearch,
            (c) => { setEditingCustomer(c); setCustomerForm({ name: c.name, contact_person: c.contact_person, phone: c.phone, email: c.email, address: c.address }); setCustomerDialog(true); },
            () => {},
            () => { setEditingCustomer(null); setCustomerForm({ name: '', contact_person: '', phone: '', email: '', address: '' }); setCustomerDialog(true); },
            'customer'
          )}
        </TabsContent>
      </Tabs>

      {/* Supplier Dialog */}
      <Dialog open={supplierDialog} onOpenChange={setSupplierDialog}>
        <DialogContent>
          <DialogHeader><DialogTitle className="uppercase text-sm">{editingSupplier ? 'EDIT SUPPLIER' : 'ADD SUPPLIER'}</DialogTitle></DialogHeader>
          {renderContactForm(supplierForm, setSupplierForm)}
          <DialogFooter>
            <Button variant="outline" onClick={() => setSupplierDialog(false)}>CANCEL</Button>
            <Button onClick={handleSupplierSubmit}>{editingSupplier ? 'UPDATE' : 'CREATE'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Customer Dialog */}
      <Dialog open={customerDialog} onOpenChange={setCustomerDialog}>
        <DialogContent>
          <DialogHeader><DialogTitle className="uppercase text-sm">{editingCustomer ? 'EDIT CUSTOMER' : 'ADD CUSTOMER'}</DialogTitle></DialogHeader>
          {renderContactForm(customerForm, setCustomerForm)}
          <DialogFooter>
            <Button variant="outline" onClick={() => setCustomerDialog(false)}>CANCEL</Button>
            <Button onClick={async () => {
              toast({ title: "INFO", description: "Customer management uses Accounts Receivable. Add customers through sales." });
              setCustomerDialog(false);
            }}>SAVE</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default CustomerSupplierModule;
