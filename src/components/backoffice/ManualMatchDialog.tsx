import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Search, CheckCircle, Receipt, CreditCard, FileText } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';

interface ManualMatchDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  payment: {
    id: string;
    transaction_code: string;
    amount: number;
    phone_number: string;
    customer_name: string | null;
  } | null;
  onMatched: () => void;
}

export const ManualMatchDialog: React.FC<ManualMatchDialogProps> = ({ open, onOpenChange, payment, onMatched }) => {
  const { selectedCompany } = useAuth();
  const { toast } = useToast();
  const [search, setSearch] = useState('');
  const [sales, setSales] = useState<any[]>([]);
  const [creditSales, setCreditSales] = useState<any[]>([]);
  const [arRecords, setArRecords] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [matching, setMatching] = useState(false);

  useEffect(() => {
    if (!open || !selectedCompany?.id) return;
    const timer = setTimeout(() => fetchMatchCandidates(), search ? 400 : 0);
    return () => clearTimeout(timer);
  }, [open, selectedCompany?.id, search]);

  const fetchMatchCandidates = async () => {
    if (!selectedCompany?.id) return;
    setLoading(true);
    const filter = search.trim();

    let salesQuery: any = supabase.from('sales' as any).select('id, receipt_number, total, payment_status, created_at')
      .eq('company_id', selectedCompany.id).eq('payment_status', 'pending')
      .order('created_at', { ascending: false }).limit(50);
    if (filter) salesQuery = salesQuery.ilike('receipt_number', `%${filter}%`);

    let creditQuery: any = supabase.from('credit_sales' as any).select('id, customer_name, customer_phone, amount, amount_paid, balance, status, sale_id, created_at')
      .eq('company_id', selectedCompany.id).eq('status', 'pending')
      .order('created_at', { ascending: false }).limit(50);
    if (filter) creditQuery = creditQuery.or(`customer_name.ilike.%${filter}%,customer_phone.ilike.%${filter}%`);

    let arQuery: any = supabase.from('accounts_receivable' as any).select('id, customer_name, customer_phone, invoice_number, original_amount, paid_amount, balance, status, sale_id, created_at')
      .eq('company_id', selectedCompany.id).eq('status', 'outstanding')
      .order('created_at', { ascending: false }).limit(50);
    if (filter) arQuery = arQuery.or(`customer_name.ilike.%${filter}%,invoice_number.ilike.%${filter}%`);

    const [salesRes, creditRes, arRes] = await Promise.all([salesQuery, creditQuery, arQuery]);

    setSales(salesRes.data || []);
    setCreditSales(creditRes.data || []);
    setArRecords(arRes.data || []);
    setLoading(false);
  };

  const handleMatch = async (type: 'sale' | 'credit' | 'ar', record: any) => {
    if (!payment || !selectedCompany?.id) return;
    setMatching(true);
    try {
      const updates: any = {
        match_status: 'matched',
        match_type: `manual_${type}`,
        matched_by: (await supabase.auth.getUser()).data.user?.id,
        matched_at: new Date().toISOString(),
      };

      if (type === 'sale') {
        updates.matched_sale_id = record.id;
        const saleTotal = Number(record.total);
        updates.payment_status = payment.amount >= saleTotal ? (payment.amount > saleTotal ? 'overpaid' : 'paid') : 'partial';
        updates.overpayment_amount = Math.max(0, payment.amount - saleTotal);
        updates.underpayment_amount = Math.max(0, saleTotal - payment.amount);

        await supabase.from('sales').update({
          payment_status: updates.payment_status === 'partial' ? 'partial' : 'paid',
          payment_method: 'mpesa',
        }).eq('id', record.id);
      } else if (type === 'credit') {
        updates.matched_credit_sale_id = record.id;
        updates.matched_sale_id = record.sale_id;
        const bal = Number(record.balance);
        updates.payment_status = payment.amount >= bal ? 'paid' : 'partial';
        updates.overpayment_amount = Math.max(0, payment.amount - bal);
        updates.underpayment_amount = Math.max(0, bal - payment.amount);

        const newPaid = Number(record.amount_paid || 0) + payment.amount;
        const newBal = Math.max(0, bal - payment.amount);
        await supabase.from('credit_sales').update({
          amount_paid: newPaid, balance: newBal,
          status: newBal <= 0 ? 'paid' : 'pending',
        }).eq('id', record.id);
      } else if (type === 'ar') {
        updates.matched_ar_id = record.id;
        updates.matched_sale_id = record.sale_id;
        const bal = Number(record.balance);
        updates.payment_status = payment.amount >= bal ? 'paid' : 'partial';
        updates.overpayment_amount = Math.max(0, payment.amount - bal);
        updates.underpayment_amount = Math.max(0, bal - payment.amount);

        const newPaid = Number(record.paid_amount || 0) + payment.amount;
        const newBal = Math.max(0, bal - payment.amount);
        await supabase.from('accounts_receivable').update({
          paid_amount: newPaid, balance: newBal,
          status: newBal <= 0 ? 'paid' : 'outstanding',
        }).eq('id', record.id);
      }

      await supabase.from('parsed_mpesa_payments').update(updates).eq('id', payment.id);
      await supabase.from('mpesa_sms_audit_logs').insert({
        company_id: selectedCompany.id,
        event_type: 'manual_match',
        parsed_payment_id: payment.id,
        event_data: { match_type: type, record_id: record.id, amount: payment.amount },
      });

      toast({ title: '✅ MATCHED', description: `Payment ${payment.transaction_code} matched successfully.` });
      onMatched();
      onOpenChange(false);
    } catch (err: any) {
      toast({ title: 'ERROR', description: err.message, variant: 'destructive' });
    } finally {
      setMatching(false);
    }
  };

  if (!payment) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[80vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="text-xs uppercase font-bold flex items-center gap-2">
            <Search className="h-4 w-4" /> MANUAL MATCH — {payment.transaction_code}
          </DialogTitle>
          <div className="flex items-center gap-3 text-xs">
            <Badge className="bg-green-600">KES {payment.amount.toLocaleString()}</Badge>
            <span className="text-muted-foreground">{payment.phone_number}</span>
            {payment.customer_name && <span>{payment.customer_name}</span>}
          </div>
        </DialogHeader>

        <div className="relative">
          <Search className="h-3 w-3 absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input placeholder="Search invoice, customer, phone..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-7 h-7 text-xs" />
        </div>

        <Tabs defaultValue="sales" className="flex-1 flex flex-col overflow-hidden">
          <TabsList className="shrink-0">
            <TabsTrigger value="sales" className="text-[10px] uppercase gap-1"><Receipt className="h-3 w-3" /> SALES ({sales.length})</TabsTrigger>
            <TabsTrigger value="credit" className="text-[10px] uppercase gap-1"><CreditCard className="h-3 w-3" /> CREDIT ({creditSales.length})</TabsTrigger>
            <TabsTrigger value="ar" className="text-[10px] uppercase gap-1"><FileText className="h-3 w-3" /> RECEIVABLES ({arRecords.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="sales" className="flex-1 overflow-hidden mt-1">
            <ScrollArea className="h-[300px]">
              <Table>
                <TableHeader><TableRow>
                  <TableHead className="text-[10px] uppercase">RECEIPT</TableHead>
                  <TableHead className="text-[10px] text-right uppercase">AMOUNT</TableHead>
                  <TableHead className="text-[10px] uppercase">STATUS</TableHead>
                  <TableHead className="text-[10px] uppercase">ACTION</TableHead>
                </TableRow></TableHeader>
                <TableBody>
                  {sales.map(s => (
                    <TableRow key={s.id}>
                      <TableCell className="text-[10px] font-mono">{s.receipt_number}</TableCell>
                      <TableCell className="text-[10px] text-right font-bold">KES {Number(s.total).toLocaleString()}</TableCell>
                      <TableCell><Badge variant="outline" className="text-[9px] uppercase">{s.payment_status}</Badge></TableCell>
                      <TableCell>
                        <Button size="sm" onClick={() => handleMatch('sale', s)} disabled={matching} className="h-5 text-[9px] uppercase px-2 bg-green-600 hover:bg-green-700">
                          <CheckCircle className="h-3 w-3 mr-1" /> MATCH
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                  {sales.length === 0 && <TableRow><TableCell colSpan={4} className="text-center text-xs text-muted-foreground py-4">NO PENDING SALES</TableCell></TableRow>}
                </TableBody>
              </Table>
            </ScrollArea>
          </TabsContent>

          <TabsContent value="credit" className="flex-1 overflow-hidden mt-1">
            <ScrollArea className="h-[300px]">
              <Table>
                <TableHeader><TableRow>
                  <TableHead className="text-[10px] uppercase">CUSTOMER</TableHead>
                  <TableHead className="text-[10px] uppercase">PHONE</TableHead>
                  <TableHead className="text-[10px] text-right uppercase">BALANCE</TableHead>
                  <TableHead className="text-[10px] uppercase">ACTION</TableHead>
                </TableRow></TableHeader>
                <TableBody>
                  {creditSales.map(c => (
                    <TableRow key={c.id}>
                      <TableCell className="text-[10px]">{c.customer_name}</TableCell>
                      <TableCell className="text-[10px] font-mono">{c.customer_phone || '-'}</TableCell>
                      <TableCell className="text-[10px] text-right font-bold">KES {Number(c.balance).toLocaleString()}</TableCell>
                      <TableCell>
                        <Button size="sm" onClick={() => handleMatch('credit', c)} disabled={matching} className="h-5 text-[9px] uppercase px-2 bg-green-600 hover:bg-green-700">
                          <CheckCircle className="h-3 w-3 mr-1" /> MATCH
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                  {creditSales.length === 0 && <TableRow><TableCell colSpan={4} className="text-center text-xs text-muted-foreground py-4">NO PENDING CREDIT SALES</TableCell></TableRow>}
                </TableBody>
              </Table>
            </ScrollArea>
          </TabsContent>

          <TabsContent value="ar" className="flex-1 overflow-hidden mt-1">
            <ScrollArea className="h-[300px]">
              <Table>
                <TableHeader><TableRow>
                  <TableHead className="text-[10px] uppercase">CUSTOMER</TableHead>
                  <TableHead className="text-[10px] uppercase">INVOICE</TableHead>
                  <TableHead className="text-[10px] text-right uppercase">BALANCE</TableHead>
                  <TableHead className="text-[10px] uppercase">ACTION</TableHead>
                </TableRow></TableHeader>
                <TableBody>
                  {arRecords.map(a => (
                    <TableRow key={a.id}>
                      <TableCell className="text-[10px]">{a.customer_name}</TableCell>
                      <TableCell className="text-[10px] font-mono">{a.invoice_number || '-'}</TableCell>
                      <TableCell className="text-[10px] text-right font-bold">KES {Number(a.balance).toLocaleString()}</TableCell>
                      <TableCell>
                        <Button size="sm" onClick={() => handleMatch('ar', a)} disabled={matching} className="h-5 text-[9px] uppercase px-2 bg-green-600 hover:bg-green-700">
                          <CheckCircle className="h-3 w-3 mr-1" /> MATCH
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                  {arRecords.length === 0 && <TableRow><TableCell colSpan={4} className="text-center text-xs text-muted-foreground py-4">NO OUTSTANDING RECEIVABLES</TableCell></TableRow>}
                </TableBody>
              </Table>
            </ScrollArea>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
};

export default ManualMatchDialog;
