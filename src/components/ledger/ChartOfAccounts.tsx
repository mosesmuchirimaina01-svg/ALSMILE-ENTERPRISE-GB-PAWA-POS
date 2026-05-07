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
import { Plus, Search, Edit, Trash2, Settings } from 'lucide-react';

interface Account {
  id: string;
  account_code: string;
  account_name: string;
  account_type: string;
  account_category: string;
  parent_account_id: string | null;
  description: string | null;
  is_active: boolean;
  opening_balance: number;
  current_balance: number;
  normal_balance: string;
}

const ACCOUNT_TYPES = [
  { value: 'asset', label: 'ASSET' },
  { value: 'liability', label: 'LIABILITY' },
  { value: 'equity', label: 'EQUITY' },
  { value: 'revenue', label: 'REVENUE' },
  { value: 'expense', label: 'EXPENSE' },
  { value: 'contra', label: 'CONTRA' },
];

const ACCOUNT_CATEGORIES = [
  { value: 'cash', label: 'CASH' },
  { value: 'bank', label: 'BANK' },
  { value: 'inventory', label: 'INVENTORY' },
  { value: 'receivables', label: 'RECEIVABLES' },
  { value: 'fixed_assets', label: 'FIXED ASSETS' },
  { value: 'payables', label: 'PAYABLES' },
  { value: 'accrued_liabilities', label: 'ACCRUED LIABILITIES' },
  { value: 'equity', label: 'EQUITY' },
  { value: 'sales', label: 'SALES' },
  { value: 'cogs', label: 'COGS' },
  { value: 'operating_expense', label: 'OPERATING EXPENSE' },
  { value: 'other_income', label: 'OTHER INCOME' },
  { value: 'other_expense', label: 'OTHER EXPENSE' },
  { value: 'tax', label: 'TAX' },
];

export const ChartOfAccounts: React.FC = () => {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(false);
  const [showDialog, setShowDialog] = useState(false);
  const [editingAccount, setEditingAccount] = useState<Account | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');

  // Form state
  const [formData, setFormData] = useState({
    account_code: '',
    account_name: '',
    account_type: 'asset',
    account_category: 'cash',
    parent_account_id: '',
    description: '',
    opening_balance: 0,
    normal_balance: 'debit',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { toast } = useToast();
  const { profile, selectedCompany } = useAuth();

  useEffect(() => {
    if (selectedCompany?.id) {
      fetchAccounts();
    }
  }, [selectedCompany]);

  const fetchAccounts = async () => {
    if (!selectedCompany?.id) return;
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('chart_of_accounts')
        .select('*')
        .eq('company_id', selectedCompany.id)
        .order('account_code');

      if (error) throw error;
      setAccounts(data || []);
    } catch (error) {
      console.error('Error fetching accounts:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleOpenCreate = () => {
    setEditingAccount(null);
    setFormData({
      account_code: '',
      account_name: '',
      account_type: 'asset',
      account_category: 'cash',
      parent_account_id: '',
      description: '',
      opening_balance: 0,
      normal_balance: 'debit',
    });
    setShowDialog(true);
  };

  const handleEdit = (account: Account) => {
    setEditingAccount(account);
    setFormData({
      account_code: account.account_code,
      account_name: account.account_name,
      account_type: account.account_type,
      account_category: account.account_category,
      parent_account_id: account.parent_account_id || '',
      description: account.description || '',
      opening_balance: account.opening_balance,
      normal_balance: account.normal_balance,
    });
    setShowDialog(true);
  };

  const handleSave = async () => {
    if (!formData.account_code || !formData.account_name || !selectedCompany?.id) {
      toast({ title: 'ERROR', description: 'Account code and name are required', variant: 'destructive' });
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        company_id: selectedCompany.id,
        account_code: formData.account_code,
        account_name: formData.account_name,
        account_type: formData.account_type,
        account_category: formData.account_category,
        parent_account_id: formData.parent_account_id || null,
        description: formData.description || null,
        opening_balance: formData.opening_balance,
        current_balance: formData.opening_balance,
        normal_balance: formData.normal_balance,
      };

      if (editingAccount) {
        const { error } = await supabase
          .from('chart_of_accounts')
          .update(payload)
          .eq('id', editingAccount.id);
        if (error) throw error;
        toast({ title: 'SUCCESS', description: 'Account updated' });
      } else {
        const { error } = await supabase
          .from('chart_of_accounts')
          .insert(payload);
        if (error) throw error;
        toast({ title: 'SUCCESS', description: 'Account created' });
      }

      setShowDialog(false);
      fetchAccounts();
    } catch (error: any) {
      toast({ title: 'ERROR', description: error.message || 'Failed to save account', variant: 'destructive' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleActive = async (account: Account) => {
    try {
      const { error } = await supabase
        .from('chart_of_accounts')
        .update({ is_active: !account.is_active })
        .eq('id', account.id);
      if (error) throw error;
      toast({ title: 'SUCCESS', description: `Account ${account.is_active ? 'deactivated' : 'activated'}` });
      fetchAccounts();
    } catch (error) {
      toast({ title: 'ERROR', description: 'Failed to update account', variant: 'destructive' });
    }
  };

  const filteredAccounts = accounts.filter(acc => {
    const matchSearch = acc.account_code.toLowerCase().includes(searchTerm.toLowerCase()) ||
                       acc.account_name.toLowerCase().includes(searchTerm.toLowerCase());
    const matchType = typeFilter === 'all' || acc.account_type === typeFilter;
    return matchSearch && matchType;
  });

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'asset': return 'bg-blue-100 text-blue-800';
      case 'liability': return 'bg-red-100 text-red-800';
      case 'equity': return 'bg-purple-100 text-purple-800';
      case 'revenue': return 'bg-green-100 text-green-800';
      case 'expense': return 'bg-orange-100 text-orange-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold uppercase flex items-center gap-2">
          <Settings className="h-4 w-4" />
          CHART OF ACCOUNTS
        </h2>
        <Button size="sm" onClick={handleOpenCreate} className="h-7 text-xs uppercase">
          <Plus className="h-3 w-3 mr-1" /> NEW ACCOUNT
        </Button>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-2">
          <div className="flex gap-2">
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3 w-3 text-muted-foreground" />
                <Input
                  placeholder="Search accounts..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-7 h-7 text-xs"
                />
              </div>
            </div>
            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger className="h-7 text-xs w-32">
                <SelectValue placeholder="Type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">ALL TYPES</SelectItem>
                {ACCOUNT_TYPES.map(t => (
                  <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Accounts Table */}
      <Card>
        <CardContent className="p-0">
          <ScrollArea className="h-[450px]">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-24">CODE</TableHead>
                  <TableHead>NAME</TableHead>
                  <TableHead className="w-24">TYPE</TableHead>
                  <TableHead className="w-28">CATEGORY</TableHead>
                  <TableHead className="w-20">NORMAL</TableHead>
                  <TableHead className="text-right w-28">BALANCE</TableHead>
                  <TableHead className="w-20">STATUS</TableHead>
                  <TableHead className="w-20">ACTIONS</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredAccounts.map((account) => (
                  <TableRow key={account.id}>
                    <TableCell className="font-mono text-xs">{account.account_code}</TableCell>
                    <TableCell className="text-xs font-medium">{account.account_name}</TableCell>
                    <TableCell>
                      <Badge className={`text-xs uppercase ${getTypeColor(account.account_type)}`}>
                        {account.account_type}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs uppercase">{account.account_category}</TableCell>
                    <TableCell className="text-xs uppercase">{account.normal_balance}</TableCell>
                    <TableCell className="text-right font-mono text-xs">
                      KES {Number(account.current_balance).toFixed(2)}
                    </TableCell>
                    <TableCell>
                      <Badge variant={account.is_active ? 'default' : 'secondary'} className="text-xs">
                        {account.is_active ? 'ACTIVE' : 'INACTIVE'}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        <Button size="sm" variant="ghost" onClick={() => handleEdit(account)} className="h-6 w-6 p-0">
                          <Edit className="h-3 w-3" />
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => handleToggleActive(account)} className="h-6 w-6 p-0">
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                {filteredAccounts.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-8 text-muted-foreground uppercase text-xs">
                      NO ACCOUNTS FOUND
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </ScrollArea>
        </CardContent>
      </Card>

      {/* Create/Edit Dialog */}
      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="uppercase font-semibold text-sm">
              {editingAccount ? 'EDIT ACCOUNT' : 'CREATE NEW ACCOUNT'}
            </DialogTitle>
          </DialogHeader>
          
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs uppercase">ACCOUNT CODE *</Label>
                <Input
                  value={formData.account_code}
                  onChange={(e) => setFormData({ ...formData, account_code: e.target.value })}
                  placeholder="e.g., 1000"
                  className="h-7 text-xs"
                />
              </div>
              <div>
                <Label className="text-xs uppercase">ACCOUNT NAME *</Label>
                <Input
                  value={formData.account_name}
                  onChange={(e) => setFormData({ ...formData, account_name: e.target.value })}
                  placeholder="e.g., Cash on Hand"
                  className="h-7 text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs uppercase">ACCOUNT TYPE *</Label>
                <Select value={formData.account_type} onValueChange={(v) => setFormData({ ...formData, account_type: v })}>
                  <SelectTrigger className="h-7 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ACCOUNT_TYPES.map(t => (
                      <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs uppercase">CATEGORY *</Label>
                <Select value={formData.account_category} onValueChange={(v) => setFormData({ ...formData, account_category: v })}>
                  <SelectTrigger className="h-7 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ACCOUNT_CATEGORIES.map(c => (
                      <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs uppercase">NORMAL BALANCE</Label>
                <Select value={formData.normal_balance} onValueChange={(v) => setFormData({ ...formData, normal_balance: v })}>
                  <SelectTrigger className="h-7 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="debit">DEBIT</SelectItem>
                    <SelectItem value="credit">CREDIT</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs uppercase">OPENING BALANCE</Label>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  value={formData.opening_balance}
                  onChange={(e) => setFormData({ ...formData, opening_balance: parseFloat(e.target.value) || 0 })}
                  className="h-7 text-xs"
                />
              </div>
            </div>

            <div>
              <Label className="text-xs uppercase">PARENT ACCOUNT</Label>
              <Select value={formData.parent_account_id} onValueChange={(v) => setFormData({ ...formData, parent_account_id: v })}>
                <SelectTrigger className="h-7 text-xs">
                  <SelectValue placeholder="None" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">NONE</SelectItem>
                  {accounts.filter(a => a.id !== editingAccount?.id).map(acc => (
                    <SelectItem key={acc.id} value={acc.id}>{acc.account_code} - {acc.account_name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label className="text-xs uppercase">DESCRIPTION</Label>
              <Input
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Account description..."
                className="h-7 text-xs"
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDialog(false)} className="uppercase text-xs">CANCEL</Button>
            <Button onClick={handleSave} disabled={isSubmitting} className="uppercase text-xs">
              {isSubmitting ? 'SAVING...' : (editingAccount ? 'UPDATE' : 'CREATE')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
