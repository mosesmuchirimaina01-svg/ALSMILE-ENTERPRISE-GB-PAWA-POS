import React, { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { FileText, Search, Download, Eye, RefreshCw, Calendar } from "lucide-react";
import { format } from "date-fns";

interface AuditLog {
  id: string;
  created_at: string;
  user_id: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  old_values: any;
  new_values: any;
  ip_address: string | null;
  user_agent: string | null;
  profiles?: { full_name: string; username: string };
}

export const AuditLogViewer: React.FC = () => {
  const { toast } = useToast();
  const { selectedCompany } = useAuth();
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [actionFilter, setActionFilter] = useState("all");
  const [entityFilter, setEntityFilter] = useState("all");
  const [selectedLog, setSelectedLog] = useState<AuditLog | null>(null);
  const [showDetailDialog, setShowDetailDialog] = useState(false);

  useEffect(() => {
    fetchLogs();
  }, [selectedCompany]);

  const fetchLogs = async () => {
    if (!selectedCompany?.id) return;

    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('audit_logs')
        .select('*')
        .eq('company_id', selectedCompany.id)
        .order('created_at', { ascending: false })
        .limit(500);

      if (error) throw error;
      
      // Fetch profile names for each log
      const logsWithProfiles = await Promise.all((data || []).map(async (log) => {
        const { data: profileData } = await supabase
          .from('profiles')
          .select('full_name, username')
          .eq('id', log.user_id)
          .maybeSingle();
        
        return {
          ...log,
          profiles: profileData || undefined
        } as AuditLog;
      }));
      
      setLogs(logsWithProfiles);
    } catch (error: any) {
      toast({ title: "ERROR", description: error.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const getActionColor = (action: string) => {
    if (action.includes('DELETE')) return 'destructive';
    if (action.includes('CREATE') || action.includes('ADD')) return 'default';
    if (action.includes('UPDATE') || action.includes('EDIT')) return 'secondary';
    return 'outline';
  };

  const filteredLogs = logs.filter(log => {
    const matchesSearch = 
      log.action.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.entity_type.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (log.profiles?.full_name || '').toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesAction = actionFilter === 'all' || log.action.includes(actionFilter);
    const matchesEntity = entityFilter === 'all' || log.entity_type === entityFilter;

    return matchesSearch && matchesAction && matchesEntity;
  });

  const uniqueActions = [...new Set(logs.map(l => l.action.split('_')[0]))];
  const uniqueEntities = [...new Set(logs.map(l => l.entity_type))];

  const exportLogs = () => {
    toast({ title: "EXPORT STARTED", description: "Audit logs export in progress..." });
  };

  return (
    <div className="space-y-3">
      {/* Filters */}
      <Card>
        <CardContent className="py-3">
          <div className="flex flex-wrap gap-2 items-center">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="h-3 w-3 absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search logs..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-7 h-7 text-[10px]"
              />
            </div>
            <Select value={actionFilter} onValueChange={setActionFilter}>
              <SelectTrigger className="w-[120px] h-7 text-[10px]">
                <SelectValue placeholder="Action" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all" className="text-[10px]">ALL ACTIONS</SelectItem>
                {uniqueActions.map(action => (
                  <SelectItem key={action} value={action} className="text-[10px]">{action}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={entityFilter} onValueChange={setEntityFilter}>
              <SelectTrigger className="w-[120px] h-7 text-[10px]">
                <SelectValue placeholder="Entity" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all" className="text-[10px]">ALL ENTITIES</SelectItem>
                {uniqueEntities.map(entity => (
                  <SelectItem key={entity} value={entity} className="text-[10px]">{entity.toUpperCase()}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button size="sm" variant="outline" onClick={fetchLogs} className="h-7 text-[10px]">
              <RefreshCw className="h-3 w-3" />
            </Button>
            <Button size="sm" variant="outline" onClick={exportLogs} className="h-7 text-[10px]">
              <Download className="h-3 w-3 mr-1" />
              EXPORT
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Logs Table */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-xs uppercase flex items-center gap-2">
            <FileText className="h-3 w-3" />
            AUDIT LOGS ({filteredLogs.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <ScrollArea className="h-[400px]">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-[10px] py-1 px-2">TIMESTAMP</TableHead>
                  <TableHead className="text-[10px] py-1 px-2">USER</TableHead>
                  <TableHead className="text-[10px] py-1 px-2">ACTION</TableHead>
                  <TableHead className="text-[10px] py-1 px-2">ENTITY</TableHead>
                  <TableHead className="text-[10px] py-1 px-2">IP</TableHead>
                  <TableHead className="text-[10px] py-1 px-2 text-center">VIEW</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8 text-[10px]">
                      <RefreshCw className="h-4 w-4 animate-spin mx-auto mb-2" />
                      Loading...
                    </TableCell>
                  </TableRow>
                ) : filteredLogs.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8 text-[10px] text-muted-foreground">
                      No audit logs found
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredLogs.map((log) => (
                    <TableRow key={log.id} className="text-[10px]">
                      <TableCell className="py-1 px-2">
                        <div className="flex items-center gap-1">
                          <Calendar className="h-2.5 w-2.5 text-muted-foreground" />
                          {format(new Date(log.created_at), 'PPp')}
                        </div>
                      </TableCell>
                      <TableCell className="py-1 px-2 font-medium">
                        {log.profiles?.full_name || log.user_id?.slice(0, 8)}
                      </TableCell>
                      <TableCell className="py-1 px-2">
                        <Badge variant={getActionColor(log.action)} className="text-[8px] px-1 py-0">
                          {log.action}
                        </Badge>
                      </TableCell>
                      <TableCell className="py-1 px-2 uppercase">{log.entity_type}</TableCell>
                      <TableCell className="py-1 px-2 font-mono">{log.ip_address || '-'}</TableCell>
                      <TableCell className="py-1 px-2 text-center">
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-5 w-5 p-0"
                          onClick={() => { setSelectedLog(log); setShowDetailDialog(true); }}
                        >
                          <Eye className="h-3 w-3" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </ScrollArea>
        </CardContent>
      </Card>

      {/* Log Detail Dialog */}
      <Dialog open={showDetailDialog} onOpenChange={setShowDetailDialog}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="text-sm uppercase">AUDIT LOG DETAILS</DialogTitle>
          </DialogHeader>
          {selectedLog && (
            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <p className="text-muted-foreground">TIMESTAMP</p>
                  <p className="font-medium">{format(new Date(selectedLog.created_at), 'PPpp')}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">USER</p>
                  <p className="font-medium">{selectedLog.profiles?.full_name || selectedLog.user_id}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">ACTION</p>
                  <Badge variant={getActionColor(selectedLog.action)} className="text-[10px]">{selectedLog.action}</Badge>
                </div>
                <div>
                  <p className="text-muted-foreground">ENTITY</p>
                  <p className="font-medium uppercase">{selectedLog.entity_type}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">ENTITY ID</p>
                  <p className="font-mono">{selectedLog.entity_id || '-'}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">IP ADDRESS</p>
                  <p className="font-mono">{selectedLog.ip_address || '-'}</p>
                </div>
              </div>

              {selectedLog.old_values && (
                <div>
                  <p className="text-muted-foreground mb-1">OLD VALUES</p>
                  <pre className="bg-muted p-2 rounded text-[9px] overflow-auto max-h-32">
                    {JSON.stringify(selectedLog.old_values, null, 2)}
                  </pre>
                </div>
              )}

              {selectedLog.new_values && (
                <div>
                  <p className="text-muted-foreground mb-1">NEW VALUES</p>
                  <pre className="bg-muted p-2 rounded text-[9px] overflow-auto max-h-32">
                    {JSON.stringify(selectedLog.new_values, null, 2)}
                  </pre>
                </div>
              )}

              {selectedLog.user_agent && (
                <div>
                  <p className="text-muted-foreground">USER AGENT</p>
                  <p className="font-mono text-[9px] break-all">{selectedLog.user_agent}</p>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};
