import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Receipt, Download, Calculator, AlertTriangle } from 'lucide-react';
import { format, startOfMonth, endOfMonth } from 'date-fns';

interface TaxEntry {
  id: string;
  tax_type: string;
  tax_rate: number;
  transaction_date: string;
  reference_type: string;
  taxable_amount: number;
  tax_amount: number;
  is_collected: boolean;
  is_payable: boolean;
}

interface TaxSummary {
  tax_type: string;
  tax_rate: number;
  taxable_total: number;
  tax_collected: number;
  tax_payable: number;
  net_tax: number;
}

export const TaxLedger: React.FC = () => {
  const [taxEntries, setTaxEntries] = useState<TaxEntry[]>([]);
  const [taxSummary, setTaxSummary] = useState<TaxSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [dateFrom, setDateFrom] = useState(startOfMonth(new Date()).toISOString().split('T')[0]);
  const [dateTo, setDateTo] = useState(new Date().toISOString().split('T')[0]);

  const { toast } = useToast();
  const { selectedCompany } = useAuth();

  useEffect(() => {
    if (selectedCompany?.id) {
      fetchTaxData();
    }
  }, [selectedCompany, dateFrom, dateTo]);

  const fetchTaxData = async () => {
    if (!selectedCompany?.id) return;
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('tax_ledger')
        .select('*')
        .eq('company_id', selectedCompany.id)
        .gte('transaction_date', dateFrom)
        .lte('transaction_date', dateTo)
        .order('transaction_date', { ascending: false });

      if (error) throw error;
      setTaxEntries(data || []);
      calculateSummary(data || []);
    } catch (error) {
      console.error('Error fetching tax data:', error);
    } finally {
      setLoading(false);
    }
  };

  const calculateSummary = (data: TaxEntry[]) => {
    const byType: Record<string, TaxSummary> = {};

    data.forEach(entry => {
      const key = `${entry.tax_type}-${entry.tax_rate}`;
      if (!byType[key]) {
        byType[key] = {
          tax_type: entry.tax_type,
          tax_rate: entry.tax_rate,
          taxable_total: 0,
          tax_collected: 0,
          tax_payable: 0,
          net_tax: 0,
        };
      }
      byType[key].taxable_total += Number(entry.taxable_amount);
      if (entry.is_collected) {
        byType[key].tax_collected += Number(entry.tax_amount);
      }
      if (entry.is_payable) {
        byType[key].tax_payable += Number(entry.tax_amount);
      }
    });

    Object.values(byType).forEach(s => {
      s.net_tax = s.tax_collected - s.tax_payable;
    });

    setTaxSummary(Object.values(byType));
  };

  const totalCollected = taxSummary.reduce((sum, s) => sum + s.tax_collected, 0);
  const totalPayable = taxSummary.reduce((sum, s) => sum + s.tax_payable, 0);
  const netTax = totalCollected - totalPayable;

  const exportData = () => {
    const csv = 'DATE,TAX TYPE,RATE,REF TYPE,TAXABLE,TAX AMOUNT,COLLECTED,PAYABLE\n' +
      taxEntries.map(e => 
        `${e.transaction_date},${e.tax_type},${e.tax_rate}%,${e.reference_type},${e.taxable_amount.toFixed(2)},${e.tax_amount.toFixed(2)},${e.is_collected ? 'YES' : 'NO'},${e.is_payable ? 'YES' : 'NO'}`
      ).join('\n');

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tax_ledger_${format(new Date(), 'yyyy-MM-dd')}.csv`;
    a.click();
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold uppercase flex items-center gap-2">
          <Receipt className="h-4 w-4" />
          TAX LEDGER
        </h2>
        <Button size="sm" variant="outline" onClick={exportData} className="h-7 text-xs uppercase">
          <Download className="h-3 w-3 mr-1" /> EXPORT
        </Button>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-2">
          <div className="flex gap-2 items-end">
            <div>
              <Label className="text-xs uppercase">FROM</Label>
              <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="h-7 text-xs w-32" />
            </div>
            <div>
              <Label className="text-xs uppercase">TO</Label>
              <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="h-7 text-xs w-32" />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Summary Cards */}
      <div className="grid grid-cols-3 gap-2">
        <Card>
          <CardContent className="p-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground uppercase">TAX COLLECTED</p>
                <p className="text-xl font-bold text-green-600">KES {totalCollected.toLocaleString()}</p>
              </div>
              <Calculator className="h-6 w-6 text-green-600" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground uppercase">TAX PAYABLE</p>
                <p className="text-xl font-bold text-red-600">KES {totalPayable.toLocaleString()}</p>
              </div>
              <AlertTriangle className="h-6 w-6 text-red-600" />
            </div>
          </CardContent>
        </Card>
        <Card className={netTax >= 0 ? 'border-green-200' : 'border-red-200'}>
          <CardContent className="p-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground uppercase">NET TAX {netTax >= 0 ? 'OWED TO GOV' : 'REFUND DUE'}</p>
                <p className={`text-xl font-bold ${netTax >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                  KES {Math.abs(netTax).toLocaleString()}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tax Summary by Type */}
      <Card>
        <CardHeader className="p-2">
          <CardTitle className="text-xs uppercase">TAX SUMMARY BY TYPE</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>TAX TYPE</TableHead>
                <TableHead className="text-right">RATE</TableHead>
                <TableHead className="text-right">TAXABLE</TableHead>
                <TableHead className="text-right">COLLECTED</TableHead>
                <TableHead className="text-right">PAYABLE</TableHead>
                <TableHead className="text-right">NET</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {taxSummary.map((s, i) => (
                <TableRow key={i}>
                  <TableCell className="font-medium text-xs uppercase">{s.tax_type}</TableCell>
                  <TableCell className="text-right text-xs">{s.tax_rate}%</TableCell>
                  <TableCell className="text-right text-xs">KES {s.taxable_total.toFixed(2)}</TableCell>
                  <TableCell className="text-right text-xs text-green-600">KES {s.tax_collected.toFixed(2)}</TableCell>
                  <TableCell className="text-right text-xs text-red-600">KES {s.tax_payable.toFixed(2)}</TableCell>
                  <TableCell className={`text-right text-xs font-bold ${s.net_tax >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                    KES {s.net_tax.toFixed(2)}
                  </TableCell>
                </TableRow>
              ))}
              {taxSummary.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-4 text-muted-foreground text-xs uppercase">
                    NO TAX DATA FOR SELECTED PERIOD
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Detailed Entries */}
      <Card>
        <CardHeader className="p-2">
          <CardTitle className="text-xs uppercase">TAX TRANSACTIONS</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <ScrollArea className="h-[250px]">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>DATE</TableHead>
                  <TableHead>TYPE</TableHead>
                  <TableHead>REF</TableHead>
                  <TableHead className="text-right">TAXABLE</TableHead>
                  <TableHead className="text-right">TAX</TableHead>
                  <TableHead>STATUS</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {taxEntries.map((entry) => (
                  <TableRow key={entry.id}>
                    <TableCell className="text-xs">{format(new Date(entry.transaction_date), 'dd/MM/yyyy')}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="text-xs">{entry.tax_type} {entry.tax_rate}%</Badge>
                    </TableCell>
                    <TableCell className="text-xs uppercase">{entry.reference_type}</TableCell>
                    <TableCell className="text-right text-xs">KES {Number(entry.taxable_amount).toFixed(2)}</TableCell>
                    <TableCell className="text-right text-xs font-medium">KES {Number(entry.tax_amount).toFixed(2)}</TableCell>
                    <TableCell>
                      {entry.is_collected && <Badge className="text-xs bg-green-100 text-green-800">COLLECTED</Badge>}
                      {entry.is_payable && <Badge className="text-xs bg-red-100 text-red-800 ml-1">PAYABLE</Badge>}
                    </TableCell>
                  </TableRow>
                ))}
                {taxEntries.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8 text-muted-foreground text-xs uppercase">
                      NO TAX ENTRIES FOUND
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </ScrollArea>
        </CardContent>
      </Card>
    </div>
  );
};
