import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { ArrowLeft, Building2, Phone, Mail, MapPin, FileText } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

interface Props {
  supplier: {
    id: string; name: string; contact_person: string; phone: string;
    email: string; address: string; tax_pin?: string | null;
    payment_terms?: string; opening_balance?: number; notes?: string | null;
    is_active: boolean; created_at: string;
  };
  onBack: () => void;
}

export const SupplierProfile: React.FC<Props> = ({ supplier, onBack }) => {
  const { selectedCompany } = useAuth();
  const [purchases, setPurchases] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [ledger, setLedger] = useState<any[]>([]);
  const [totalPurchases, setTotalPurchases] = useState(0);
  const [totalPayments, setTotalPayments] = useState(0);

  useEffect(() => {
    if (selectedCompany?.id) {
      fetchPurchases();
      fetchPayments();
      fetchLedger();
    }
  }, [selectedCompany, supplier.id]);

  const fetchPurchases = async () => {
    const { data } = await supabase
      .from('purchase_orders')
      .select('*')
      .eq('company_id', selectedCompany!.id)
      .eq('supplier_id', supplier.id)
      .order('order_date', { ascending: false })
      .limit(20);
    setPurchases(data || []);
    setTotalPurchases((data || []).reduce((s, p) => s + (p.total_amount || 0), 0));
  };

  const fetchPayments = async () => {
    const { data } = await supabase
      .from('supplier_payments')
      .select('*')
      .eq('company_id', selectedCompany!.id)
      .eq('supplier_id', supplier.id)
      .order('payment_date', { ascending: false })
      .limit(20);
    setPayments(data || []);
    setTotalPayments((data || []).reduce((s, p) => s + (p.amount || 0), 0));
  };

  const fetchLedger = async () => {
    const { data } = await supabase
      .from('supplier_ledger')
      .select('*')
      .eq('company_id', selectedCompany!.id)
      .eq('supplier_id', supplier.id)
      .order('entry_date', { ascending: false })
      .limit(50);
    setLedger(data || []);
  };

  const outstanding = totalPurchases - totalPayments + (supplier.opening_balance || 0);

  return (
    <div className="space-y-3">
      <Button variant="outline" size="sm" onClick={onBack} className="text-xs uppercase">
        <ArrowLeft className="h-3 w-3 mr-1" /> Back to Suppliers
      </Button>

      {/* Supplier Info */}
      <Card>
        <CardContent className="p-4">
          <div className="flex items-start justify-between">
            <div>
              <h2 className="text-lg font-bold uppercase">{supplier.name}</h2>
              <div className="flex flex-wrap gap-4 mt-2 text-xs text-muted-foreground">
                {supplier.contact_person && <span className="flex items-center gap-1"><Building2 className="h-3 w-3" />{supplier.contact_person}</span>}
                {supplier.phone && <span className="flex items-center gap-1"><Phone className="h-3 w-3" />{supplier.phone}</span>}
                {supplier.email && <span className="flex items-center gap-1"><Mail className="h-3 w-3" />{supplier.email}</span>}
                {supplier.address && <span className="flex items-center gap-1"><MapPin className="h-3 w-3" />{supplier.address}</span>}
              </div>
              {supplier.tax_pin && <p className="text-xs mt-1">Tax PIN: {supplier.tax_pin}</p>}
              {supplier.payment_terms && <Badge className="mt-1 text-[9px] uppercase">{supplier.payment_terms}</Badge>}
            </div>
            <Badge variant={supplier.is_active ? 'default' : 'secondary'}>{supplier.is_active ? 'ACTIVE' : 'INACTIVE'}</Badge>
          </div>
        </CardContent>
      </Card>

      {/* Summary Cards */}
      <div className="grid grid-cols-4 gap-3">
        <Card><CardContent className="p-3"><p className="text-[10px] uppercase text-muted-foreground">Total Purchases</p><p className="text-lg font-bold">{totalPurchases.toLocaleString()}</p></CardContent></Card>
        <Card><CardContent className="p-3"><p className="text-[10px] uppercase text-muted-foreground">Total Payments</p><p className="text-lg font-bold text-green-600">{totalPayments.toLocaleString()}</p></CardContent></Card>
        <Card><CardContent className="p-3"><p className="text-[10px] uppercase text-muted-foreground">Opening Balance</p><p className="text-lg font-bold">{(supplier.opening_balance || 0).toLocaleString()}</p></CardContent></Card>
        <Card><CardContent className="p-3"><p className="text-[10px] uppercase text-muted-foreground">Outstanding</p><p className="text-lg font-bold text-destructive">{outstanding.toLocaleString()}</p></CardContent></Card>
      </div>

      {/* Purchase History */}
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm uppercase">Purchase Orders</CardTitle></CardHeader>
        <CardContent className="p-0">
          <ScrollArea className="max-h-[30vh]">
            <Table>
              <TableHeader className="sticky top-0 bg-background z-10">
                <TableRow>
                  <TableHead>ORDER #</TableHead><TableHead>DATE</TableHead><TableHead>AMOUNT</TableHead><TableHead>STATUS</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {purchases.length === 0 ? (
                  <TableRow><TableCell colSpan={4} className="text-center text-xs text-muted-foreground py-4">No purchase orders</TableCell></TableRow>
                ) : purchases.map(p => (
                  <TableRow key={p.id}>
                    <TableCell className="text-xs font-mono">{p.order_number}</TableCell>
                    <TableCell className="text-xs">{new Date(p.order_date).toLocaleDateString()}</TableCell>
                    <TableCell className="text-xs font-medium">{(p.total_amount || 0).toLocaleString()}</TableCell>
                    <TableCell><Badge variant={p.status === 'received' ? 'default' : 'secondary'} className="text-[9px] uppercase">{p.status}</Badge></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </ScrollArea>
        </CardContent>
      </Card>

      {/* Payment History */}
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm uppercase">Payment History</CardTitle></CardHeader>
        <CardContent className="p-0">
          <ScrollArea className="max-h-[30vh]">
            <Table>
              <TableHeader className="sticky top-0 bg-background z-10">
                <TableRow>
                  <TableHead>DATE</TableHead><TableHead>METHOD</TableHead><TableHead>AMOUNT</TableHead><TableHead>REFERENCE</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {payments.length === 0 ? (
                  <TableRow><TableCell colSpan={4} className="text-center text-xs text-muted-foreground py-4">No payments</TableCell></TableRow>
                ) : payments.map(p => (
                  <TableRow key={p.id}>
                    <TableCell className="text-xs">{new Date(p.payment_date).toLocaleDateString()}</TableCell>
                    <TableCell className="text-xs uppercase">{p.payment_method}</TableCell>
                    <TableCell className="text-xs font-medium">{(p.amount || 0).toLocaleString()}</TableCell>
                    <TableCell className="text-xs">{p.reference_number || '-'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </ScrollArea>
        </CardContent>
      </Card>

      {/* Ledger */}
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm uppercase">Supplier Ledger</CardTitle></CardHeader>
        <CardContent className="p-0">
          <ScrollArea className="max-h-[30vh]">
            <Table>
              <TableHeader className="sticky top-0 bg-background z-10">
                <TableRow>
                  <TableHead>DATE</TableHead><TableHead>REF</TableHead><TableHead>DESCRIPTION</TableHead>
                  <TableHead className="text-right">DEBIT</TableHead><TableHead className="text-right">CREDIT</TableHead><TableHead className="text-right">BALANCE</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {ledger.length === 0 ? (
                  <TableRow><TableCell colSpan={6} className="text-center text-xs text-muted-foreground py-4">No ledger entries</TableCell></TableRow>
                ) : ledger.map(l => (
                  <TableRow key={l.id}>
                    <TableCell className="text-xs">{new Date(l.entry_date).toLocaleDateString()}</TableCell>
                    <TableCell className="text-xs font-mono">{l.reference || '-'}</TableCell>
                    <TableCell className="text-xs">{l.description}</TableCell>
                    <TableCell className="text-xs text-right">{(l.debit_amount || 0) > 0 ? l.debit_amount.toLocaleString() : '-'}</TableCell>
                    <TableCell className="text-xs text-right">{(l.credit_amount || 0) > 0 ? l.credit_amount.toLocaleString() : '-'}</TableCell>
                    <TableCell className="text-xs text-right font-medium">{(l.balance || 0).toLocaleString()}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </ScrollArea>
        </CardContent>
      </Card>
    </div>
  );
};
