import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Plus, Search, Filter, CheckCircle, XCircle, FileText, Download } from 'lucide-react';
import { format } from 'date-fns';

interface JournalEntry {
  id: string;
  entry_number: string;
  entry_date: string;
  description: string;
  reference_type: string | null;
  status: string;
  total_debit: number;
  total_credit: number;
  created_at: string;
}

interface JournalLine {
  account_id: string;
  account_name?: string;
  account_code?: string;
  description: string;
  debit_amount: number;
  credit_amount: number;
}

interface Account {
  id: string;
  account_code: string;
  account_name: string;
  account_type: string;
  normal_balance: string;
}

export const GeneralLedger: React.FC = () => {
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(false);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [dateFrom, setDateFrom] = useState(new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]);
  const [dateTo, setDateTo] = useState(new Date().toISOString().split('T')[0]);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  // New entry form
  const [entryDate, setEntryDate] = useState(new Date().toISOString().split('T')[0]);
  const [entryDescription, setEntryDescription] = useState('');
  const [entryLines, setEntryLines] = useState<JournalLine[]>([
    { account_id: '', description: '', debit_amount: 0, credit_amount: 0 },
    { account_id: '', description: '', debit_amount: 0, credit_amount: 0 },
  ]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { toast } = useToast();
  const { profile, selectedCompany } = useAuth();

  useEffect(() => {
    if (selectedCompany?.id) {
      fetchEntries();
      fetchAccounts();
    }
  }, [selectedCompany, dateFrom, dateTo, statusFilter]);

  const fetchEntries = async () => {
    if (!selectedCompany?.id) return;
    setLoading(true);
    try {
      let query = supabase
        .from('journal_entries')
        .select('*')
        .eq('company_id', selectedCompany.id)
        .gte('entry_date', dateFrom)
        .lte('entry_date', dateTo)
        .order('entry_date', { ascending: false });

      if (statusFilter !== 'all') {
        query = query.eq('status', statusFilter);
      }

      const { data, error } = await query;
      if (error) throw error;
      setEntries(data || []);
    } catch (error) {
      console.error('Error fetching journal entries:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchAccounts = async () => {
    if (!selectedCompany?.id) return;
    try {
      const { data, error } = await supabase
        .from('chart_of_accounts')
        .select('id, account_code, account_name, account_type, normal_balance')
        .eq('company_id', selectedCompany.id)
        .eq('is_active', true)
        .order('account_code');

      if (error) throw error;
      setAccounts(data || []);
    } catch (error) {
      console.error('Error fetching accounts:', error);
    }
  };

  const generateEntryNumber = () => {
    const date = new Date();
    return `JE-${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}${String(date.getDate()).padStart(2, '0')}-${Date.now().toString(36).toUpperCase().slice(-4)}`;
  };

  const addLine = () => {
    setEntryLines([...entryLines, { account_id: '', description: '', debit_amount: 0, credit_amount: 0 }]);
  };

  const removeLine = (index: number) => {
    if (entryLines.length > 2) {
      setEntryLines(entryLines.filter((_, i) => i !== index));
    }
  };

  const updateLine = (index: number, field: keyof JournalLine, value: string | number) => {
    const updated = [...entryLines];
    updated[index] = { ...updated[index], [field]: value };
    setEntryLines(updated);
  };

  const totalDebits = entryLines.reduce((sum, line) => sum + Number(line.debit_amount || 0), 0);
  const totalCredits = entryLines.reduce((sum, line) => sum + Number(line.credit_amount || 0), 0);
  const isBalanced = Math.abs(totalDebits - totalCredits) < 0.01;

  const handleCreateEntry = async () => {
    if (!entryDescription || !isBalanced || !profile?.id || !selectedCompany?.id) {
      toast({ title: 'ERROR', description: 'Please complete all fields and ensure debits equal credits', variant: 'destructive' });
      return;
    }

    const validLines = entryLines.filter(l => l.account_id && (l.debit_amount > 0 || l.credit_amount > 0));
    if (validLines.length < 2) {
      toast({ title: 'ERROR', description: 'At least two lines with amounts are required', variant: 'destructive' });
      return;
    }

    setIsSubmitting(true);
    try {
      const entryNumber = generateEntryNumber();

      // Create journal entry header
      const { data: entryData, error: entryError } = await supabase
        .from('journal_entries')
        .insert({
          company_id: selectedCompany.id,
          entry_number: entryNumber,
          entry_date: entryDate,
          description: entryDescription,
          reference_type: 'manual',
          status: 'draft',
          total_debit: totalDebits,
          total_credit: totalCredits,
          created_by: profile.id,
        })
        .select()
        .single();

      if (entryError) throw entryError;

      // Create journal entry lines
      const lines = validLines.map((line, index) => ({
        journal_entry_id: entryData.id,
        account_id: line.account_id,
        description: line.description || entryDescription,
        debit_amount: Number(line.debit_amount) || 0,
        credit_amount: Number(line.credit_amount) || 0,
        line_order: index + 1,
      }));

      const { error: linesError } = await supabase
        .from('journal_entry_lines')
        .insert(lines);

      if (linesError) throw linesError;

      toast({ title: 'SUCCESS', description: `Journal Entry ${entryNumber} created` });
      setShowCreateDialog(false);
      resetForm();
      fetchEntries();
    } catch (error) {
      console.error('Error creating journal entry:', error);
      toast({ title: 'ERROR', description: 'Failed to create journal entry', variant: 'destructive' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePostEntry = async (entry: JournalEntry) => {
    if (!profile?.id) return;
    try {
      const { error } = await supabase
        .from('journal_entries')
        .update({ status: 'posted', posted_at: new Date().toISOString(), posted_by: profile.id })
        .eq('id', entry.id);

      if (error) throw error;
      toast({ title: 'SUCCESS', description: `Entry ${entry.entry_number} posted` });
      fetchEntries();
    } catch (error) {
      toast({ title: 'ERROR', description: 'Failed to post entry', variant: 'destructive' });
    }
  };

  const resetForm = () => {
    setEntryDate(new Date().toISOString().split('T')[0]);
    setEntryDescription('');
    setEntryLines([
      { account_id: '', description: '', debit_amount: 0, credit_amount: 0 },
      { account_id: '', description: '', debit_amount: 0, credit_amount: 0 },
    ]);
  };

  const filteredEntries = entries.filter(entry =>
    entry.entry_number.toLowerCase().includes(searchTerm.toLowerCase()) ||
    entry.description.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const exportToCSV = () => {
    const csv = 'ENTRY #,DATE,DESCRIPTION,TYPE,DEBIT,CREDIT,STATUS\n' +
      filteredEntries.map(e => 
        `${e.entry_number},${e.entry_date},"${e.description}",${e.reference_type || 'MANUAL'},${e.total_debit},${e.total_credit},${e.status.toUpperCase()}`
      ).join('\n');

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `general_ledger_${format(new Date(), 'yyyy-MM-dd')}.csv`;
    a.click();
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold uppercase flex items-center gap-2">
          <FileText className="h-4 w-4" />
          GENERAL LEDGER - JOURNAL ENTRIES
        </h2>
        <div className="flex gap-1">
          <Button size="sm" onClick={() => setShowCreateDialog(true)} className="h-7 text-xs uppercase">
            <Plus className="h-3 w-3 mr-1" /> NEW ENTRY
          </Button>
          <Button size="sm" variant="outline" onClick={exportToCSV} className="h-7 text-xs uppercase">
            <Download className="h-3 w-3 mr-1" /> EXPORT
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-2">
          <div className="flex flex-wrap gap-2 items-end">
            <div className="flex-1 min-w-[150px]">
              <Label className="text-xs uppercase">SEARCH</Label>
              <div className="relative">
                <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3 w-3 text-muted-foreground" />
                <Input
                  placeholder="Search entries..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-7 h-7 text-xs"
                />
              </div>
            </div>
            <div>
              <Label className="text-xs uppercase">FROM</Label>
              <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="h-7 text-xs w-32" />
            </div>
            <div>
              <Label className="text-xs uppercase">TO</Label>
              <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="h-7 text-xs w-32" />
            </div>
            <div>
              <Label className="text-xs uppercase">STATUS</Label>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="h-7 text-xs w-28">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">ALL</SelectItem>
                  <SelectItem value="draft">DRAFT</SelectItem>
                  <SelectItem value="posted">POSTED</SelectItem>
                  <SelectItem value="reversed">REVERSED</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Entries Table */}
      <Card>
        <CardContent className="p-0">
          <ScrollArea className="h-[400px]">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-28">ENTRY #</TableHead>
                  <TableHead className="w-24">DATE</TableHead>
                  <TableHead>DESCRIPTION</TableHead>
                  <TableHead className="w-20">TYPE</TableHead>
                  <TableHead className="text-right w-24">DEBIT</TableHead>
                  <TableHead className="text-right w-24">CREDIT</TableHead>
                  <TableHead className="w-20">STATUS</TableHead>
                  <TableHead className="w-20">ACTIONS</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredEntries.map((entry) => (
                  <TableRow key={entry.id}>
                    <TableCell className="font-mono text-xs">{entry.entry_number}</TableCell>
                    <TableCell className="text-xs">{format(new Date(entry.entry_date), 'dd/MM/yyyy')}</TableCell>
                    <TableCell className="text-xs">{entry.description}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="text-xs uppercase">{entry.reference_type || 'MANUAL'}</Badge>
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs">KES {Number(entry.total_debit).toFixed(2)}</TableCell>
                    <TableCell className="text-right font-mono text-xs">KES {Number(entry.total_credit).toFixed(2)}</TableCell>
                    <TableCell>
                      <Badge variant={entry.status === 'posted' ? 'default' : entry.status === 'reversed' ? 'destructive' : 'secondary'} className="text-xs uppercase">
                        {entry.status}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {entry.status === 'draft' && (
                        <Button size="sm" variant="ghost" onClick={() => handlePostEntry(entry)} className="h-6 text-xs">
                          <CheckCircle className="h-3 w-3" />
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
                {filteredEntries.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-8 text-muted-foreground uppercase text-xs">
                      NO JOURNAL ENTRIES FOUND
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </ScrollArea>
        </CardContent>
      </Card>

      {/* Create Entry Dialog */}
      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="uppercase font-semibold text-sm">CREATE JOURNAL ENTRY</DialogTitle>
          </DialogHeader>
          
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs uppercase">DATE *</Label>
                <Input type="date" value={entryDate} onChange={(e) => setEntryDate(e.target.value)} className="h-7 text-xs" />
              </div>
              <div>
                <Label className="text-xs uppercase">DESCRIPTION *</Label>
                <Input
                  value={entryDescription}
                  onChange={(e) => setEntryDescription(e.target.value)}
                  placeholder="Entry description..."
                  className="h-7 text-xs"
                />
              </div>
            </div>

            {/* Entry Lines */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <Label className="text-xs uppercase">JOURNAL LINES</Label>
                <Button size="sm" variant="outline" onClick={addLine} className="h-6 text-xs">
                  <Plus className="h-3 w-3 mr-1" /> ADD LINE
                </Button>
              </div>
              
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-48">ACCOUNT</TableHead>
                    <TableHead>DESCRIPTION</TableHead>
                    <TableHead className="w-28 text-right">DEBIT</TableHead>
                    <TableHead className="w-28 text-right">CREDIT</TableHead>
                    <TableHead className="w-12"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {entryLines.map((line, index) => (
                    <TableRow key={index}>
                      <TableCell>
                        <Select value={line.account_id} onValueChange={(v) => updateLine(index, 'account_id', v)}>
                          <SelectTrigger className="h-7 text-xs">
                            <SelectValue placeholder="Select account" />
                          </SelectTrigger>
                          <SelectContent>
                            {accounts.map((acc) => (
                              <SelectItem key={acc.id} value={acc.id} className="text-xs">
                                {acc.account_code} - {acc.account_name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell>
                        <Input
                          value={line.description}
                          onChange={(e) => updateLine(index, 'description', e.target.value)}
                          className="h-7 text-xs"
                          placeholder="Line description"
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          type="number"
                          min="0"
                          step="0.01"
                          value={line.debit_amount || ''}
                          onChange={(e) => updateLine(index, 'debit_amount', parseFloat(e.target.value) || 0)}
                          className="h-7 text-xs text-right"
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          type="number"
                          min="0"
                          step="0.01"
                          value={line.credit_amount || ''}
                          onChange={(e) => updateLine(index, 'credit_amount', parseFloat(e.target.value) || 0)}
                          className="h-7 text-xs text-right"
                        />
                      </TableCell>
                      <TableCell>
                        {entryLines.length > 2 && (
                          <Button size="sm" variant="ghost" onClick={() => removeLine(index)} className="h-6 w-6 p-0">
                            <XCircle className="h-3 w-3 text-destructive" />
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              {/* Totals */}
              <div className="flex justify-end gap-4 mt-2 p-2 bg-muted rounded">
                <div className="text-xs">
                  <span className="text-muted-foreground uppercase">TOTAL DEBIT:</span>
                  <span className="font-bold ml-2">KES {totalDebits.toFixed(2)}</span>
                </div>
                <div className="text-xs">
                  <span className="text-muted-foreground uppercase">TOTAL CREDIT:</span>
                  <span className="font-bold ml-2">KES {totalCredits.toFixed(2)}</span>
                </div>
                <div className="text-xs">
                  {isBalanced ? (
                    <Badge variant="default" className="text-xs"><CheckCircle className="h-3 w-3 mr-1" /> BALANCED</Badge>
                  ) : (
                    <Badge variant="destructive" className="text-xs"><XCircle className="h-3 w-3 mr-1" /> UNBALANCED</Badge>
                  )}
                </div>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreateDialog(false)} className="uppercase text-xs">CANCEL</Button>
            <Button onClick={handleCreateEntry} disabled={isSubmitting || !isBalanced} className="uppercase text-xs">
              {isSubmitting ? 'CREATING...' : 'CREATE ENTRY'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
