import React, { useState, useEffect } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

export const SupplierLedgerView: React.FC = () => {
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [selectedSupplier, setSelectedSupplier] = useState('');
  const [ledger, setLedger] = useState<any[]>([]);
  const { selectedCompany } = useAuth();

  useEffect(() => {
    if (selectedCompany?.id) fetchSuppliers();
  }, [selectedCompany]);

  useEffect(() => {
    if (selectedSupplier) fetchLedger();
  }, [selectedSupplier]);

  const fetchSuppliers = async () => {
    const { data } = await supabase.from('suppliers').select('id, name').eq('company_id', selectedCompany!.id).order('name');
    setSuppliers(data || []);
  };

  const fetchLedger = async () => {
    const { data } = await supabase
      .from('supplier_ledger')
      .select('*')
      .eq('company_id', selectedCompany!.id)
      .eq('supplier_id', selectedSupplier)
      .order('entry_date', { ascending: true });

    // Calculate running balance
    let balance = 0;
    const withBalance = (data || []).map(entry => {
      balance += (entry.debit_amount || 0) - (entry.credit_amount || 0);
      return { ...entry, running_balance: balance };
    });
    setLedger(withBalance);
  };

  const totalDebit = ledger.reduce((s, l) => s + (l.debit_amount || 0), 0);
  const totalCredit = ledger.reduce((s, l) => s + (l.credit_amount || 0), 0);

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3">
        <div className="w-64">
          <Label className="text-xs uppercase">Select Supplier</Label>
          <Select value={selectedSupplier} onValueChange={setSelectedSupplier}>
            <SelectTrigger><SelectValue placeholder="Choose supplier..." /></SelectTrigger>
            <SelectContent>{suppliers.map(s => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        {selectedSupplier && (
          <div className="flex gap-4 ml-auto text-xs">
            <span>Total Debits: <strong className="text-destructive">{totalDebit.toLocaleString()}</strong></span>
            <span>Total Credits: <strong className="text-green-600">{totalCredit.toLocaleString()}</strong></span>
            <span>Balance: <strong>{(totalDebit - totalCredit).toLocaleString()}</strong></span>
          </div>
        )}
      </div>

      {!selectedSupplier ? (
        <Card><CardContent className="p-8 text-center text-xs text-muted-foreground uppercase">Select a supplier to view ledger</CardContent></Card>
      ) : (
        <Card>
          <CardContent className="p-0">
            <ScrollArea className="max-h-[55vh]">
              <Table>
                <TableHeader className="sticky top-0 bg-background z-10">
                  <TableRow>
                    <TableHead>DATE</TableHead><TableHead>REFERENCE</TableHead><TableHead>DESCRIPTION</TableHead>
                    <TableHead className="text-right">DEBIT</TableHead><TableHead className="text-right">CREDIT</TableHead>
                    <TableHead className="text-right">BALANCE</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {ledger.length === 0 ? (
                    <TableRow><TableCell colSpan={6} className="text-center text-xs text-muted-foreground py-6">No ledger entries</TableCell></TableRow>
                  ) : ledger.map(l => (
                    <TableRow key={l.id}>
                      <TableCell className="text-xs">{new Date(l.entry_date).toLocaleDateString()}</TableCell>
                      <TableCell className="text-xs font-mono">{l.reference || '-'}</TableCell>
                      <TableCell className="text-xs">{l.description}</TableCell>
                      <TableCell className="text-xs text-right">{(l.debit_amount || 0) > 0 ? l.debit_amount.toLocaleString() : '-'}</TableCell>
                      <TableCell className="text-xs text-right text-green-600">{(l.credit_amount || 0) > 0 ? l.credit_amount.toLocaleString() : '-'}</TableCell>
                      <TableCell className="text-xs text-right font-medium">{l.running_balance.toLocaleString()}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </ScrollArea>
          </CardContent>
        </Card>
      )}
    </div>
  );
};
