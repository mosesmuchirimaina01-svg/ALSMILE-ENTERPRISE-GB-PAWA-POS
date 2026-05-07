import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Separator } from '@/components/ui/separator';
import { CheckCircle, XCircle, Eye, Calendar, TrendingDown, TrendingUp, Printer } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { format } from 'date-fns';
import { PrintableHeader } from '@/components/shared/PrintableHeader';

interface EODSubmission {
  id: string;
  cashier_id: string;
  submission_date: string;
  expected_cash: number;
  actual_cash: number;
  cash_sales: number;
  mpesa_sales: number;
  bank_sales: number;
  credit_sales: number;
  total_sales: number;
  total_expenses: number;
  shortage: number;
  excess: number;
  variance_reason: string | null;
  status: string;
  approved_by: string | null;
  approved_at: string | null;
  approval_notes: string | null;
  created_at: string;
  cashier?: { full_name: string };
}

export const EODApprovals: React.FC = () => {
  const { profile, selectedCompany } = useAuth();
  const { toast } = useToast();
  const [submissions, setSubmissions] = useState<EODSubmission[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSubmission, setSelectedSubmission] = useState<EODSubmission | null>(null);
  const [showDetailsDialog, setShowDetailsDialog] = useState(false);
  const [showApproveDialog, setShowApproveDialog] = useState(false);
  const [approvalNotes, setApprovalNotes] = useState('');
  const [processing, setProcessing] = useState(false);
  const [dateFilter, setDateFilter] = useState(new Date().toISOString().split('T')[0]);
  const [statusFilter, setStatusFilter] = useState<string>('all');

  useEffect(() => {
    if (profile?.company_id) {
      fetchSubmissions();
    }
  }, [profile, dateFilter, statusFilter]);

  const fetchSubmissions = async () => {
    if (!profile?.company_id) return;

    setLoading(true);
    try {
      let query = supabase
        .from('eod_submissions')
        .select(`
          *,
          cashier:profiles!eod_submissions_cashier_id_fkey(full_name)
        `)
        .eq('company_id', profile.company_id)
        .eq('submission_date', dateFilter)
        .order('created_at', { ascending: false });

      if (statusFilter !== 'all') {
        query = query.eq('status', statusFilter);
      }

      const { data, error } = await query;

      if (error) throw error;
      setSubmissions(data || []);
    } catch (error) {
      console.error('Error fetching submissions:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async (approved: boolean) => {
    if (!selectedSubmission || !profile?.id) return;

    setProcessing(true);
    try {
      const { error } = await supabase
        .from('eod_submissions')
        .update({
          status: approved ? 'approved' : 'rejected',
          approved_by: profile.id,
          approved_at: new Date().toISOString(),
          approval_notes: approvalNotes || null,
        })
        .eq('id', selectedSubmission.id);

      if (error) throw error;

      toast({
        title: approved ? 'APPROVED' : 'REJECTED',
        description: `EOD submission has been ${approved ? 'approved' : 'rejected'}`,
      });

      setShowApproveDialog(false);
      setApprovalNotes('');
      fetchSubmissions();
    } catch (error) {
      console.error('Error updating submission:', error);
      toast({
        title: 'ERROR',
        description: 'Failed to update submission',
        variant: 'destructive',
      });
    } finally {
      setProcessing(false);
    }
  };

  const printEODReport = () => {
    window.print();
  };

  // Calculate summary totals
  const approvedSubmissions = submissions.filter(s => s.status === 'approved');
  const totalBanked = approvedSubmissions.reduce((sum, s) => sum + Number(s.cash_sales) + Number(s.mpesa_sales) + Number(s.bank_sales), 0);
  const totalShortages = approvedSubmissions.reduce((sum, s) => sum + Number(s.shortage), 0);
  const totalExcess = approvedSubmissions.reduce((sum, s) => sum + Number(s.excess), 0);

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold uppercase">EOD APPROVALS</h2>
        <div className="flex items-center gap-2">
          <Calendar className="h-4 w-4" />
          <Input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="h-8 w-36 text-xs"
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-8 px-2 border rounded text-xs"
          >
            <option value="all">ALL STATUS</option>
            <option value="pending">PENDING</option>
            <option value="approved">APPROVED</option>
            <option value="rejected">REJECTED</option>
          </select>
          <Button size="sm" onClick={fetchSubmissions} className="h-8 text-xs uppercase">
            REFRESH
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-3 text-center">
            <div className="text-xs text-muted-foreground uppercase">SUBMISSIONS</div>
            <div className="text-xl font-bold">{submissions.length}</div>
          </CardContent>
        </Card>
        <Card className="border-green-500">
          <CardContent className="p-3 text-center">
            <div className="text-xs text-muted-foreground uppercase">APPROVED</div>
            <div className="text-xl font-bold text-green-600">{approvedSubmissions.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3 text-center">
            <div className="text-xs text-muted-foreground uppercase">TOTAL BANKED</div>
            <div className="text-lg font-bold">KES {totalBanked.toFixed(2)}</div>
          </CardContent>
        </Card>
        <Card className="border-red-500">
          <CardContent className="p-3 text-center">
            <div className="text-xs text-muted-foreground uppercase">TOTAL SHORTAGES</div>
            <div className="text-lg font-bold text-red-600">KES {totalShortages.toFixed(2)}</div>
          </CardContent>
        </Card>
      </div>

      {/* Submissions Table */}
      <Card>
        <CardHeader className="py-2 px-3 flex flex-row items-center justify-between">
          <CardTitle className="text-sm uppercase">EOD SUBMISSIONS</CardTitle>
          {approvedSubmissions.length > 0 && (
            <Button size="sm" variant="outline" onClick={printEODReport} className="h-7 text-xs">
              <Printer className="h-3 w-3 mr-1" />
              PRINT REPORT
            </Button>
          )}
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-4 text-center text-xs">Loading...</div>
          ) : submissions.length === 0 ? (
            <div className="p-4 text-center text-xs text-muted-foreground">
              No EOD submissions for selected date
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="text-xs">
                  <TableHead className="uppercase">CASHIER</TableHead>
                  <TableHead className="uppercase">STATUS</TableHead>
                  <TableHead className="uppercase text-right">EXPECTED</TableHead>
                  <TableHead className="uppercase text-right">ACTUAL</TableHead>
                  <TableHead className="uppercase text-right">VARIANCE</TableHead>
                  <TableHead className="uppercase text-right">TOTAL SALES</TableHead>
                  <TableHead className="uppercase text-right">ACTIONS</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {submissions.map((submission) => {
                  const variance = Number(submission.actual_cash) - Number(submission.expected_cash);
                  return (
                    <TableRow key={submission.id} className="text-xs">
                      <TableCell className="font-medium">
                        {submission.cashier?.full_name || 'Unknown'}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={submission.status === 'approved' ? 'default' : submission.status === 'rejected' ? 'destructive' : 'secondary'}
                          className={`uppercase text-xs ${submission.status === 'approved' ? 'bg-green-600' : ''}`}
                        >
                          {submission.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        KES {Number(submission.expected_cash).toFixed(2)}
                      </TableCell>
                      <TableCell className="text-right">
                        KES {Number(submission.actual_cash).toFixed(2)}
                      </TableCell>
                      <TableCell className={`text-right font-bold ${variance < 0 ? 'text-red-600' : variance > 0 ? 'text-green-600' : ''}`}>
                        {variance !== 0 && (
                          <>
                            {variance < 0 ? <TrendingDown className="h-3 w-3 inline mr-1" /> : <TrendingUp className="h-3 w-3 inline mr-1" />}
                          </>
                        )}
                        KES {Math.abs(variance).toFixed(2)}
                      </TableCell>
                      <TableCell className="text-right">
                        KES {Number(submission.total_sales).toFixed(2)}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setSelectedSubmission(submission);
                              setShowDetailsDialog(true);
                            }}
                            className="h-6 text-xs"
                          >
                            <Eye className="h-3 w-3 mr-1" />
                            VIEW
                          </Button>
                          {submission.status === 'pending' && (
                            <Button
                              size="sm"
                              onClick={() => {
                                setSelectedSubmission(submission);
                                setShowApproveDialog(true);
                              }}
                              className="h-6 text-xs bg-green-600 hover:bg-green-700"
                            >
                              REVIEW
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Details Dialog */}
      <Dialog open={showDetailsDialog} onOpenChange={setShowDetailsDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="uppercase">EOD SUBMISSION DETAILS</DialogTitle>
          </DialogHeader>
          {selectedSubmission && (
            <div className="space-y-4 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs">Cashier</Label>
                  <div className="font-bold">{selectedSubmission.cashier?.full_name}</div>
                </div>
                <div>
                  <Label className="text-xs">Date</Label>
                  <div>{format(new Date(selectedSubmission.submission_date), 'dd/MM/yyyy')}</div>
                </div>
              </div>
              <Separator />
              <div className="grid grid-cols-2 gap-3">
                <div className="p-2 bg-green-50 rounded">
                  <div className="text-xs text-muted-foreground">CASH SALES</div>
                  <div className="font-bold">KES {Number(selectedSubmission.cash_sales).toFixed(2)}</div>
                </div>
                <div className="p-2 bg-blue-50 rounded">
                  <div className="text-xs text-muted-foreground">M-PESA</div>
                  <div className="font-bold">KES {Number(selectedSubmission.mpesa_sales).toFixed(2)}</div>
                </div>
                <div className="p-2 bg-purple-50 rounded">
                  <div className="text-xs text-muted-foreground">BANK</div>
                  <div className="font-bold">KES {Number(selectedSubmission.bank_sales).toFixed(2)}</div>
                </div>
                <div className="p-2 bg-red-50 rounded">
                  <div className="text-xs text-muted-foreground">EXPENSES</div>
                  <div className="font-bold">KES {Number(selectedSubmission.total_expenses).toFixed(2)}</div>
                </div>
              </div>
              <Separator />
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs">Expected Cash</Label>
                  <div className="font-bold">KES {Number(selectedSubmission.expected_cash).toFixed(2)}</div>
                </div>
                <div>
                  <Label className="text-xs">Actual Cash</Label>
                  <div className="font-bold">KES {Number(selectedSubmission.actual_cash).toFixed(2)}</div>
                </div>
              </div>
              {(selectedSubmission.shortage > 0 || selectedSubmission.excess > 0) && (
                <div className={`p-3 rounded ${selectedSubmission.shortage > 0 ? 'bg-red-100' : 'bg-green-100'}`}>
                  <div className="font-bold flex items-center gap-1">
                    {selectedSubmission.shortage > 0 ? (
                      <><TrendingDown className="h-4 w-4" /> SHORTAGE: KES {Number(selectedSubmission.shortage).toFixed(2)}</>
                    ) : (
                      <><TrendingUp className="h-4 w-4" /> EXCESS: KES {Number(selectedSubmission.excess).toFixed(2)}</>
                    )}
                  </div>
                  {selectedSubmission.variance_reason && (
                    <div className="text-xs mt-1">Reason: {selectedSubmission.variance_reason}</div>
                  )}
                </div>
              )}
              {selectedSubmission.approval_notes && (
                <div className="p-2 bg-muted rounded">
                  <Label className="text-xs">Approval Notes</Label>
                  <div className="text-xs mt-1">{selectedSubmission.approval_notes}</div>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Approve/Reject Dialog */}
      <Dialog open={showApproveDialog} onOpenChange={setShowApproveDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="uppercase">REVIEW EOD SUBMISSION</DialogTitle>
          </DialogHeader>
          {selectedSubmission && (
            <div className="space-y-4">
              <div className="p-3 bg-muted rounded">
                <div className="text-sm">
                  <strong>{selectedSubmission.cashier?.full_name}</strong>
                </div>
                <div className="text-xs mt-1">
                  Variance: {Number(selectedSubmission.actual_cash) - Number(selectedSubmission.expected_cash) >= 0 ? '+' : ''}
                  KES {(Number(selectedSubmission.actual_cash) - Number(selectedSubmission.expected_cash)).toFixed(2)}
                </div>
              </div>
              <div className="space-y-2">
                <Label className="text-xs uppercase">APPROVAL NOTES (OPTIONAL)</Label>
                <Textarea
                  value={approvalNotes}
                  onChange={(e) => setApprovalNotes(e.target.value)}
                  placeholder="Add notes..."
                  className="min-h-16 text-xs"
                />
              </div>
              <div className="flex gap-2">
                <Button
                  variant="destructive"
                  onClick={() => handleApprove(false)}
                  disabled={processing}
                  className="flex-1 uppercase"
                >
                  <XCircle className="h-4 w-4 mr-1" />
                  REJECT
                </Button>
                <Button
                  onClick={() => handleApprove(true)}
                  disabled={processing}
                  className="flex-1 uppercase bg-green-600 hover:bg-green-700"
                >
                  <CheckCircle className="h-4 w-4 mr-1" />
                  APPROVE
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};
