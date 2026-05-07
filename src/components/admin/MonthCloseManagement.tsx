import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Lock, Calendar, AlertTriangle, CheckCircle } from "lucide-react";
import { useMonthClose } from "@/hooks/useMonthClose";
import { format } from "date-fns";

const MonthCloseManagement: React.FC = () => {
  const { closedMonths, loading, closeMonth } = useMonthClose();
  const [showConfirm, setShowConfirm] = useState(false);
  const [selectedMonth, setSelectedMonth] = useState("");
  const [notes, setNotes] = useState("");
  const [closing, setClosing] = useState(false);

  // Generate last 12 months as options
  const monthOptions = Array.from({ length: 12 }, (_, i) => {
    const d = new Date();
    d.setMonth(d.getMonth() - i);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  });

  const availableMonths = monthOptions.filter(
    (m) => !closedMonths.some((cm) => cm.month_year === m)
  );

  const handleClose = async () => {
    if (!selectedMonth) return;
    setClosing(true);
    const ok = await closeMonth(selectedMonth, notes);
    setClosing(false);
    if (ok) {
      setShowConfirm(false);
      setSelectedMonth("");
      setNotes("");
    }
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="p-3 pb-2">
          <CardTitle className="text-sm flex items-center gap-2">
            <Lock className="h-4 w-4" />
            MONTH CLOSE MANAGEMENT
          </CardTitle>
        </CardHeader>
        <CardContent className="p-3 pt-0 space-y-3">
          <div className="flex items-center gap-2">
            <Select value={selectedMonth} onValueChange={setSelectedMonth}>
              <SelectTrigger className="w-48 h-8 text-xs">
                <SelectValue placeholder="Select month to close" />
              </SelectTrigger>
              <SelectContent>
                {availableMonths.length === 0 ? (
                  <SelectItem value="none" disabled>All months closed</SelectItem>
                ) : (
                  availableMonths.map((m) => (
                    <SelectItem key={m} value={m}>{m}</SelectItem>
                  ))
                )}
              </SelectContent>
            </Select>
            <Button
              size="sm"
              className="h-8 text-xs"
              disabled={!selectedMonth}
              onClick={() => setShowConfirm(true)}
            >
              <Lock className="h-3 w-3 mr-1" />
              CLOSE MONTH
            </Button>
          </div>

          <div className="max-h-[50vh] overflow-auto rounded border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-xs sticky top-0 bg-muted z-10">MONTH</TableHead>
                  <TableHead className="text-xs sticky top-0 bg-muted z-10">CLOSED AT</TableHead>
                  <TableHead className="text-xs sticky top-0 bg-muted z-10">NOTES</TableHead>
                  <TableHead className="text-xs sticky top-0 bg-muted z-10">STATUS</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow><TableCell colSpan={4} className="text-center text-xs py-6">Loading...</TableCell></TableRow>
                ) : closedMonths.length === 0 ? (
                  <TableRow><TableCell colSpan={4} className="text-center text-xs py-6 text-muted-foreground">No months closed yet</TableCell></TableRow>
                ) : (
                  closedMonths.map((cm) => (
                    <TableRow key={cm.id}>
                      <TableCell className="text-xs font-medium">
                        <Calendar className="h-3 w-3 inline mr-1" />
                        {cm.month_year}
                      </TableCell>
                      <TableCell className="text-xs">{format(new Date(cm.closed_at), "dd MMM yyyy HH:mm")}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{cm.notes || "—"}</TableCell>
                      <TableCell>
                        <Badge variant="destructive" className="text-[10px]">
                          <CheckCircle className="h-3 w-3 mr-1" />
                          LOCKED
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <Dialog open={showConfirm} onOpenChange={setShowConfirm}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-sm">
              <AlertTriangle className="h-4 w-4 text-destructive" />
              CONFIRM MONTH CLOSE
            </DialogTitle>
            <DialogDescription className="text-xs">
              This will lock all transactions for <strong>{selectedMonth}</strong> permanently. 
              No edits, deletions, or backdated inserts will be allowed for this period.
            </DialogDescription>
          </DialogHeader>
          <Textarea
            placeholder="Optional notes..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="text-xs h-20"
          />
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setShowConfirm(false)}>Cancel</Button>
            <Button variant="destructive" size="sm" disabled={closing} onClick={handleClose}>
              <Lock className="h-3 w-3 mr-1" />
              {closing ? "Closing..." : "CLOSE MONTH PERMANENTLY"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default MonthCloseManagement;
