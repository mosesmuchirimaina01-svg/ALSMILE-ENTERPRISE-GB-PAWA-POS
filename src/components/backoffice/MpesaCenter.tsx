import React, { useState, useEffect } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Smartphone, Search, RefreshCw, Download, CheckCircle, XCircle, Clock, AlertTriangle, MessageSquare, BarChart3, Plus } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import { format } from 'date-fns';
import { ManualMatchDialog } from './ManualMatchDialog';
import { MpesaTransactions } from './MpesaTransactions';
import { money, formatMoney } from '@/lib/money';

export const MpesaCenter: React.FC = () => {
  const { toast } = useToast();
  const { selectedCompany } = useAuth();
  const [activeTab, setActiveTab] = useState('pending');
  const [pendingPayments, setPendingPayments] = useState<any[]>([]);
  const [smsLogs, setSmsLogs] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [dateFilter, setDateFilter] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [stats, setStats] = useState({ total: 0, matched: 0, unmatched: 0, partial: 0 });
  const [matchDialogOpen, setMatchDialogOpen] = useState(false);
  const [selectedPayment, setSelectedPayment] = useState<any>(null);
  const [showManualEntry, setShowManualEntry] = useState(false);
  const [manualPhone, setManualPhone] = useState('');
  const [manualAmount, setManualAmount] = useState('');
  const [manualCode, setManualCode] = useState('');
  const [manualDate, setManualDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [manualSubmitting, setManualSubmitting] = useState(false);

  useEffect(() => {
    if (selectedCompany?.id) {
      fetchData();
      // Real-time subscription
      const channel = supabase
        .channel('mpesa-sms-realtime')
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'parsed_mpesa_payments', filter: `company_id=eq.${selectedCompany.id}` }, () => fetchData())
        .subscribe();
      return () => { supabase.removeChannel(channel); };
    }
  }, [selectedCompany, dateFilter]);

  const fetchData = async () => {
    if (!selectedCompany?.id) return;
    setLoading(true);
    try {
      const dateStart = `${dateFilter}T00:00:00`;
      const dateEnd = `${dateFilter}T23:59:59`;

      const [paymentsRes, smsRes, auditRes] = await Promise.all([
        supabase.from('parsed_mpesa_payments').select('*').eq('company_id', selectedCompany.id).gte('created_at', dateStart).lte('created_at', dateEnd).order('created_at', { ascending: false }),
        supabase.from('sms_messages').select('*').eq('company_id', selectedCompany.id).gte('created_at', dateStart).lte('created_at', dateEnd).order('created_at', { ascending: false }).limit(100),
        supabase.from('mpesa_sms_audit_logs').select('*').eq('company_id', selectedCompany.id).gte('created_at', dateStart).lte('created_at', dateEnd).order('created_at', { ascending: false }).limit(200),
      ]);

      const payments = paymentsRes.data || [];
      setPendingPayments(payments);
      setSmsLogs(smsRes.data || []);
      setAuditLogs(auditRes.data || []);

      setStats({
        total: payments.length,
        matched: payments.filter(p => p.match_status === 'matched').length,
        unmatched: payments.filter(p => p.match_status === 'unmatched').length,
        partial: payments.filter(p => p.payment_status === 'partial').length,
      });
    } catch (error) {
      console.error('Error fetching M-Pesa center data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleManualMatch = (payment: any) => {
    setSelectedPayment(payment);
    setMatchDialogOpen(true);
  };

  const handleIgnore = async (paymentId: string) => {
    if (!selectedCompany?.id) return;
    await supabase.from('parsed_mpesa_payments').update({ match_status: 'ignored', payment_status: 'ignored' }).eq('id', paymentId);
    await supabase.from('mpesa_sms_audit_logs').insert({ company_id: selectedCompany.id, event_type: 'payment_ignored', parsed_payment_id: paymentId, event_data: {} });
    toast({ title: 'IGNORED', description: 'Payment marked as ignored.' });
    fetchData();
  };

  const handleManualEntrySubmit = async () => {
    if (!selectedCompany?.id || !manualCode.trim() || !manualAmount || !manualPhone.trim()) {
      toast({ title: 'ERROR', description: 'Phone, Amount, and M-Pesa Code are required', variant: 'destructive' });
      return;
    }

    setManualSubmitting(true);
    try {
      // Check for duplicate M-Pesa code
      const { data: existing } = await supabase
        .from('parsed_mpesa_payments')
        .select('id')
        .eq('company_id', selectedCompany.id)
        .eq('transaction_code', manualCode.trim().toUpperCase())
        .maybeSingle();

      if (existing) {
        toast({ title: 'DUPLICATE', description: 'This M-Pesa code already exists', variant: 'destructive' });
        setManualSubmitting(false);
        return;
      }

      const { error } = await supabase
        .from('parsed_mpesa_payments')
        .insert({
          company_id: selectedCompany.id,
          transaction_code: manualCode.trim().toUpperCase(),
          amount: money(parseFloat(manualAmount)),
          phone_number: manualPhone.trim(),
          transaction_date: `${manualDate}T12:00:00`,
          match_status: 'unmatched',
          payment_status: 'pending',
          notes: 'Manual entry',
        });

      if (error) throw error;

      toast({ title: '✅ SAVED', description: 'Manual M-Pesa payment recorded. Auto-matching will attempt to link it.' });
      setManualPhone('');
      setManualAmount('');
      setManualCode('');
      setShowManualEntry(false);
      fetchData();
    } catch (error: any) {
      toast({ title: 'ERROR', description: error.message || 'Failed to save', variant: 'destructive' });
    } finally {
      setManualSubmitting(false);
    }
  };

  const handleConfirm = async (paymentId: string, saleId: string | null) => {
    if (!selectedCompany?.id || !saleId) return;
    await supabase.from('parsed_mpesa_payments').update({ payment_status: 'confirmed', match_status: 'matched' }).eq('id', paymentId);
    await supabase.from('sales').update({ payment_status: 'paid', payment_method: 'mpesa' }).eq('id', saleId);
    await supabase.from('mpesa_sms_audit_logs').insert({ company_id: selectedCompany.id, event_type: 'payment_confirmed', parsed_payment_id: paymentId, event_data: { sale_id: saleId } });
    toast({ title: '✅ CONFIRMED', description: 'Payment confirmed and invoice updated.' });
    fetchData();
  };

  const getStatusBadge = (status: string) => {
    const map: Record<string, { color: string; icon: any }> = {
      matched: { color: 'bg-green-600', icon: CheckCircle },
      unmatched: { color: 'bg-orange-500', icon: AlertTriangle },
      ignored: { color: 'bg-muted', icon: XCircle },
    };
    const s = map[status] || { color: 'bg-muted', icon: Clock };
    const Icon = s.icon;
    return <Badge className={`${s.color} text-[9px] uppercase gap-1`}><Icon className="h-2.5 w-2.5" />{status}</Badge>;
  };

  const getPaymentBadge = (status: string) => {
    const colors: Record<string, string> = { paid: 'bg-green-600', partial: 'bg-amber-500', overpaid: 'bg-blue-500', pending: 'bg-muted', confirmed: 'bg-green-700', ignored: 'bg-muted' };
    return <Badge className={`${colors[status] || 'bg-muted'} text-[9px] uppercase`}>{status}</Badge>;
  };

  const filteredPayments = pendingPayments.filter(p =>
    p.transaction_code?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.phone_number?.includes(searchTerm) ||
    p.customer_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.account_reference?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const filteredSms = smsLogs.filter(s =>
    s.message?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    s.sender?.includes(searchTerm)
  );

  const exportCSV = () => {
    const headers = ['Code', 'Amount', 'Phone', 'Customer', 'Reference', 'Match', 'Payment', 'Time'];
    const rows = filteredPayments.map(p => [p.transaction_code, p.amount, p.phone_number, p.customer_name || '', p.account_reference || '', p.match_status, p.payment_status, format(new Date(p.created_at), 'HH:mm:ss')]);
    const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `mpesa-center-${dateFilter}.csv`;
    a.click();
  };

  // Reconciliation stats
  const reconStats = {
    smsTotal: smsLogs.filter(s => s.processing_status !== 'not_mpesa').length,
    posRecorded: pendingPayments.filter(p => p.match_status === 'matched').length,
    missing: pendingPayments.filter(p => p.match_status === 'unmatched').length,
    duplicates: smsLogs.filter(s => s.processing_status === 'duplicate').length,
  };

  return (
    <div className="h-full flex flex-col gap-3 p-2">
      {/* Header */}
      <div className="flex items-center justify-between shrink-0">
        <h3 className="text-sm font-bold uppercase flex items-center gap-2">
          <Smartphone className="h-4 w-4 text-green-600" />
          M-PESA CENTER
        </h3>
        <div className="flex items-center gap-2">
          <Button size="sm" onClick={() => setShowManualEntry(true)} className="h-7 text-xs uppercase bg-emerald-600 hover:bg-emerald-700">
            <Plus className="h-3 w-3 mr-1" /> MANUAL ENTRY
          </Button>
          <Input type="date" value={dateFilter} onChange={(e) => setDateFilter(e.target.value)} className="w-36 h-7 text-xs" />
          <Button size="sm" variant="outline" onClick={fetchData} className="h-7 text-xs uppercase">
            <RefreshCw className="h-3 w-3 mr-1" /> REFRESH
          </Button>
          <Button size="sm" variant="outline" onClick={exportCSV} className="h-7 text-xs uppercase">
            <Download className="h-3 w-3 mr-1" /> EXPORT
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-4 gap-2 shrink-0">
        <Card className="p-2"><div className="text-[10px] text-muted-foreground uppercase">TOTAL SMS</div><div className="text-sm font-bold">{stats.total}</div></Card>
        <Card className="p-2"><div className="text-[10px] text-muted-foreground uppercase">MATCHED</div><div className="text-sm font-bold text-green-600">{stats.matched}</div></Card>
        <Card className="p-2"><div className="text-[10px] text-muted-foreground uppercase">UNMATCHED</div><div className="text-sm font-bold text-orange-600">{stats.unmatched}</div></Card>
        <Card className="p-2"><div className="text-[10px] text-muted-foreground uppercase">PARTIAL</div><div className="text-sm font-bold text-amber-600">{stats.partial}</div></Card>
      </div>

      {/* Search */}
      <div className="relative shrink-0">
        <Search className="h-3 w-3 absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <Input placeholder="Search code, phone, name, reference..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="pl-7 h-7 text-xs" />
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col overflow-hidden">
        <TabsList className="shrink-0">
          <TabsTrigger value="pending" className="text-[10px] uppercase">PENDING ({pendingPayments.filter(p => p.match_status === 'unmatched').length})</TabsTrigger>
          <TabsTrigger value="all" className="text-[10px] uppercase">ALL PAYMENTS</TabsTrigger>
          <TabsTrigger value="stk" className="text-[10px] uppercase">STK PUSH</TabsTrigger>
          <TabsTrigger value="sms" className="text-[10px] uppercase">SMS LOGS</TabsTrigger>
          <TabsTrigger value="reconciliation" className="text-[10px] uppercase">RECONCILIATION</TabsTrigger>
          <TabsTrigger value="audit" className="text-[10px] uppercase">AUDIT</TabsTrigger>
        </TabsList>

        {/* Pending Payments */}
        <TabsContent value="pending" className="flex-1 overflow-hidden mt-2">
          <Card className="h-full flex flex-col overflow-hidden">
            <CardContent className="flex-1 overflow-hidden p-0">
              {loading ? <div className="flex items-center justify-center h-32 text-xs uppercase">LOADING...</div> : (
                <ScrollArea className="h-full">
                  <Table>
                    <TableHeader className="sticky top-0 bg-background z-10">
                      <TableRow>
                        <TableHead className="text-[10px] uppercase">CODE</TableHead>
                        <TableHead className="text-[10px] text-right uppercase">AMOUNT</TableHead>
                        <TableHead className="text-[10px] uppercase">PHONE</TableHead>
                        <TableHead className="text-[10px] uppercase">CUSTOMER</TableHead>
                        <TableHead className="text-[10px] uppercase">REFERENCE</TableHead>
                        <TableHead className="text-[10px] uppercase">TIME</TableHead>
                        <TableHead className="text-[10px] uppercase">ACTIONS</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredPayments.filter(p => p.match_status === 'unmatched').map(p => (
                        <TableRow key={p.id}>
                          <TableCell className="text-[10px] font-mono text-green-600">{p.transaction_code}</TableCell>
                          <TableCell className="text-[10px] text-right font-bold">KES {Number(p.amount).toLocaleString()}</TableCell>
                          <TableCell className="text-[10px] font-mono">{p.phone_number}</TableCell>
                          <TableCell className="text-[10px]">{p.customer_name || '-'}</TableCell>
                          <TableCell className="text-[10px]">{p.account_reference || '-'}</TableCell>
                          <TableCell className="text-[10px] text-muted-foreground">{format(new Date(p.created_at), 'HH:mm:ss')}</TableCell>
                          <TableCell>
                            <div className="flex gap-1">
                              <Button size="sm" variant="outline" onClick={() => handleManualMatch(p)} className="h-5 text-[9px] uppercase px-1">MATCH</Button>
                              <Button size="sm" variant="ghost" onClick={() => handleIgnore(p.id)} className="h-5 text-[9px] uppercase px-1 text-muted-foreground">IGNORE</Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                      {filteredPayments.filter(p => p.match_status === 'unmatched').length === 0 && (
                        <TableRow><TableCell colSpan={7} className="text-center text-xs text-muted-foreground py-8">NO PENDING PAYMENTS</TableCell></TableRow>
                      )}
                    </TableBody>
                  </Table>
                </ScrollArea>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* All Payments */}
        <TabsContent value="all" className="flex-1 overflow-hidden mt-2">
          <Card className="h-full flex flex-col overflow-hidden">
            <CardContent className="flex-1 overflow-hidden p-0">
              <ScrollArea className="h-full">
                <Table>
                  <TableHeader className="sticky top-0 bg-background z-10">
                    <TableRow>
                      <TableHead className="text-[10px] uppercase">CODE</TableHead>
                      <TableHead className="text-[10px] text-right uppercase">AMOUNT</TableHead>
                      <TableHead className="text-[10px] uppercase">PHONE</TableHead>
                      <TableHead className="text-[10px] uppercase">CUSTOMER</TableHead>
                      <TableHead className="text-[10px] uppercase">REF</TableHead>
                      <TableHead className="text-[10px] uppercase">MATCH</TableHead>
                      <TableHead className="text-[10px] uppercase">PAYMENT</TableHead>
                      <TableHead className="text-[10px] uppercase">TIME</TableHead>
                      <TableHead className="text-[10px] uppercase">ACTIONS</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredPayments.map(p => (
                      <TableRow key={p.id}>
                        <TableCell className="text-[10px] font-mono text-green-600">{p.transaction_code}</TableCell>
                        <TableCell className="text-[10px] text-right font-bold">KES {Number(p.amount).toLocaleString()}</TableCell>
                        <TableCell className="text-[10px] font-mono">{p.phone_number}</TableCell>
                        <TableCell className="text-[10px]">{p.customer_name || '-'}</TableCell>
                        <TableCell className="text-[10px]">{p.account_reference || '-'}</TableCell>
                        <TableCell>{getStatusBadge(p.match_status)}</TableCell>
                        <TableCell>{getPaymentBadge(p.payment_status)}</TableCell>
                        <TableCell className="text-[10px] text-muted-foreground">{format(new Date(p.created_at), 'HH:mm:ss')}</TableCell>
                        <TableCell>
                          {p.match_status === 'matched' && p.payment_status !== 'confirmed' && (
                            <Button size="sm" variant="default" onClick={() => handleConfirm(p.id, p.matched_sale_id)} className="h-5 text-[9px] uppercase px-1 bg-green-600">CONFIRM</Button>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </ScrollArea>
            </CardContent>
          </Card>
        </TabsContent>

        {/* SMS Logs */}
        <TabsContent value="sms" className="flex-1 overflow-hidden mt-2">
          <Card className="h-full flex flex-col overflow-hidden">
            <CardContent className="flex-1 overflow-hidden p-0">
              <ScrollArea className="h-full">
                <Table>
                  <TableHeader className="sticky top-0 bg-background z-10">
                    <TableRow>
                      <TableHead className="text-[10px] uppercase">SENDER</TableHead>
                      <TableHead className="text-[10px] uppercase">MESSAGE</TableHead>
                      <TableHead className="text-[10px] uppercase">STATUS</TableHead>
                      <TableHead className="text-[10px] uppercase">TIME</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredSms.map(s => (
                      <TableRow key={s.id}>
                        <TableCell className="text-[10px] font-mono">{s.sender}</TableCell>
                        <TableCell className="text-[10px] max-w-xs truncate">{s.message}</TableCell>
                        <TableCell><Badge variant="outline" className="text-[9px] uppercase">{s.processing_status}</Badge></TableCell>
                        <TableCell className="text-[10px] text-muted-foreground">{s.received_at ? format(new Date(s.received_at), 'HH:mm:ss') : '-'}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </ScrollArea>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Reconciliation */}
        <TabsContent value="reconciliation" className="flex-1 overflow-hidden mt-2">
          <div className="space-y-4">
            <h4 className="text-xs font-bold uppercase flex items-center gap-2"><BarChart3 className="h-3.5 w-3.5" /> DAILY RECONCILIATION — {dateFilter}</h4>
            <div className="grid grid-cols-4 gap-3">
              <Card className="p-4 text-center">
                <div className="text-[10px] text-muted-foreground uppercase">SMS PAYMENTS</div>
                <div className="text-2xl font-bold">{reconStats.smsTotal}</div>
              </Card>
              <Card className="p-4 text-center">
                <div className="text-[10px] text-muted-foreground uppercase">POS RECORDED</div>
                <div className="text-2xl font-bold text-green-600">{reconStats.posRecorded}</div>
              </Card>
              <Card className="p-4 text-center">
                <div className="text-[10px] text-muted-foreground uppercase">MISSING</div>
                <div className="text-2xl font-bold text-destructive">{reconStats.missing}</div>
              </Card>
              <Card className="p-4 text-center">
                <div className="text-[10px] text-muted-foreground uppercase">DUPLICATES</div>
                <div className="text-2xl font-bold text-amber-600">{reconStats.duplicates}</div>
              </Card>
            </div>
            <Card className="p-4">
              <h5 className="text-xs font-bold uppercase mb-2">TOTAL AMOUNTS</h5>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="text-[10px] text-muted-foreground uppercase">TOTAL SMS AMOUNT</div>
                  <div className="text-lg font-bold">KES {pendingPayments.reduce((s, p) => s + Number(p.amount), 0).toLocaleString()}</div>
                </div>
                <div>
                  <div className="text-[10px] text-muted-foreground uppercase">MATCHED AMOUNT</div>
                  <div className="text-lg font-bold text-green-600">KES {pendingPayments.filter(p => p.match_status === 'matched').reduce((s, p) => s + Number(p.amount), 0).toLocaleString()}</div>
                </div>
              </div>
            </Card>
          </div>
        </TabsContent>

        {/* Audit */}
        <TabsContent value="audit" className="flex-1 overflow-hidden mt-2">
          <Card className="h-full flex flex-col overflow-hidden">
            <CardContent className="flex-1 overflow-hidden p-0">
              <ScrollArea className="h-full">
                <Table>
                  <TableHeader className="sticky top-0 bg-background z-10">
                    <TableRow>
                      <TableHead className="text-[10px] uppercase">EVENT</TableHead>
                      <TableHead className="text-[10px] uppercase">DETAILS</TableHead>
                      <TableHead className="text-[10px] uppercase">TIME</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {auditLogs.map(a => (
                      <TableRow key={a.id}>
                        <TableCell><Badge variant="outline" className="text-[9px] uppercase">{a.event_type}</Badge></TableCell>
                        <TableCell className="text-[10px] max-w-md truncate">{JSON.stringify(a.event_data)}</TableCell>
                        <TableCell className="text-[10px] text-muted-foreground">{format(new Date(a.created_at), 'HH:mm:ss')}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </ScrollArea>
            </CardContent>
          </Card>
        </TabsContent>

        {/* STK Push Transactions */}
        <TabsContent value="stk" className="flex-1 overflow-hidden mt-2">
          <MpesaTransactions />
        </TabsContent>
      </Tabs>

      {/* Manual Entry Dialog */}
      <Dialog open={showManualEntry} onOpenChange={setShowManualEntry}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-sm uppercase font-bold flex items-center gap-2">
              <Plus className="h-4 w-4" /> ADD M-PESA PAYMENT
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label className="text-xs uppercase font-semibold">PHONE NUMBER *</Label>
              <Input
                value={manualPhone}
                onChange={(e) => setManualPhone(e.target.value.replace(/[^\d+]/g, ''))}
                placeholder="0712345678"
                className="h-9 font-mono"
                maxLength={13}
              />
            </div>
            <div>
              <Label className="text-xs uppercase font-semibold">AMOUNT (KES) *</Label>
              <Input
                type="number"
                value={manualAmount}
                onChange={(e) => setManualAmount(e.target.value)}
                placeholder="0.00"
                className="h-9 font-mono"
                min="1"
              />
            </div>
            <div>
              <Label className="text-xs uppercase font-semibold">M-PESA CODE *</Label>
              <Input
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value.toUpperCase())}
                placeholder="e.g. SJK4H7F2KL"
                className="h-9 font-mono uppercase"
                maxLength={12}
              />
            </div>
            <div>
              <Label className="text-xs uppercase font-semibold">DATE</Label>
              <Input
                type="date"
                value={manualDate}
                onChange={(e) => setManualDate(e.target.value)}
                className="h-9"
              />
            </div>
          </div>
          <DialogFooter className="flex gap-2">
            <Button variant="outline" onClick={() => setShowManualEntry(false)} className="flex-1 text-xs uppercase">
              CANCEL
            </Button>
            <Button
              onClick={handleManualEntrySubmit}
              disabled={manualSubmitting || !manualPhone || !manualAmount || !manualCode}
              className="flex-1 text-xs uppercase bg-emerald-600 hover:bg-emerald-700"
            >
              {manualSubmitting ? 'SAVING...' : 'SAVE PAYMENT'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ManualMatchDialog
        open={matchDialogOpen}
        onOpenChange={setMatchDialogOpen}
        payment={selectedPayment}
        onMatched={fetchData}
      />
    </div>
  );
};

export default MpesaCenter;
