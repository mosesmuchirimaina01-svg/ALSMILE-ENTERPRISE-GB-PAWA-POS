import React, { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Hash, Edit, Save, AlertTriangle } from "lucide-react";

interface DocumentSequence {
  id: string;
  type: string;
  prefix: string;
  suffix: string;
  next_number: number;
  padding: number;
  auto_increment: boolean;
  last_reset: string | null;
  reset_frequency: string;
}

const defaultSequences: DocumentSequence[] = [
  { id: "1", type: "RECEIPT", prefix: "RCP-", suffix: "", next_number: 1001, padding: 6, auto_increment: true, last_reset: null, reset_frequency: "never" },
  { id: "2", type: "INVOICE", prefix: "INV-", suffix: "", next_number: 5001, padding: 6, auto_increment: true, last_reset: null, reset_frequency: "yearly" },
  { id: "3", type: "GRN", prefix: "GRN-", suffix: "", next_number: 201, padding: 5, auto_increment: true, last_reset: null, reset_frequency: "never" },
  { id: "4", type: "GRT", prefix: "GRT-", suffix: "", next_number: 101, padding: 5, auto_increment: true, last_reset: null, reset_frequency: "never" },
  { id: "5", type: "ORDER", prefix: "PO-", suffix: "", next_number: 301, padding: 5, auto_increment: true, last_reset: null, reset_frequency: "never" },
  { id: "6", type: "CREDIT_NOTE", prefix: "CN-", suffix: "", next_number: 51, padding: 4, auto_increment: true, last_reset: null, reset_frequency: "never" },
  { id: "7", type: "ADJUSTMENT", prefix: "ADJ-", suffix: "", next_number: 151, padding: 4, auto_increment: true, last_reset: null, reset_frequency: "never" },
];

export const DocumentNumberControl: React.FC = () => {
  const { toast } = useToast();
  const { profile, selectedCompany } = useAuth();
  const [sequences, setSequences] = useState<DocumentSequence[]>(defaultSequences);
  const [editingSequence, setEditingSequence] = useState<DocumentSequence | null>(null);
  const [showEditDialog, setShowEditDialog] = useState(false);
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);

  const generatePreview = (seq: DocumentSequence) => {
    const number = seq.next_number.toString().padStart(seq.padding, '0');
    return `${seq.prefix}${number}${seq.suffix}`;
  };

  const handleEdit = (sequence: DocumentSequence) => {
    setEditingSequence({ ...sequence });
    setShowEditDialog(true);
  };

  const handleSave = async () => {
    if (!editingSequence) return;

    setShowConfirmDialog(true);
  };

  const confirmSave = async () => {
    if (!editingSequence || !profile?.id) return;

    try {
      const oldSeq = sequences.find(s => s.id === editingSequence.id);
      await supabase.from('audit_logs').insert([{
        user_id: profile.id,
        company_id: selectedCompany?.id,
        action: 'UPDATE_DOC_SEQUENCE',
        entity_type: 'document_sequence',
        entity_id: editingSequence.id,
        old_values: oldSeq ? JSON.parse(JSON.stringify(oldSeq)) : null,
        new_values: JSON.parse(JSON.stringify(editingSequence))
      }]);

      setSequences(prev => prev.map(s => s.id === editingSequence.id ? editingSequence : s));
      toast({ title: "SUCCESS", description: `${editingSequence.type} sequence updated` });
      setShowEditDialog(false);
      setShowConfirmDialog(false);
      setEditingSequence(null);
    } catch (error: any) {
      toast({ title: "ERROR", description: error.message, variant: "destructive" });
    }
  };

  return (
    <div className="space-y-3">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-xs uppercase flex items-center gap-2">
            <Hash className="h-3 w-3" />
            DOCUMENT NUMBER SEQUENCES
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <ScrollArea className="h-[400px]">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-[10px] py-1 px-2">DOCUMENT TYPE</TableHead>
                  <TableHead className="text-[10px] py-1 px-2">PREFIX</TableHead>
                  <TableHead className="text-[10px] py-1 px-2">NEXT NUMBER</TableHead>
                  <TableHead className="text-[10px] py-1 px-2">PADDING</TableHead>
                  <TableHead className="text-[10px] py-1 px-2">PREVIEW</TableHead>
                  <TableHead className="text-[10px] py-1 px-2">AUTO</TableHead>
                  <TableHead className="text-[10px] py-1 px-2">RESET</TableHead>
                  <TableHead className="text-[10px] py-1 px-2 text-center">EDIT</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sequences.map((seq) => (
                  <TableRow key={seq.id} className="text-[10px]">
                    <TableCell className="py-1 px-2 font-semibold">{seq.type}</TableCell>
                    <TableCell className="py-1 px-2 font-mono">{seq.prefix || '-'}</TableCell>
                    <TableCell className="py-1 px-2">{seq.next_number}</TableCell>
                    <TableCell className="py-1 px-2">{seq.padding}</TableCell>
                    <TableCell className="py-1 px-2 font-mono font-semibold text-primary">{generatePreview(seq)}</TableCell>
                    <TableCell className="py-1 px-2">{seq.auto_increment ? 'YES' : 'NO'}</TableCell>
                    <TableCell className="py-1 px-2 uppercase">{seq.reset_frequency}</TableCell>
                    <TableCell className="py-1 px-2 text-center">
                      <Button size="sm" variant="ghost" className="h-5 w-5 p-0" onClick={() => handleEdit(seq)}>
                        <Edit className="h-3 w-3" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </ScrollArea>
        </CardContent>
      </Card>

      {/* Edit Dialog */}
      <Dialog open={showEditDialog} onOpenChange={setShowEditDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="text-sm uppercase">EDIT {editingSequence?.type} SEQUENCE</DialogTitle>
          </DialogHeader>
          {editingSequence && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-[10px]">PREFIX</Label>
                  <Input
                    value={editingSequence.prefix}
                    onChange={(e) => setEditingSequence({ ...editingSequence, prefix: e.target.value })}
                    className="h-8 text-xs font-mono"
                  />
                </div>
                <div>
                  <Label className="text-[10px]">SUFFIX</Label>
                  <Input
                    value={editingSequence.suffix}
                    onChange={(e) => setEditingSequence({ ...editingSequence, suffix: e.target.value })}
                    className="h-8 text-xs font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-[10px]">NEXT NUMBER</Label>
                  <Input
                    type="number"
                    min="1"
                    value={editingSequence.next_number}
                    onChange={(e) => setEditingSequence({ ...editingSequence, next_number: parseInt(e.target.value) || 1 })}
                    className="h-8 text-xs"
                  />
                </div>
                <div>
                  <Label className="text-[10px]">PADDING (DIGITS)</Label>
                  <Input
                    type="number"
                    min="1"
                    max="10"
                    value={editingSequence.padding}
                    onChange={(e) => setEditingSequence({ ...editingSequence, padding: parseInt(e.target.value) || 4 })}
                    className="h-8 text-xs"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between">
                <Label className="text-[10px]">AUTO-INCREMENT</Label>
                <Switch
                  checked={editingSequence.auto_increment}
                  onCheckedChange={(checked) => setEditingSequence({ ...editingSequence, auto_increment: checked })}
                />
              </div>

              <div className="bg-muted p-2 rounded">
                <p className="text-[10px] text-muted-foreground">PREVIEW</p>
                <p className="font-mono font-bold text-primary">{generatePreview(editingSequence)}</p>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setShowEditDialog(false)}>CANCEL</Button>
            <Button size="sm" onClick={handleSave}>
              <Save className="h-3 w-3 mr-1" />
              SAVE CHANGES
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirm Dialog */}
      <Dialog open={showConfirmDialog} onOpenChange={setShowConfirmDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-amber-600">
              <AlertTriangle className="h-4 w-4" />
              CONFIRM SEQUENCE CHANGE
            </DialogTitle>
            <DialogDescription className="text-xs">
              Changing document numbering sequences can affect reporting and compliance. 
              This action will be logged in the audit trail. Are you sure?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setShowConfirmDialog(false)}>CANCEL</Button>
            <Button size="sm" onClick={confirmSave}>CONFIRM</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
