import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Play, Trash2, Eye, Clock, AlertCircle } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { format } from 'date-fns';
import { SupervisorPasswordDialog } from '@/components/SupervisorPasswordDialog';
import { logAudit } from '@/lib/auditLog';

interface HeldBill {
  id: string;
  bill_number: string;
  customer_name: string | null;
  total_amount: number;
  items_count: number;
  hold_reason: string;
  held_at: string;
  held_by: string;
  status: string;
  cashier?: { full_name: string };
}

interface UnholdBillsProps {
  onUnholdBill?: (bill: HeldBill) => void;
}

export const UnholdBills: React.FC<UnholdBillsProps> = ({ onUnholdBill }) => {
  const { profile } = useAuth();
  const { toast } = useToast();
  const [heldBills, setHeldBills] = useState<HeldBill[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedBill, setSelectedBill] = useState<HeldBill | null>(null);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [showViewDialog, setShowViewDialog] = useState(false);
  const [showPasswordDialog, setShowPasswordDialog] = useState(false);
  const [deleteReason, setDeleteReason] = useState('');

  useEffect(() => {
    if (profile?.company_id) {
      fetchHeldBills();
    }
  }, [profile]);

  const fetchHeldBills = async () => {
    if (!profile?.company_id) return;
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('held_bills')
        .select(`*, cashier:profiles!held_bills_held_by_fkey(full_name)`)
        .eq('company_id', profile.company_id)
        .eq('status', 'held')
        .order('held_at', { ascending: false });
      if (error) throw error;
      setHeldBills(data || []);
    } catch (error) {
      console.error('Error fetching held bills:', error);
    } finally {
      setLoading(false);
    }
  };

  // Unhold does NOT require password - just unhold directly
  const handleUnhold = async (bill: HeldBill) => {
    try {
      const { error } = await supabase
        .from('held_bills')
        .update({ status: 'unheld', unheld_at: new Date().toISOString() })
        .eq('id', bill.id);
      if (error) throw error;

      await logAudit({
        action: 'UNHOLD',
        entityType: 'held_bill',
        entityId: bill.id,
        newValues: { bill_number: bill.bill_number },
        companyId: profile?.company_id || undefined,
      });

      toast({ title: "BILL UNHOLD", description: `Bill ${bill.bill_number} has been unhold` });
      onUnholdBill?.(bill);
      fetchHeldBills();
    } catch (error) {
      console.error('Error unholding bill:', error);
      toast({ title: "ERROR", description: "Failed to unhold bill", variant: "destructive" });
    }
  };

  const handleDelete = (bill: HeldBill) => {
    setSelectedBill(bill);
    setShowDeleteDialog(true);
  };

  const confirmDelete = () => {
    if (!deleteReason.trim()) {
      toast({ title: "REASON REQUIRED", description: "Please provide a reason for deleting this held bill", variant: "destructive" });
      return;
    }
    setShowPasswordDialog(true);
    setShowDeleteDialog(false);
  };

  const onDeletePasswordVerified = async () => {
    if (!selectedBill) return;
    try {
      const { error } = await supabase
        .from('held_bills')
        .update({ status: 'deleted', hold_reason: `${selectedBill.hold_reason} | DELETED: ${deleteReason}` })
        .eq('id', selectedBill.id);
      if (error) throw error;

      await logAudit({
        action: 'DELETE',
        entityType: 'held_bill',
        entityId: selectedBill.id,
        oldValues: { bill_number: selectedBill.bill_number },
        newValues: { reason: deleteReason },
        companyId: profile?.company_id || undefined,
      });

      toast({ title: "BILL DELETED", description: `Bill ${selectedBill.bill_number} has been deleted` });
      fetchHeldBills();
    } catch (error) {
      console.error('Error deleting bill:', error);
      toast({ title: "ERROR", description: "Failed to delete bill", variant: "destructive" });
    } finally {
      setShowPasswordDialog(false);
      setSelectedBill(null);
      setDeleteReason('');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold uppercase">HELD BILLS</h2>
        <Badge variant="outline" className="text-xs">{heldBills.length} BILLS HELD</Badge>
      </div>

      <Card>
        <CardHeader className="py-2 px-3">
          <CardTitle className="text-sm uppercase">BILLS WAITING TO BE COMPLETED</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-4 text-center text-xs">Loading...</div>
          ) : heldBills.length === 0 ? (
            <div className="p-4 text-center text-xs text-muted-foreground">⚠ No held bills</div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="text-xs">
                  <TableHead className="uppercase">BILL #</TableHead>
                  <TableHead className="uppercase">CUSTOMER</TableHead>
                  <TableHead className="uppercase">ITEMS</TableHead>
                  <TableHead className="uppercase">HELD AT</TableHead>
                  <TableHead className="uppercase">REASON</TableHead>
                  <TableHead className="uppercase text-right">AMOUNT</TableHead>
                  <TableHead className="uppercase text-right">ACTIONS</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {heldBills.map((bill) => (
                  <TableRow key={bill.id} className="text-xs">
                    <TableCell className="font-mono font-bold">{bill.bill_number}</TableCell>
                    <TableCell>{bill.customer_name || 'Walk-in'}</TableCell>
                    <TableCell>{bill.items_count} items</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {format(new Date(bill.held_at), 'HH:mm')}
                      </div>
                    </TableCell>
                    <TableCell className="max-w-32 truncate" title={bill.hold_reason}>{bill.hold_reason}</TableCell>
                    <TableCell className="text-right font-bold">KES {Number(bill.total_amount).toFixed(2)}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button size="sm" variant="outline" onClick={() => { setSelectedBill(bill); setShowViewDialog(true); }} className="h-6 w-6 p-0">
                          <Eye className="h-3 w-3" />
                        </Button>
                        <Button size="sm" onClick={() => handleUnhold(bill)} className="h-6 text-xs bg-green-600 hover:bg-green-700">
                          <Play className="h-3 w-3 mr-1" /> UNHOLD
                        </Button>
                        <Button size="sm" variant="destructive" onClick={() => handleDelete(bill)} className="h-6 text-xs">
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* View Bill Dialog */}
      <Dialog open={showViewDialog} onOpenChange={setShowViewDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle className="uppercase">BILL DETAILS</DialogTitle></DialogHeader>
          {selectedBill && (
            <div className="space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-2">
                <div><Label className="text-xs">Bill Number</Label><div className="font-bold">{selectedBill.bill_number}</div></div>
                <div><Label className="text-xs">Total Amount</Label><div className="font-bold text-green-600">KES {Number(selectedBill.total_amount).toFixed(2)}</div></div>
                <div><Label className="text-xs">Customer</Label><div>{selectedBill.customer_name || 'Walk-in'}</div></div>
                <div><Label className="text-xs">Items</Label><div>{selectedBill.items_count} items</div></div>
                <div><Label className="text-xs">Held At</Label><div>{format(new Date(selectedBill.held_at), 'dd/MM/yyyy HH:mm')}</div></div>
                <div><Label className="text-xs">Held By</Label><div>{selectedBill.cashier?.full_name || 'Unknown'}</div></div>
              </div>
              <div><Label className="text-xs">Hold Reason</Label><div className="p-2 bg-muted rounded text-xs">{selectedBill.hold_reason}</div></div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Reason Dialog */}
      <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="uppercase flex items-center gap-2">
              <AlertCircle className="h-5 w-5 text-red-500" /> DELETE HELD BILL
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="text-sm">Are you sure you want to delete bill <strong>{selectedBill?.bill_number}</strong>?</div>
            <div className="space-y-2">
              <Label className="text-xs uppercase">REASON FOR DELETION (REQUIRED)</Label>
              <Textarea value={deleteReason} onChange={(e) => setDeleteReason(e.target.value)} placeholder="Enter reason..." className="min-h-16 text-xs" />
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => { setShowDeleteDialog(false); setDeleteReason(''); }} className="flex-1 uppercase">CANCEL</Button>
              <Button variant="destructive" onClick={confirmDelete} disabled={!deleteReason.trim()} className="flex-1 uppercase">DELETE BILL</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Supervisor Password for DELETE only */}
      <SupervisorPasswordDialog
        open={showPasswordDialog}
        onOpenChange={(open) => { setShowPasswordDialog(open); if (!open) { setSelectedBill(null); } }}
        onSuccess={onDeletePasswordVerified}
        action="Delete Held Bill"
      />
    </div>
  );
};
