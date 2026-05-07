import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { AlertCircle, CheckCircle, TrendingDown, TrendingUp, Printer } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { format } from 'date-fns';
import { logAudit } from '@/lib/auditLog';

interface EODSubmissionFormProps {
  onSubmit?: () => void;
}

export const EODSubmissionForm: React.FC<EODSubmissionFormProps> = ({ onSubmit }) => {
  const { profile, selectedCompany } = useAuth();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [actualCash, setActualCash] = useState('');
  const [varianceReason, setVarianceReason] = useState('');
  const [salesData, setSalesData] = useState({
    cashSales: 0,
    mpesaSales: 0,
    bankSales: 0,
    creditSales: 0,
    totalSales: 0,
    totalExpenses: 0,
    expectedCash: 0,
  });
  const [existingSubmission, setExistingSubmission] = useState<any>(null);

  useEffect(() => {
    if (profile?.company_id) {
      fetchTodaysSalesData();
      checkExistingSubmission();
    }
  }, [profile]);

  const fetchTodaysSalesData = async () => {
    if (!profile?.company_id) return;

    setLoading(true);
    try {
      const today = new Date().toISOString().split('T')[0];

      const { data: sales, error: salesError } = await supabase
        .from('sales')
        .select('*')
        .eq('company_id', profile.company_id)
        .eq('cashier_id', profile.id)
        .gte('created_at', `${today}T00:00:00`)
        .lte('created_at', `${today}T23:59:59`);

      if (salesError) throw salesError;

      const { data: expenses, error: expensesError } = await supabase
        .from('expenses')
        .select('*')
        .eq('company_id', profile.company_id)
        .eq('cashier_id', profile.id)
        .gte('created_at', `${today}T00:00:00`)
        .lte('created_at', `${today}T23:59:59`);

      if (expensesError) throw expensesError;

      const cashSales = sales?.filter(s => s.payment_method === 'cash').reduce((sum, s) => sum + Number(s.total_amount), 0) || 0;
      const mpesaSales = sales?.filter(s => s.payment_method === 'mpesa').reduce((sum, s) => sum + Number(s.total_amount), 0) || 0;
      const bankSales = sales?.filter(s => s.payment_method === 'bank').reduce((sum, s) => sum + Number(s.total_amount), 0) || 0;
      const totalSales = cashSales + mpesaSales + bankSales;
      const totalExpenses = expenses?.reduce((sum, e) => sum + Number(e.amount), 0) || 0;
      const expectedCash = cashSales - totalExpenses;

      setSalesData({
        cashSales,
        mpesaSales,
        bankSales,
        creditSales: 0,
        totalSales,
        totalExpenses,
        expectedCash,
      });
    } catch (error) {
      console.error('Error fetching sales data:', error);
    } finally {
      setLoading(false);
    }
  };

  const checkExistingSubmission = async () => {
    if (!profile?.company_id || !profile?.id) return;

    try {
      const today = new Date().toISOString().split('T')[0];
      const { data, error } = await supabase
        .from('eod_submissions')
        .select('*')
        .eq('company_id', profile.company_id)
        .eq('cashier_id', profile.id)
        .eq('submission_date', today)
        .maybeSingle();

      if (error) throw error;
      setExistingSubmission(data);
    } catch (error) {
      console.error('Error checking submission:', error);
    }
  };

  const calculateVariance = () => {
    const actual = parseFloat(actualCash) || 0;
    const expected = salesData.expectedCash;
    return actual - expected;
  };

  const generateZReport = (eodData: any) => {
    const companyData = selectedCompany as any;
    const now = new Date();
    const html = `<!DOCTYPE html><html><head><title>Z-REPORT</title>
      <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: 'Courier New', monospace; font-size: 12px; padding: 10px; max-width: 300px; margin: 0 auto; }
        .header { text-align: center; margin-bottom: 10px; }
        .company-name { font-size: 16px; font-weight: bold; }
        .divider { border-top: 1px dashed #000; margin: 8px 0; }
        .row { display: flex; justify-content: space-between; margin: 3px 0; }
        .total { font-weight: bold; font-size: 14px; }
        .footer { text-align: center; margin-top: 15px; font-size: 10px; }
        @media print { body { margin: 0; padding: 5px; } @page { margin: 0; } }
      </style>
    </head><body>
      <div class="header">
        <div class="company-name">${companyData?.name?.toUpperCase() || 'COMPANY'}</div>
        ${companyData?.pin_number ? `<div style="font-size:10px">PIN: ${companyData.pin_number}</div>` : ''}
        ${companyData?.address ? `<div style="font-size:10px">${companyData.address}</div>` : ''}
        ${companyData?.customer_service_phone ? `<div style="font-size:10px">TEL: ${companyData.customer_service_phone}</div>` : ''}
      </div>
      <div class="divider"></div>
      <div class="header">
        <div style="font-weight:bold;font-size:14px">Z - REPORT</div>
        <div style="font-size:10px">${format(now, 'dd/MM/yyyy HH:mm:ss')}</div>
        <div style="font-size:10px">Cashier: ${profile?.full_name || 'N/A'}</div>
      </div>
      <div class="divider"></div>
      <div class="row"><span>CASH SALES:</span><span>KES ${eodData.cashSales.toFixed(2)}</span></div>
      <div class="row"><span>M-PESA SALES:</span><span>KES ${eodData.mpesaSales.toFixed(2)}</span></div>
      <div class="row"><span>BANK SALES:</span><span>KES ${eodData.bankSales.toFixed(2)}</span></div>
      <div class="divider"></div>
      <div class="row total"><span>TOTAL SALES:</span><span>KES ${eodData.totalSales.toFixed(2)}</span></div>
      <div class="row"><span>TOTAL EXPENSES:</span><span>KES ${eodData.totalExpenses.toFixed(2)}</span></div>
      <div class="divider"></div>
      <div class="row"><span>EXPECTED CASH:</span><span>KES ${eodData.expectedCash.toFixed(2)}</span></div>
      <div class="row"><span>ACTUAL CASH:</span><span>KES ${eodData.actualCash.toFixed(2)}</span></div>
      ${eodData.shortage > 0 ? `<div class="row" style="color:red"><span>SHORTAGE:</span><span>KES ${eodData.shortage.toFixed(2)}</span></div>` : ''}
      ${eodData.excess > 0 ? `<div class="row" style="color:green"><span>EXCESS:</span><span>KES ${eodData.excess.toFixed(2)}</span></div>` : ''}
      ${eodData.varianceReason ? `<div class="divider"></div><div style="font-size:10px"><b>Reason:</b> ${eodData.varianceReason}</div>` : ''}
      <div class="divider"></div>
      <div class="footer">
        <div>*** END OF Z-REPORT ***</div>
        <div style="margin-top:4px;color:#666">Powered by GB PAWA POS</div>
      </div>
      <script>window.onload=function(){window.print();}</script>
    </body></html>`;

    const printWindow = window.open('', '', 'width=350,height=600');
    if (printWindow) {
      printWindow.document.write(html);
      printWindow.document.close();
    }
  };

  const handleSubmit = async () => {
    if (!profile?.id || !profile?.company_id) return;

    const actual = parseFloat(actualCash);
    if (isNaN(actual)) {
      toast({ title: "ERROR", description: "Please enter valid cash amount", variant: "destructive" });
      return;
    }

    // Block EOD if there are pending held bills or uncomplicated (pending) sales
    try {
      const { data: pendingBills } = await supabase
        .from('held_bills')
        .select('id, bill_number')
        .eq('company_id', profile.company_id)
        .eq('status', 'held');

      if (pendingBills && pendingBills.length > 0) {
        toast({ 
          title: "CANNOT SUBMIT EOD", 
          description: `${pendingBills.length} held bill(s) pending: ${pendingBills.map(b => b.bill_number).join(', ')}. Complete or delete them first.`, 
          variant: "destructive" 
        });
        return;
      }

      const today2 = new Date().toISOString().split('T')[0];
      const { data: pendingSales } = await (supabase
        .from('sales')
        .select('id')
        .eq('company_id', profile.company_id)
        .eq('cashier_id', profile.id) as any)
        .eq('status', 'pending')
        .gte('created_at', `${today2}T00:00:00`)
        .lte('created_at', `${today2}T23:59:59`)
        .limit(1);

      if (pendingSales && pendingSales.length > 0) {
        toast({ 
          title: "CANNOT SUBMIT EOD", 
          description: "There are incomplete/pending sales. Complete or void them first.", 
          variant: "destructive" 
        });
        return;
      }
    } catch {}

    const variance = calculateVariance();
    if (variance !== 0 && !varianceReason.trim()) {
      toast({ title: "REASON REQUIRED", description: "Please provide a reason for the shortage/excess", variant: "destructive" });
      return;
    }

    setSubmitting(true);
    try {
      const shortage = variance < 0 ? Math.abs(variance) : 0;
      const excess = variance > 0 ? variance : 0;

      const { error } = await supabase
        .from('eod_submissions')
        .insert({
          company_id: profile.company_id,
          shift_id: null,
          cashier_id: profile.id,
          expected_cash: salesData.expectedCash,
          actual_cash: actual,
          cash_sales: salesData.cashSales,
          mpesa_sales: salesData.mpesaSales,
          bank_sales: salesData.bankSales,
          credit_sales: salesData.creditSales,
          total_sales: salesData.totalSales,
          total_expenses: salesData.totalExpenses,
          shortage,
          excess,
          variance_reason: varianceReason || null,
          status: 'approved',
        });

      if (error) throw error;

      // Audit log
      await logAudit({
        action: 'CREATE',
        entityType: 'eod_submission',
        newValues: { totalSales: salesData.totalSales, actualCash: actual, shortage, excess },
        companyId: profile.company_id,
      });

      // Generate and print Z-Report automatically
      generateZReport({
        cashSales: salesData.cashSales,
        mpesaSales: salesData.mpesaSales,
        bankSales: salesData.bankSales,
        totalSales: salesData.totalSales,
        totalExpenses: salesData.totalExpenses,
        expectedCash: salesData.expectedCash,
        actualCash: actual,
        shortage,
        excess,
        varianceReason: varianceReason || null,
      });

      toast({ title: "EOD COMPLETE", description: "Z-Report generated and printed." });

      setActualCash('');
      setVarianceReason('');
      checkExistingSubmission();
      onSubmit?.();
    } catch (error) {
      console.error('Error submitting EOD:', error);
      toast({ title: "ERROR", description: "Failed to submit EOD", variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  const variance = calculateVariance();

  if (loading) {
    return <div className="p-4 text-center text-xs">Loading sales data...</div>;
  }

  if (existingSubmission) {
    return (
      <Card>
        <CardHeader className="py-2 px-3">
          <CardTitle className="text-sm uppercase flex items-center gap-2">
            <CheckCircle className="h-4 w-4 text-green-600" />
            EOD COMPLETED
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs">Status:</span>
            <Badge variant="default" className="uppercase text-xs bg-green-600">
              COMPLETED
            </Badge>
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div>
              <span className="text-muted-foreground">Expected:</span>
              <span className="font-bold ml-1">KES {Number(existingSubmission.expected_cash).toFixed(2)}</span>
            </div>
            <div>
              <span className="text-muted-foreground">Actual:</span>
              <span className="font-bold ml-1">KES {Number(existingSubmission.actual_cash).toFixed(2)}</span>
            </div>
          </div>
          {(existingSubmission.shortage > 0 || existingSubmission.excess > 0) && (
            <div className={`p-2 rounded text-xs ${existingSubmission.shortage > 0 ? 'bg-red-50 text-red-700' : 'bg-green-50 text-green-700'}`}>
              {existingSubmission.shortage > 0 ? (
                <div className="flex items-center gap-1">
                  <TrendingDown className="h-3 w-3" />
                  SHORTAGE: KES {Number(existingSubmission.shortage).toFixed(2)}
                </div>
              ) : (
                <div className="flex items-center gap-1">
                  <TrendingUp className="h-3 w-3" />
                  EXCESS: KES {Number(existingSubmission.excess).toFixed(2)}
                </div>
              )}
            </div>
          )}
          <Button 
            variant="outline" 
            size="sm"
            className="w-full text-xs uppercase"
            onClick={() => generateZReport({
              cashSales: Number(existingSubmission.cash_sales),
              mpesaSales: Number(existingSubmission.mpesa_sales),
              bankSales: Number(existingSubmission.bank_sales),
              totalSales: Number(existingSubmission.total_sales),
              totalExpenses: Number(existingSubmission.total_expenses),
              expectedCash: Number(existingSubmission.expected_cash),
              actualCash: Number(existingSubmission.actual_cash),
              shortage: Number(existingSubmission.shortage),
              excess: Number(existingSubmission.excess),
              varianceReason: existingSubmission.variance_reason,
            })}
          >
            <Printer className="h-3 w-3 mr-1" /> REPRINT Z-REPORT
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="py-2 px-3">
        <CardTitle className="text-sm uppercase">END OF DAY - GENERATE Z-REPORT</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Sales Summary */}
        <div className="grid grid-cols-2 gap-2">
          <div className="p-2 bg-green-50 rounded">
            <div className="text-xs text-muted-foreground uppercase">CASH SALES</div>
            <div className="text-sm font-bold text-green-600">KES {salesData.cashSales.toFixed(2)}</div>
          </div>
          <div className="p-2 bg-blue-50 rounded">
            <div className="text-xs text-muted-foreground uppercase">M-PESA SALES</div>
            <div className="text-sm font-bold text-blue-600">KES {salesData.mpesaSales.toFixed(2)}</div>
          </div>
          <div className="p-2 bg-purple-50 rounded">
            <div className="text-xs text-muted-foreground uppercase">BANK SALES</div>
            <div className="text-sm font-bold text-purple-600">KES {salesData.bankSales.toFixed(2)}</div>
          </div>
          <div className="p-2 bg-red-50 rounded">
            <div className="text-xs text-muted-foreground uppercase">EXPENSES</div>
            <div className="text-sm font-bold text-red-600">KES {salesData.totalExpenses.toFixed(2)}</div>
          </div>
        </div>

        <Separator />

        {/* Expected Cash */}
        <div className="p-3 bg-muted rounded">
          <div className="flex justify-between items-center">
            <span className="text-xs uppercase font-semibold">EXPECTED CASH IN HAND</span>
            <span className="text-lg font-bold">KES {salesData.expectedCash.toFixed(2)}</span>
          </div>
          <div className="text-xs text-muted-foreground mt-1">
            (Cash Sales - Expenses = {salesData.cashSales.toFixed(2)} - {salesData.totalExpenses.toFixed(2)})
          </div>
        </div>

        {/* Actual Cash Input */}
        <div className="space-y-2">
          <Label className="text-xs uppercase font-semibold">ACTUAL CASH IN HAND</Label>
          <Input
            type="number"
            step="0.01"
            value={actualCash}
            onChange={(e) => setActualCash(e.target.value)}
            placeholder="Enter actual cash amount"
            className="h-10"
          />
        </div>

        {/* Variance Display */}
        {actualCash && (
          <div className={`p-3 rounded flex items-center gap-2 ${
            variance < 0 ? 'bg-red-100 text-red-700' : 
            variance > 0 ? 'bg-green-100 text-green-700' : 
            'bg-gray-100 text-gray-700'
          }`}>
            {variance < 0 ? (
              <>
                <TrendingDown className="h-4 w-4" />
                <span className="text-sm font-bold uppercase">SHORTAGE: KES {Math.abs(variance).toFixed(2)}</span>
              </>
            ) : variance > 0 ? (
              <>
                <TrendingUp className="h-4 w-4" />
                <span className="text-sm font-bold uppercase">EXCESS: KES {variance.toFixed(2)}</span>
              </>
            ) : (
              <>
                <CheckCircle className="h-4 w-4" />
                <span className="text-sm font-bold uppercase">CASH BALANCED</span>
              </>
            )}
          </div>
        )}

        {/* Variance Reason */}
        {actualCash && variance !== 0 && (
          <div className="space-y-2">
            <Label className="text-xs uppercase font-semibold flex items-center gap-1">
              <AlertCircle className="h-3 w-3 text-red-500" />
              REASON FOR {variance < 0 ? 'SHORTAGE' : 'EXCESS'} (REQUIRED)
            </Label>
            <Textarea
              value={varianceReason}
              onChange={(e) => setVarianceReason(e.target.value)}
              placeholder="Explain the variance..."
              className="min-h-16 text-xs"
            />
          </div>
        )}

        <Button 
          onClick={handleSubmit} 
          disabled={submitting || !actualCash || (variance !== 0 && !varianceReason.trim())}
          className="w-full uppercase font-semibold"
        >
          <Printer className="h-4 w-4 mr-1" />
          {submitting ? 'PROCESSING...' : 'CLOSE DAY & GENERATE Z-REPORT'}
        </Button>
      </CardContent>
    </Card>
  );
};
