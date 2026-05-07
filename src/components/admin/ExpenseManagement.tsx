import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { DollarSign, Calendar as CalendarIcon, Download, Filter, TrendingUp, TrendingDown, Plus } from 'lucide-react';
import { format } from 'date-fns';

interface Expense {
  id: string;
  amount: number;
  reason: string;
  description: string | null;
  created_at: string;
  profiles?: { full_name: string };
}

export const ExpenseManagement: React.FC = () => {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [filteredExpenses, setFilteredExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(false);
  const [dateRange, setDateRange] = useState<{ from?: Date; to?: Date }>({});
  const [searchTerm, setSearchTerm] = useState('');
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [newExpense, setNewExpense] = useState({ reason: '', description: '', amount: '' });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();
  const { profile, selectedCompany } = useAuth();

  useEffect(() => {
    if (selectedCompany?.id) {
      fetchExpenses();
    }
  }, [selectedCompany]);

  useEffect(() => {
    filterExpenses();
  }, [expenses, dateRange, searchTerm]);

  const fetchExpenses = async () => {
    if (!selectedCompany?.id) return;
    
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('expenses')
        .select(`
          *,
          profiles!cashier_id(full_name)
        `)
        .eq('company_id', selectedCompany.id)
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      setExpenses(data || []);
    } catch (error) {
      console.error('Error fetching expenses:', error);
      toast({
        title: "ERROR",
        description: "Failed to load expenses",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const filterExpenses = () => {
    let filtered = expenses;

    if (dateRange.from || dateRange.to) {
      filtered = filtered.filter(expense => {
        const expenseDate = new Date(expense.created_at);
        if (dateRange.from && expenseDate < dateRange.from) return false;
        if (dateRange.to && expenseDate > dateRange.to) return false;
        return true;
      });
    }

    if (searchTerm) {
      filtered = filtered.filter(expense => 
        expense.reason.toLowerCase().includes(searchTerm.toLowerCase()) ||
        expense.description?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        expense.profiles?.full_name.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    setFilteredExpenses(filtered);
  };

  const handleCreateExpense = async () => {
    if (!newExpense.reason || !newExpense.amount || !profile?.id || !selectedCompany?.id) {
      toast({ title: "ERROR", description: "Please fill in all required fields", variant: "destructive" });
      return;
    }

    setIsSubmitting(true);
    try {
      const { error } = await supabase
        .from('expenses')
        .insert({
          reason: newExpense.reason,
          description: newExpense.description || null,
          amount: parseFloat(newExpense.amount),
          cashier_id: profile.id,
          company_id: selectedCompany.id
        });

      if (error) throw error;

      toast({ title: "SUCCESS", description: "Expense created successfully" });
      setShowCreateDialog(false);
      setNewExpense({ reason: '', description: '', amount: '' });
      fetchExpenses();
    } catch (error) {
      console.error('Error creating expense:', error);
      toast({ title: "ERROR", description: "Failed to create expense", variant: "destructive" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const exportExpenses = () => {
    const csvContent = "data:text/csv;charset=utf-8," 
      + "DATE,STAFF,REASON,DESCRIPTION,AMOUNT\n"
      + filteredExpenses.map(expense => 
          `${format(new Date(expense.created_at), 'yyyy-MM-dd HH:mm')},${expense.profiles?.full_name || 'Unknown'},${expense.reason},"${expense.description || ''}",${expense.amount}`
        ).join("\n");

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `expenses_${format(new Date(), 'yyyy-MM-dd')}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const totalExpenses = filteredExpenses.reduce((sum, expense) => sum + Number(expense.amount), 0);
  const avgExpense = filteredExpenses.length > 0 ? totalExpenses / filteredExpenses.length : 0;

  const expensesByReason = filteredExpenses.reduce((acc, expense) => {
    acc[expense.reason] = (acc[expense.reason] || 0) + Number(expense.amount);
    return acc;
  }, {} as Record<string, number>);

  const topReasons = Object.entries(expensesByReason)
    .sort(([,a], [,b]) => b - a)
    .slice(0, 5);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold uppercase">EXPENSE MANAGEMENT</h2>
        <div className="flex gap-2">
          <Button onClick={() => setShowCreateDialog(true)} className="uppercase font-semibold">
            <Plus className="h-4 w-4 mr-2" />
            CREATE EXPENSE
          </Button>
          <Button variant="outline" onClick={exportExpenses} disabled={filteredExpenses.length === 0} className="uppercase font-semibold">
            <Download className="h-4 w-4 mr-2" />
            EXPORT CSV
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium uppercase">TOTAL EXPENSES</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">KES {totalExpenses.toFixed(2)}</div>
            <p className="text-xs text-muted-foreground uppercase">
              {filteredExpenses.length} TRANSACTIONS
            </p>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium uppercase">AVERAGE EXPENSE</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">KES {avgExpense.toFixed(2)}</div>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium uppercase">TOP CATEGORY</CardTitle>
            <TrendingDown className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-lg font-bold uppercase">
              {topReasons.length > 0 ? topReasons[0][0] : 'N/A'}
            </div>
            <p className="text-xs text-muted-foreground">
              {topReasons.length > 0 ? `KES ${topReasons[0][1].toFixed(2)}` : ''}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 uppercase font-semibold">
            <Filter className="h-5 w-5" />
            FILTERS
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-4">
            <div className="flex-1 min-w-[200px]">
              <Label htmlFor="search" className="uppercase font-semibold text-xs">SEARCH</Label>
              <Input
                id="search"
                placeholder="SEARCH BY REASON, DESCRIPTION, OR STAFF..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="uppercase"
              />
            </div>
            <div>
              <Label className="uppercase font-semibold text-xs">DATE RANGE</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className="w-[240px] justify-start text-left font-normal uppercase">
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {dateRange.from ? (
                      dateRange.to ? (
                        <>
                          {format(dateRange.from, "LLL dd, y")} -{" "}
                          {format(dateRange.to, "LLL dd, y")}
                        </>
                      ) : (
                        format(dateRange.from, "LLL dd, y")
                      )
                    ) : (
                      <span>PICK A DATE RANGE</span>
                    )}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    initialFocus
                    mode="range"
                    defaultMonth={dateRange.from}
                    selected={dateRange.from && dateRange.to ? { from: dateRange.from, to: dateRange.to } : undefined}
                    onSelect={setDateRange}
                    numberOfMonths={2}
                  />
                </PopoverContent>
              </Popover>
            </div>
            <div className="flex items-end">
              <Button 
                variant="outline" 
                onClick={() => {
                  setDateRange({});
                  setSearchTerm('');
                }}
                className="uppercase font-semibold"
              >
                CLEAR FILTERS
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Expenses Table */}
      <Card>
        <CardHeader>
          <CardTitle className="uppercase font-semibold">EXPENSE RECORDS</CardTitle>
        </CardHeader>
        <CardContent>
          <ScrollArea className="h-[400px]">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="uppercase font-semibold">DATE & TIME</TableHead>
                  <TableHead className="uppercase font-semibold">STAFF</TableHead>
                  <TableHead className="uppercase font-semibold">REASON</TableHead>
                  <TableHead className="uppercase font-semibold">DESCRIPTION</TableHead>
                  <TableHead className="text-right uppercase font-semibold">AMOUNT</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredExpenses.map((expense) => (
                  <TableRow key={expense.id}>
                    <TableCell>
                      {format(new Date(expense.created_at), 'dd/MM/yyyy HH:mm')}
                    </TableCell>
                    <TableCell>{expense.profiles?.full_name || 'UNKNOWN'}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="uppercase">{expense.reason}</Badge>
                    </TableCell>
                    <TableCell>{expense.description || '-'}</TableCell>
                    <TableCell className="text-right font-medium">
                      KES {Number(expense.amount).toFixed(2)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </ScrollArea>
          
          {filteredExpenses.length === 0 && (
            <div className="text-center py-8 text-gray-500 uppercase">
              NO EXPENSES FOUND MATCHING THE CURRENT FILTERS.
            </div>
          )}
        </CardContent>
      </Card>

      {/* Create Expense Dialog */}
      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="uppercase font-semibold">CREATE NEW EXPENSE</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label className="uppercase font-semibold text-xs">REASON *</Label>
              <Select value={newExpense.reason} onValueChange={(v) => setNewExpense({ ...newExpense, reason: v })}>
                <SelectTrigger className="uppercase">
                  <SelectValue placeholder="SELECT REASON" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="petty_cash" className="uppercase">PETTY CASH</SelectItem>
                  <SelectItem value="supplies" className="uppercase">SUPPLIES</SelectItem>
                  <SelectItem value="utilities" className="uppercase">UTILITIES</SelectItem>
                  <SelectItem value="transport" className="uppercase">TRANSPORT</SelectItem>
                  <SelectItem value="maintenance" className="uppercase">MAINTENANCE</SelectItem>
                  <SelectItem value="other" className="uppercase">OTHER</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="uppercase font-semibold text-xs">AMOUNT (KES) *</Label>
              <Input
                type="number"
                min="0"
                step="0.01"
                value={newExpense.amount}
                onChange={(e) => setNewExpense({ ...newExpense, amount: e.target.value })}
                placeholder="0.00"
              />
            </div>
            <div>
              <Label className="uppercase font-semibold text-xs">DESCRIPTION</Label>
              <Textarea
                value={newExpense.description}
                onChange={(e) => setNewExpense({ ...newExpense, description: e.target.value })}
                placeholder="ENTER DESCRIPTION..."
                className="uppercase"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreateDialog(false)} className="uppercase font-semibold">
              CANCEL
            </Button>
            <Button onClick={handleCreateExpense} disabled={isSubmitting} className="uppercase font-semibold">
              {isSubmitting ? "CREATING..." : "CREATE EXPENSE"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};