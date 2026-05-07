import React, { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { 
  CheckCircle, XCircle, Clock, Eye, RefreshCw, 
  FileText, Package, DollarSign, Tag
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

type PendingApproval = {
  id: string;
  company_id: string;
  workflow_id: string | null;
  approval_type: string;
  entity_id: string;
  entity_data: any;
  requested_by: string;
  status: string;
  reviewed_by: string | null;
  reviewed_at: string | null;
  review_notes: string | null;
  created_at: string;
  requester_name?: string;
  company_name?: string;
};

export const WorkflowApprovals: React.FC = () => {
  const { toast } = useToast();
  const { profile } = useAuth();
  const [approvals, setApprovals] = useState<PendingApproval[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedApproval, setSelectedApproval] = useState<PendingApproval | null>(null);
  const [showReviewDialog, setShowReviewDialog] = useState(false);
  const [reviewNotes, setReviewNotes] = useState('');

  useEffect(() => {
    loadApprovals();
  }, []);

  const loadApprovals = async () => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from('pending_approvals')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;

      // Enrich with names
      const userIds = [...new Set((data || []).map(a => a.requested_by))];
      const companyIds = [...new Set((data || []).filter(a => a.company_id).map(a => a.company_id))];

      const { data: profiles } = await supabase
        .from('profiles')
        .select('user_id, full_name')
        .in('user_id', userIds);

      const { data: companies } = await supabase
        .from('companies')
        .select('id, name')
        .in('id', companyIds as string[]);

      const enriched = (data || []).map(approval => ({
        ...approval,
        requester_name: profiles?.find(p => p.user_id === approval.requested_by)?.full_name || 'Unknown',
        company_name: companies?.find(c => c.id === approval.company_id)?.name || 'Unknown'
      }));

      setApprovals(enriched);
    } catch (error) {
      console.error('Error loading approvals:', error);
      toast({
        title: "ERROR",
        description: "Failed to load pending approvals",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleReview = async (approved: boolean) => {
    if (!selectedApproval || !profile?.user_id) return;

    try {
      const { error } = await supabase
        .from('pending_approvals')
        .update({
          status: approved ? 'approved' : 'rejected',
          reviewed_by: profile.user_id,
          reviewed_at: new Date().toISOString(),
          review_notes: reviewNotes || null
        })
        .eq('id', selectedApproval.id);

      if (error) throw error;

      // Log the action
      await supabase.from('audit_logs').insert({
        company_id: selectedApproval.company_id,
        user_id: profile.user_id,
        action: approved ? 'approve' : 'reject',
        entity_type: 'approval',
        entity_id: selectedApproval.id,
        new_values: { status: approved ? 'approved' : 'rejected', notes: reviewNotes }
      });

      toast({
        title: approved ? "APPROVED" : "REJECTED",
        description: `Request has been ${approved ? 'approved' : 'rejected'}`,
      });

      setShowReviewDialog(false);
      setSelectedApproval(null);
      setReviewNotes('');
      loadApprovals();
    } catch (error) {
      toast({
        title: "ERROR",
        description: "Failed to process review",
        variant: "destructive",
      });
    }
  };

  const getTypeBadge = (type: string) => {
    const config: Record<string, { icon: React.ReactNode; className: string }> = {
      stock_adjustment: { icon: <Package className="h-2 w-2 mr-1" />, className: 'bg-blue-500' },
      refund: { icon: <DollarSign className="h-2 w-2 mr-1" />, className: 'bg-red-500' },
      price_change: { icon: <Tag className="h-2 w-2 mr-1" />, className: 'bg-yellow-500' },
      order: { icon: <FileText className="h-2 w-2 mr-1" />, className: 'bg-green-500' },
    };
    const { icon, className } = config[type] || { icon: <FileText className="h-2 w-2 mr-1" />, className: 'bg-gray-500' };
    return (
      <Badge className={`${className} text-[10px] uppercase`}>
        {icon}
        {type.replace('_', ' ')}
      </Badge>
    );
  };

  const getStatusBadge = (status: string) => {
    if (status === 'approved') {
      return <Badge className="bg-green-500 text-[10px]"><CheckCircle className="h-2 w-2 mr-1" />APPROVED</Badge>;
    }
    if (status === 'rejected') {
      return <Badge variant="destructive" className="text-[10px]"><XCircle className="h-2 w-2 mr-1" />REJECTED</Badge>;
    }
    return <Badge variant="secondary" className="text-[10px]"><Clock className="h-2 w-2 mr-1" />PENDING</Badge>;
  };

  const pendingCount = approvals.filter(a => a.status === 'pending').length;

  return (
    <div className="space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold flex items-center gap-2 uppercase">
          <FileText className="h-4 w-4" />
          WORKFLOW APPROVALS
          {pendingCount > 0 && (
            <Badge variant="destructive" className="text-[10px]">{pendingCount} PENDING</Badge>
          )}
        </h2>
        <Button size="sm" variant="outline" onClick={loadApprovals} disabled={isLoading}>
          <RefreshCw className={`h-3 w-3 mr-1 ${isLoading ? 'animate-spin' : ''}`} />
          REFRESH
        </Button>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-4 gap-2">
        <Card>
          <CardContent className="p-2 text-center">
            <div className="text-lg font-bold">{approvals.length}</div>
            <div className="text-[10px] text-muted-foreground uppercase">TOTAL</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-2 text-center">
            <div className="text-lg font-bold text-yellow-600">{pendingCount}</div>
            <div className="text-[10px] text-muted-foreground uppercase">PENDING</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-2 text-center">
            <div className="text-lg font-bold text-green-600">
              {approvals.filter(a => a.status === 'approved').length}
            </div>
            <div className="text-[10px] text-muted-foreground uppercase">APPROVED</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-2 text-center">
            <div className="text-lg font-bold text-red-600">
              {approvals.filter(a => a.status === 'rejected').length}
            </div>
            <div className="text-[10px] text-muted-foreground uppercase">REJECTED</div>
          </CardContent>
        </Card>
      </div>

      {/* Approvals Table */}
      <Card>
        <CardContent className="p-2">
          <div className="overflow-auto max-h-[400px]">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-[10px] h-7 uppercase font-semibold">TYPE</TableHead>
                  <TableHead className="text-[10px] h-7 uppercase font-semibold">COMPANY</TableHead>
                  <TableHead className="text-[10px] h-7 uppercase font-semibold">REQUESTED BY</TableHead>
                  <TableHead className="text-[10px] h-7 uppercase font-semibold">STATUS</TableHead>
                  <TableHead className="text-[10px] h-7 uppercase font-semibold">CREATED</TableHead>
                  <TableHead className="text-[10px] h-7 uppercase font-semibold">ACTIONS</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {approvals.map((approval) => (
                  <TableRow key={approval.id} className="text-[11px]">
                    <TableCell className="py-1">{getTypeBadge(approval.approval_type)}</TableCell>
                    <TableCell className="py-1 text-[10px]">{approval.company_name}</TableCell>
                    <TableCell className="py-1 text-[10px]">{approval.requester_name}</TableCell>
                    <TableCell className="py-1">{getStatusBadge(approval.status)}</TableCell>
                    <TableCell className="py-1 text-[10px]">
                      {new Date(approval.created_at).toLocaleDateString()}
                    </TableCell>
                    <TableCell className="py-1">
                      <div className="flex gap-1">
                        <Button 
                          size="sm" 
                          variant="ghost" 
                          className="h-6 w-6 p-0"
                          onClick={() => { setSelectedApproval(approval); setShowReviewDialog(true); }}
                        >
                          <Eye className="h-3 w-3" />
                        </Button>
                        {approval.status === 'pending' && (
                          <>
                            <Button 
                              size="sm" 
                              variant="ghost" 
                              className="h-6 w-6 p-0 text-green-600"
                              onClick={() => { setSelectedApproval(approval); handleReview(true); }}
                            >
                              <CheckCircle className="h-3 w-3" />
                            </Button>
                            <Button 
                              size="sm" 
                              variant="ghost" 
                              className="h-6 w-6 p-0 text-red-600"
                              onClick={() => { setSelectedApproval(approval); setShowReviewDialog(true); }}
                            >
                              <XCircle className="h-3 w-3" />
                            </Button>
                          </>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                {approvals.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                      NO PENDING APPROVALS
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Review Dialog */}
      <Dialog open={showReviewDialog} onOpenChange={setShowReviewDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-sm uppercase font-bold">REVIEW REQUEST</DialogTitle>
          </DialogHeader>
          {selectedApproval && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="font-semibold">TYPE:</div>
                <div>{getTypeBadge(selectedApproval.approval_type)}</div>
                <div className="font-semibold">COMPANY:</div>
                <div>{selectedApproval.company_name}</div>
                <div className="font-semibold">REQUESTED BY:</div>
                <div>{selectedApproval.requester_name}</div>
                <div className="font-semibold">DATE:</div>
                <div>{new Date(selectedApproval.created_at).toLocaleString()}</div>
              </div>
              
              {selectedApproval.entity_data && (
                <div className="p-2 bg-muted rounded">
                  <Label className="text-[10px] uppercase font-semibold">REQUEST DATA</Label>
                  <pre className="text-[10px] mt-1 overflow-auto max-h-32">
                    {JSON.stringify(selectedApproval.entity_data, null, 2)}
                  </pre>
                </div>
              )}

              {selectedApproval.status === 'pending' && (
                <div>
                  <Label className="text-xs uppercase font-semibold">REVIEW NOTES (OPTIONAL)</Label>
                  <Textarea
                    value={reviewNotes}
                    onChange={(e) => setReviewNotes(e.target.value)}
                    className="text-xs min-h-[60px]"
                    placeholder="Add notes for this decision..."
                  />
                </div>
              )}

              {selectedApproval.status !== 'pending' && selectedApproval.review_notes && (
                <div className="p-2 bg-muted rounded">
                  <Label className="text-[10px] uppercase font-semibold">REVIEW NOTES</Label>
                  <p className="text-xs mt-1">{selectedApproval.review_notes}</p>
                </div>
              )}
            </div>
          )}
          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => setShowReviewDialog(false)} size="sm">
              CLOSE
            </Button>
            {selectedApproval?.status === 'pending' && (
              <>
                <Button variant="destructive" onClick={() => handleReview(false)} size="sm">
                  <XCircle className="h-3 w-3 mr-1" />
                  REJECT
                </Button>
                <Button onClick={() => handleReview(true)} size="sm" className="bg-green-600">
                  <CheckCircle className="h-3 w-3 mr-1" />
                  APPROVE
                </Button>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};