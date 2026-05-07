import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Plus, Search, Eye, Check, X, FileInput, Trash2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

interface PO {
  id: string; order_number: string; supplier_id: string; status: string;
  total_amount: number; order_date: string; expected_delivery: string | null;
  notes: string | null; subtotal: number; tax_amount: number; discount_amount: number;
  supplier?: { name: string };
}

interface POItem {
  id?: string; product_name: string; product_code: string; quantity: number;
  unit_price: number; discount: number; tax: number; total_price: number;
  product_id?: string | null;
}

export const PurchaseOrderManagement: React.FC = () => {
  const [orders, setOrders] = useState<PO[]>([]);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [showCreate, setShowCreate] = useState(false);
  const [showReceive, setShowReceive] = useState<PO | null>(null);
  const [receiveItems, setReceiveItems] = useState<any[]>([]);
  const [form, setForm] = useState({ supplier_id: '', expected_delivery: '', notes: '' });
  const [items, setItems] = useState<POItem[]>([{ product_name: '', product_code: '', quantity: 1, unit_price: 0, discount: 0, tax: 0, total_price: 0 }]);
  const { toast } = useToast();
  const { selectedCompany, profile } = useAuth();

  useEffect(() => {
    if (selectedCompany?.id) { fetchOrders(); fetchSuppliers(); fetchProducts(); }
  }, [selectedCompany]);

  const fetchOrders = async () => {
    const { data } = await supabase
      .from('purchase_orders')
      .select('*, supplier:suppliers(name)')
      .eq('company_id', selectedCompany!.id)
      .order('order_date', { ascending: false });
    setOrders((data || []) as any);
  };

  const fetchSuppliers = async () => {
    const { data } = await supabase.from('suppliers').select('id, name').eq('company_id', selectedCompany!.id).eq('is_active', true).order('name');
    setSuppliers(data || []);
  };

  const fetchProducts = async () => {
    const { data } = await supabase.from('products').select('id, name, code, cost_price').eq('company_id', selectedCompany!.id).eq('is_active', true).order('name');
    setProducts(data || []);
  };

  const calcItemTotal = (item: POItem) => {
    const subtotal = item.quantity * item.unit_price;
    return subtotal - item.discount + item.tax;
  };

  const updateItem = (idx: number, field: string, value: any) => {
    const newItems = [...items];
    (newItems[idx] as any)[field] = value;
    if (field === 'product_id' && value) {
      const prod = products.find(p => p.id === value);
      if (prod) {
        newItems[idx].product_name = prod.name;
        newItems[idx].product_code = prod.code || '';
        newItems[idx].unit_price = prod.cost_price || 0;
      }
    }
    newItems[idx].total_price = calcItemTotal(newItems[idx]);
    setItems(newItems);
  };

  const addItem = () => setItems([...items, { product_name: '', product_code: '', quantity: 1, unit_price: 0, discount: 0, tax: 0, total_price: 0 }]);
  const removeItem = (idx: number) => { if (items.length > 1) setItems(items.filter((_, i) => i !== idx)); };

  const grandTotal = items.reduce((s, i) => s + i.total_price, 0);

  const handleCreate = async () => {
    if (!form.supplier_id) { toast({ title: 'ERROR', description: 'Select a supplier', variant: 'destructive' }); return; }
    if (items.some(i => !i.product_name || i.quantity <= 0)) { toast({ title: 'ERROR', description: 'Fill all item details', variant: 'destructive' }); return; }

    try {
      const { data: po, error } = await supabase.from('purchase_orders').insert({
        supplier_id: form.supplier_id,
        company_id: selectedCompany!.id,
        status: 'draft',
        total_amount: grandTotal,
        subtotal: items.reduce((s, i) => s + i.quantity * i.unit_price, 0),
        tax_amount: items.reduce((s, i) => s + i.tax, 0),
        discount_amount: items.reduce((s, i) => s + i.discount, 0),
        expected_delivery: form.expected_delivery || null,
        notes: form.notes || null,
        created_by: profile?.id || null,
      }).select().single();
      if (error) throw error;

      const poItems = items.map(i => ({
        purchase_order_id: po.id,
        product_name: i.product_name,
        product_code: i.product_code,
        quantity: i.quantity,
        unit_price: i.unit_price,
        discount: i.discount,
        tax: i.tax,
        total_price: i.total_price,
        product_id: (i as any).product_id || null,
        company_id: selectedCompany!.id,
      }));
      const { error: itemErr } = await supabase.from('purchase_order_items').insert(poItems);
      if (itemErr) throw itemErr;

      toast({ title: 'SUCCESS', description: `PO ${po.order_number} created` });
      setShowCreate(false);
      resetCreateForm();
      fetchOrders();
    } catch (e: any) {
      toast({ title: 'ERROR', description: e.message, variant: 'destructive' });
    }
  };

  const resetCreateForm = () => {
    setForm({ supplier_id: '', expected_delivery: '', notes: '' });
    setItems([{ product_name: '', product_code: '', quantity: 1, unit_price: 0, discount: 0, tax: 0, total_price: 0 }]);
  };

  const handleApprove = async (po: PO) => {
    const { error } = await supabase.from('purchase_orders').update({ status: 'approved' }).eq('id', po.id);
    if (error) toast({ title: 'ERROR', description: error.message, variant: 'destructive' });
    else { toast({ title: 'SUCCESS', description: `PO ${po.order_number} approved` }); fetchOrders(); }
  };

  const handleCancel = async (po: PO) => {
    if (!confirm('Cancel this PO?')) return;
    const { error } = await supabase.from('purchase_orders').update({ status: 'cancelled' }).eq('id', po.id);
    if (error) toast({ title: 'ERROR', description: error.message, variant: 'destructive' });
    else { toast({ title: 'SUCCESS', description: 'PO cancelled' }); fetchOrders(); }
  };

  const openReceive = async (po: PO) => {
    const { data } = await supabase.from('purchase_order_items').select('*').eq('purchase_order_id', po.id);
    setReceiveItems((data || []).map(i => ({ ...i, receive_qty: i.quantity - (i.received_quantity || 0) })));
    setShowReceive(po);
  };

  const handleReceiveStock = async () => {
    if (!showReceive) return;
    try {
      for (const item of receiveItems) {
        if (item.receive_qty <= 0) continue;
        // Update received quantity
        await supabase.from('purchase_order_items').update({ received_quantity: (item.received_quantity || 0) + item.receive_qty }).eq('id', item.id);
        // Update product stock
        if (item.product_id) {
          const { data: prod } = await supabase.from('products').select('stock_quantity, cost_price').eq('id', item.product_id).single();
          if (prod) {
            const newQty = (prod.stock_quantity || 0) + item.receive_qty;
            // Weighted average cost
            const oldTotal = (prod.stock_quantity || 0) * (prod.cost_price || 0);
            const newTotal = item.receive_qty * item.unit_price;
            const avgCost = newQty > 0 ? (oldTotal + newTotal) / newQty : item.unit_price;
            await supabase.from('products').update({ stock_quantity: newQty, cost_price: Math.round(avgCost * 100) / 100 }).eq('id', item.product_id);
          }
        }
        // Record in supplier ledger
        await supabase.from('supplier_ledger').insert({
          supplier_id: showReceive.supplier_id,
          entry_date: new Date().toISOString().split('T')[0],
          reference: showReceive.order_number,
          description: `Stock received: ${item.product_name} x${item.receive_qty}`,
          debit_amount: item.receive_qty * item.unit_price,
          credit_amount: 0,
          balance: 0,
          reference_type: 'grn',
          reference_id: showReceive.id,
          company_id: selectedCompany!.id,
        });
      }
      // Update PO status
      const allReceived = receiveItems.every(i => (i.received_quantity || 0) + i.receive_qty >= i.quantity);
      await supabase.from('purchase_orders').update({ status: allReceived ? 'received' : 'partial' }).eq('id', showReceive.id);

      // Create Accounts Payable entry for received goods (GRN = invoice)
      const totalReceived = receiveItems.reduce((sum, i) => sum + (i.receive_qty > 0 ? i.receive_qty * i.unit_price : 0), 0);
      if (totalReceived > 0) {
        const grnNumber = `GRN-${showReceive.order_number}`;
        await supabase.from('accounts_payable').insert({
          company_id: selectedCompany!.id,
          supplier_id: showReceive.supplier_id,
          invoice_number: grnNumber,
          invoice_date: new Date().toISOString().split('T')[0],
          due_date: null,
          original_amount: totalReceived,
          paid_amount: 0,
          balance: totalReceived,
          status: 'pending',
          payment_terms: null,
          notes: `Auto-created from PO ${showReceive.order_number} stock receipt`,
        });
      }

      toast({ title: 'SUCCESS', description: 'Stock received, inventory updated & payable created' });
      setShowReceive(null);
      fetchOrders();
    } catch (e: any) {
      toast({ title: 'ERROR', description: e.message, variant: 'destructive' });
    }
  };

  const filtered = orders.filter(o => {
    const matchSearch = o.order_number.toLowerCase().includes(search.toLowerCase()) ||
      (o.supplier as any)?.name?.toLowerCase().includes(search.toLowerCase());
    const matchStatus = statusFilter === 'all' || o.status === statusFilter;
    return matchSearch && matchStatus;
  });

  const statusColor = (s: string) => {
    switch (s) { case 'draft': return 'secondary'; case 'approved': return 'default'; case 'received': return 'default'; case 'cancelled': return 'destructive'; default: return 'secondary'; }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex gap-2">
          <div className="relative">
            <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <Input placeholder="SEARCH ORDERS..." value={search} onChange={e => setSearch(e.target.value)} className="w-48 h-8 text-xs pl-7 uppercase" />
          </div>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-32 h-8 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">ALL STATUS</SelectItem>
              <SelectItem value="draft">DRAFT</SelectItem>
              <SelectItem value="approved">APPROVED</SelectItem>
              <SelectItem value="received">RECEIVED</SelectItem>
              <SelectItem value="cancelled">CANCELLED</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <Button size="sm" onClick={() => { resetCreateForm(); setShowCreate(true); }} className="uppercase text-xs">
          <Plus className="h-3 w-3 mr-1" /> NEW PO
        </Button>
      </div>

      <Card>
        <CardContent className="p-0">
          <ScrollArea className="max-h-[55vh]">
            <Table>
              <TableHeader className="sticky top-0 bg-background z-10">
                <TableRow>
                  <TableHead>PO #</TableHead><TableHead>SUPPLIER</TableHead><TableHead>DATE</TableHead>
                  <TableHead>DELIVERY</TableHead><TableHead className="text-right">AMOUNT</TableHead>
                  <TableHead>STATUS</TableHead><TableHead>ACTIONS</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.length === 0 ? (
                  <TableRow><TableCell colSpan={7} className="text-center text-xs text-muted-foreground py-6">No purchase orders</TableCell></TableRow>
                ) : filtered.map(o => (
                  <TableRow key={o.id}>
                    <TableCell className="text-xs font-mono">{o.order_number}</TableCell>
                    <TableCell className="text-xs">{(o.supplier as any)?.name || '-'}</TableCell>
                    <TableCell className="text-xs">{new Date(o.order_date).toLocaleDateString()}</TableCell>
                    <TableCell className="text-xs">{o.expected_delivery ? new Date(o.expected_delivery).toLocaleDateString() : '-'}</TableCell>
                    <TableCell className="text-xs text-right font-medium">{(o.total_amount || 0).toLocaleString()}</TableCell>
                    <TableCell><Badge variant={statusColor(o.status) as any} className="text-[9px] uppercase">{o.status}</Badge></TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        {o.status === 'draft' && <Button variant="outline" size="sm" className="h-6 px-2 text-[10px]" onClick={() => handleApprove(o)}><Check className="h-3 w-3" /></Button>}
                        {(o.status === 'approved' || o.status === 'partial') && <Button variant="outline" size="sm" className="h-6 px-2 text-[10px]" onClick={() => openReceive(o)}><FileInput className="h-3 w-3" /></Button>}
                        {o.status === 'draft' && <Button variant="outline" size="sm" className="h-6 px-2 text-[10px]" onClick={() => handleCancel(o)}><X className="h-3 w-3" /></Button>}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </ScrollArea>
        </CardContent>
      </Card>

      {/* Create PO Dialog */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="max-w-3xl max-h-[85vh] overflow-auto">
          <DialogHeader><DialogTitle className="uppercase text-sm">CREATE PURCHASE ORDER</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label className="text-xs uppercase">Supplier *</Label>
                <Select value={form.supplier_id} onValueChange={v => setForm({ ...form, supplier_id: v })}>
                  <SelectTrigger className="h-9"><SelectValue placeholder="Select supplier" /></SelectTrigger>
                  <SelectContent>{suppliers.map(s => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div><Label className="text-xs uppercase">Expected Delivery</Label><Input type="date" value={form.expected_delivery} onChange={e => setForm({ ...form, expected_delivery: e.target.value })} /></div>
              <div><Label className="text-xs uppercase">Notes</Label><Input value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} /></div>
            </div>

            <div className="border rounded p-2">
              <div className="flex justify-between items-center mb-2">
                <Label className="text-xs uppercase font-bold">Order Items</Label>
                <Button size="sm" variant="outline" onClick={addItem} className="text-[10px] h-6"><Plus className="h-3 w-3 mr-1" />ADD</Button>
              </div>
              <ScrollArea className="max-h-[35vh]">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-[200px]">PRODUCT</TableHead><TableHead>QTY</TableHead><TableHead>PRICE</TableHead>
                      <TableHead>DISC</TableHead><TableHead>TAX</TableHead><TableHead className="text-right">TOTAL</TableHead><TableHead></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {items.map((item, idx) => (
                      <TableRow key={idx}>
                        <TableCell>
                          <Select value={(item as any).product_id || ''} onValueChange={v => updateItem(idx, 'product_id', v)}>
                            <SelectTrigger className="h-7 text-[10px]"><SelectValue placeholder="Select product" /></SelectTrigger>
                            <SelectContent>{products.map(p => <SelectItem key={p.id} value={p.id}>{p.code} - {p.name}</SelectItem>)}</SelectContent>
                          </Select>
                        </TableCell>
                        <TableCell><Input type="number" value={item.quantity} onChange={e => updateItem(idx, 'quantity', +e.target.value)} className="h-7 w-16 text-xs" /></TableCell>
                        <TableCell><Input type="number" value={item.unit_price} onChange={e => updateItem(idx, 'unit_price', +e.target.value)} className="h-7 w-20 text-xs" /></TableCell>
                        <TableCell><Input type="number" value={item.discount} onChange={e => updateItem(idx, 'discount', +e.target.value)} className="h-7 w-16 text-xs" /></TableCell>
                        <TableCell><Input type="number" value={item.tax} onChange={e => updateItem(idx, 'tax', +e.target.value)} className="h-7 w-16 text-xs" /></TableCell>
                        <TableCell className="text-right text-xs font-medium">{item.total_price.toLocaleString()}</TableCell>
                        <TableCell><Button variant="ghost" size="sm" className="h-6 px-1" onClick={() => removeItem(idx)}><Trash2 className="h-3 w-3" /></Button></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </ScrollArea>
              <div className="flex justify-end mt-2 text-sm font-bold uppercase">Grand Total: {grandTotal.toLocaleString()}</div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreate(false)} className="uppercase text-xs">Cancel</Button>
            <Button onClick={handleCreate} className="uppercase text-xs">Create PO</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Receive Stock Dialog */}
      <Dialog open={!!showReceive} onOpenChange={() => setShowReceive(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader><DialogTitle className="uppercase text-sm">RECEIVE STOCK - {showReceive?.order_number}</DialogTitle></DialogHeader>
          <ScrollArea className="max-h-[50vh]">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>PRODUCT</TableHead><TableHead>ORDERED</TableHead><TableHead>RECEIVED</TableHead><TableHead>RECEIVE NOW</TableHead><TableHead>PRICE</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {receiveItems.map((item, idx) => (
                  <TableRow key={item.id}>
                    <TableCell className="text-xs">{item.product_name}</TableCell>
                    <TableCell className="text-xs">{item.quantity}</TableCell>
                    <TableCell className="text-xs">{item.received_quantity || 0}</TableCell>
                    <TableCell>
                      <Input type="number" value={item.receive_qty} min={0} max={item.quantity - (item.received_quantity || 0)}
                        onChange={e => { const n = [...receiveItems]; n[idx].receive_qty = +e.target.value; setReceiveItems(n); }}
                        className="h-7 w-16 text-xs" />
                    </TableCell>
                    <TableCell className="text-xs">{(item.unit_price || 0).toLocaleString()}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </ScrollArea>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowReceive(null)} className="uppercase text-xs">Cancel</Button>
            <Button onClick={handleReceiveStock} className="uppercase text-xs">Confirm Receipt</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
