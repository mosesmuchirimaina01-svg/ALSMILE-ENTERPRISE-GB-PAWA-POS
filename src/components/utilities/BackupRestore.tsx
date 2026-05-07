import React, { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Database, Download, Upload, Clock, AlertTriangle, Check, RefreshCw } from "lucide-react";
import { format } from "date-fns";

interface BackupRecord {
  id: string;
  created_at: string;
  type: string;
  size: string;
  status: string;
  created_by: string;
}

export const BackupRestore: React.FC = () => {
  const { toast } = useToast();
  const { profile, selectedCompany } = useAuth();
  const [backups, setBackups] = useState<BackupRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [showRestoreDialog, setShowRestoreDialog] = useState(false);
  const [selectedBackup, setSelectedBackup] = useState<BackupRecord | null>(null);
  const [scheduleEnabled, setScheduleEnabled] = useState(false);
  const [scheduleFrequency, setScheduleFrequency] = useState("daily");
  const [scheduleTime, setScheduleTime] = useState("02:00");

  // Simulated backup records for demo
  useEffect(() => {
    setBackups([
      { id: "1", created_at: new Date().toISOString(), type: "Full", size: "45.2 MB", status: "completed", created_by: "System" },
      { id: "2", created_at: new Date(Date.now() - 86400000).toISOString(), type: "Incremental", size: "12.8 MB", status: "completed", created_by: "Admin" },
      { id: "3", created_at: new Date(Date.now() - 172800000).toISOString(), type: "Full", size: "44.9 MB", status: "completed", created_by: "System" },
    ]);
  }, []);

  const handleCreateBackup = async () => {
    setLoading(true);
    try {
      // Log action
      await supabase.from('audit_logs').insert({
        user_id: profile?.id,
        company_id: selectedCompany?.id,
        action: 'CREATE_BACKUP',
        entity_type: 'backup',
        entity_id: null,
        new_values: { type: 'manual', timestamp: new Date().toISOString() }
      });

      // Simulate backup creation
      await new Promise(resolve => setTimeout(resolve, 2000));

      const newBackup: BackupRecord = {
        id: Date.now().toString(),
        created_at: new Date().toISOString(),
        type: "Full",
        size: "46.1 MB",
        status: "completed",
        created_by: profile?.full_name || "Admin"
      };

      setBackups(prev => [newBackup, ...prev]);
      toast({ title: "BACKUP COMPLETE", description: "Database backup created successfully" });
    } catch (error: any) {
      toast({ title: "BACKUP FAILED", description: error.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const handleRestore = async () => {
    if (!selectedBackup) return;

    setLoading(true);
    try {
      // Log action
      await supabase.from('audit_logs').insert({
        user_id: profile?.id,
        company_id: selectedCompany?.id,
        action: 'RESTORE_BACKUP',
        entity_type: 'backup',
        entity_id: selectedBackup.id,
        new_values: { backup_id: selectedBackup.id, timestamp: new Date().toISOString() }
      });

      await new Promise(resolve => setTimeout(resolve, 3000));
      toast({ title: "RESTORE COMPLETE", description: "Database restored from backup successfully" });
      setShowRestoreDialog(false);
    } catch (error: any) {
      toast({ title: "RESTORE FAILED", description: error.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadBackup = (backup: BackupRecord) => {
    toast({ title: "DOWNLOAD STARTED", description: `Downloading backup from ${format(new Date(backup.created_at), 'PPp')}` });
  };

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        {/* Manual Backup */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs uppercase flex items-center gap-2">
              <Database className="h-3 w-3" />
              MANUAL BACKUP
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-[10px] text-muted-foreground">
              Create a full database backup including all transactions, inventory, and user data.
            </p>
            <Button 
              onClick={handleCreateBackup} 
              disabled={loading}
              className="w-full text-xs uppercase"
              size="sm"
            >
              {loading ? <RefreshCw className="h-3 w-3 mr-1 animate-spin" /> : <Download className="h-3 w-3 mr-1" />}
              CREATE BACKUP NOW
            </Button>
          </CardContent>
        </Card>

        {/* Scheduled Backup */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs uppercase flex items-center gap-2">
              <Clock className="h-3 w-3" />
              SCHEDULED BACKUP
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between">
              <Label className="text-[10px]">ENABLE AUTO-BACKUP</Label>
              <Switch checked={scheduleEnabled} onCheckedChange={setScheduleEnabled} />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label className="text-[10px]">FREQUENCY</Label>
                <Select value={scheduleFrequency} onValueChange={setScheduleFrequency} disabled={!scheduleEnabled}>
                  <SelectTrigger className="h-7 text-[10px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="hourly">HOURLY</SelectItem>
                    <SelectItem value="daily">DAILY</SelectItem>
                    <SelectItem value="weekly">WEEKLY</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-[10px]">TIME</Label>
                <Input 
                  type="time" 
                  value={scheduleTime} 
                  onChange={(e) => setScheduleTime(e.target.value)}
                  disabled={!scheduleEnabled}
                  className="h-7 text-[10px]"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Backup Status */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs uppercase flex items-center gap-2">
              <Check className="h-3 w-3" />
              BACKUP STATUS
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="flex justify-between text-[10px]">
              <span className="text-muted-foreground">LAST BACKUP:</span>
              <span className="font-semibold">{backups[0] ? format(new Date(backups[0].created_at), 'PPp') : 'Never'}</span>
            </div>
            <div className="flex justify-between text-[10px]">
              <span className="text-muted-foreground">TOTAL BACKUPS:</span>
              <span className="font-semibold">{backups.length}</span>
            </div>
            <div className="flex justify-between text-[10px]">
              <span className="text-muted-foreground">NEXT SCHEDULED:</span>
              <span className="font-semibold">{scheduleEnabled ? `${scheduleTime} (${scheduleFrequency})` : 'Disabled'}</span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Backup History */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-xs uppercase">BACKUP HISTORY</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <ScrollArea className="h-[300px]">
            <Table>
              <TableHeader>
                <TableRow className="text-[10px]">
                  <TableHead className="text-[10px] py-1 px-2">DATE</TableHead>
                  <TableHead className="text-[10px] py-1 px-2">TYPE</TableHead>
                  <TableHead className="text-[10px] py-1 px-2">SIZE</TableHead>
                  <TableHead className="text-[10px] py-1 px-2">CREATED BY</TableHead>
                  <TableHead className="text-[10px] py-1 px-2">STATUS</TableHead>
                  <TableHead className="text-[10px] py-1 px-2 text-center">ACTIONS</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {backups.map((backup) => (
                  <TableRow key={backup.id} className="text-[10px]">
                    <TableCell className="py-1 px-2">{format(new Date(backup.created_at), 'PPp')}</TableCell>
                    <TableCell className="py-1 px-2">{backup.type}</TableCell>
                    <TableCell className="py-1 px-2">{backup.size}</TableCell>
                    <TableCell className="py-1 px-2">{backup.created_by}</TableCell>
                    <TableCell className="py-1 px-2">
                      <Badge variant="default" className="text-[8px] px-1 py-0">{backup.status.toUpperCase()}</Badge>
                    </TableCell>
                    <TableCell className="py-1 px-2">
                      <div className="flex gap-1 justify-center">
                        <Button size="sm" variant="ghost" className="h-5 px-1 text-[9px]" onClick={() => handleDownloadBackup(backup)}>
                          <Download className="h-2.5 w-2.5" />
                        </Button>
                        <Button 
                          size="sm" 
                          variant="ghost" 
                          className="h-5 px-1 text-[9px]"
                          onClick={() => { setSelectedBackup(backup); setShowRestoreDialog(true); }}
                        >
                          <Upload className="h-2.5 w-2.5" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </ScrollArea>
        </CardContent>
      </Card>

      {/* Restore Confirmation Dialog */}
      <Dialog open={showRestoreDialog} onOpenChange={setShowRestoreDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="h-5 w-5" />
              CONFIRM RESTORE
            </DialogTitle>
            <DialogDescription className="text-xs">
              This action will restore the database to the selected backup point. All data after this backup will be lost. This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <div className="bg-destructive/10 border border-destructive/20 rounded p-3 text-xs">
            <p className="font-semibold">BACKUP DETAILS:</p>
            <p>Date: {selectedBackup ? format(new Date(selectedBackup.created_at), 'PPpp') : ''}</p>
            <p>Type: {selectedBackup?.type}</p>
            <p>Size: {selectedBackup?.size}</p>
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setShowRestoreDialog(false)}>CANCEL</Button>
            <Button variant="destructive" size="sm" onClick={handleRestore} disabled={loading}>
              {loading ? "RESTORING..." : "CONFIRM RESTORE"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
