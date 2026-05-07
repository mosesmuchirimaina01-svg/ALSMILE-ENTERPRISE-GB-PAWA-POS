import React, { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { 
  FileText, Search, RefreshCw, Filter, Download, 
  Eye, User, Building2, Clock 
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";

type AuditLog = {
  id: string;
  company_id: string | null;
  user_id: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  old_values: any;
  new_values: any;
  ip_address: string | null;
  created_at: string;
  user_name?: string;
  company_name?: string;
};

export const AuditLogs: React.FC = () => {
  const { toast } = useToast();
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterAction, setFilterAction] = useState('all');
  const [filterEntity, setFilterEntity] = useState('all');

  useEffect(() => {
    loadLogs();
  }, []);

  const loadLogs = async () => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from('audit_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(500);

      if (error) throw error;

      // Fetch user and company names
      const userIds = [...new Set((data || []).map(l => l.user_id))];
      const companyIds = [...new Set((data || []).filter(l => l.company_id).map(l => l.company_id))];

      const { data: profiles } = await supabase
        .from('profiles')
        .select('user_id, full_name')
        .in('user_id', userIds);

      const { data: companies } = await supabase
        .from('companies')
        .select('id, name')
        .in('id', companyIds as string[]);

      const enrichedLogs = (data || []).map(log => ({
        ...log,
        user_name: profiles?.find(p => p.user_id === log.user_id)?.full_name || 'Unknown',
        company_name: companies?.find(c => c.id === log.company_id)?.name || 'System'
      }));

      setLogs(enrichedLogs);
    } catch (error) {
      console.error('Error loading logs:', error);
      toast({
        title: "ERROR",
        description: "Failed to load audit logs",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const getActionBadge = (action: string) => {
    const colors: Record<string, string> = {
      create: 'bg-green-500',
      update: 'bg-blue-500',
      delete: 'bg-red-500',
      login: 'bg-purple-500',
      logout: 'bg-gray-500',
      approve: 'bg-emerald-500',
      reject: 'bg-orange-500',
    };
    return (
      <Badge className={`${colors[action.toLowerCase()] || 'bg-gray-500'} text-[10px] uppercase`}>
        {action}
      </Badge>
    );
  };

  const exportLogs = () => {
    const csv = [
      ['DATE', 'USER', 'COMPANY', 'ACTION', 'ENTITY', 'ENTITY ID', 'IP ADDRESS'].join(','),
      ...filteredLogs.map(log => [
        new Date(log.created_at).toISOString(),
        log.user_name,
        log.company_name,
        log.action,
        log.entity_type,
        log.entity_id || '',
        log.ip_address || ''
      ].join(','))
    ].join('\n');

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `audit-logs-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
  };

  const uniqueActions = [...new Set(logs.map(l => l.action))];
  const uniqueEntities = [...new Set(logs.map(l => l.entity_type))];

  const filteredLogs = logs.filter(log => {
    const matchesSearch = 
      log.user_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.company_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.entity_type.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesAction = filterAction === 'all' || log.action === filterAction;
    const matchesEntity = filterEntity === 'all' || log.entity_type === filterEntity;

    return matchesSearch && matchesAction && matchesEntity;
  });

  return (
    <div className="space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold flex items-center gap-2 uppercase">
          <FileText className="h-4 w-4" />
          AUDIT LOGS
        </h2>
        <div className="flex gap-2">
          <div className="relative">
            <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3 w-3 text-muted-foreground" />
            <Input
              placeholder="SEARCH..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-7 h-7 text-xs w-40"
            />
          </div>
          <Select value={filterAction} onValueChange={setFilterAction}>
            <SelectTrigger className="h-7 text-xs w-28">
              <SelectValue placeholder="ACTION" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">ALL ACTIONS</SelectItem>
              {uniqueActions.map(action => (
                <SelectItem key={action} value={action} className="uppercase">{action}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={filterEntity} onValueChange={setFilterEntity}>
            <SelectTrigger className="h-7 text-xs w-28">
              <SelectValue placeholder="ENTITY" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">ALL ENTITIES</SelectItem>
              {uniqueEntities.map(entity => (
                <SelectItem key={entity} value={entity} className="uppercase">{entity}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button size="sm" variant="outline" onClick={exportLogs}>
            <Download className="h-3 w-3 mr-1" />
            EXPORT
          </Button>
          <Button size="sm" variant="outline" onClick={loadLogs} disabled={isLoading}>
            <RefreshCw className={`h-3 w-3 mr-1 ${isLoading ? 'animate-spin' : ''}`} />
            REFRESH
          </Button>
        </div>
      </div>

      {/* Logs Table */}
      <Card>
        <CardContent className="p-2">
          <div className="overflow-auto max-h-[500px]">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-[10px] h-7 uppercase font-semibold">TIMESTAMP</TableHead>
                  <TableHead className="text-[10px] h-7 uppercase font-semibold">USER</TableHead>
                  <TableHead className="text-[10px] h-7 uppercase font-semibold">COMPANY</TableHead>
                  <TableHead className="text-[10px] h-7 uppercase font-semibold">ACTION</TableHead>
                  <TableHead className="text-[10px] h-7 uppercase font-semibold">ENTITY</TableHead>
                  <TableHead className="text-[10px] h-7 uppercase font-semibold">DETAILS</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredLogs.map((log) => (
                  <TableRow key={log.id} className="text-[11px]">
                    <TableCell className="py-1">
                      <div className="flex items-center gap-1">
                        <Clock className="h-3 w-3 text-muted-foreground" />
                        <span>{new Date(log.created_at).toLocaleString()}</span>
                      </div>
                    </TableCell>
                    <TableCell className="py-1">
                      <div className="flex items-center gap-1">
                        <User className="h-3 w-3 text-muted-foreground" />
                        <span>{log.user_name}</span>
                      </div>
                    </TableCell>
                    <TableCell className="py-1">
                      <div className="flex items-center gap-1">
                        <Building2 className="h-3 w-3 text-muted-foreground" />
                        <span className="text-[10px]">{log.company_name}</span>
                      </div>
                    </TableCell>
                    <TableCell className="py-1">{getActionBadge(log.action)}</TableCell>
                    <TableCell className="py-1">
                      <Badge variant="outline" className="text-[10px] uppercase">
                        {log.entity_type}
                      </Badge>
                    </TableCell>
                    <TableCell className="py-1">
                      {log.entity_id && (
                        <code className="text-[10px] bg-muted px-1 rounded">
                          {log.entity_id.slice(0, 8)}...
                        </code>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
                {filteredLogs.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                      NO LOGS FOUND
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <div className="text-xs text-muted-foreground text-right">
        SHOWING {filteredLogs.length} OF {logs.length} LOGS
      </div>
    </div>
  );
};