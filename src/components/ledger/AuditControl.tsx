import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ScrollArea } from '@/components/ui/scroll-area';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Shield, Download, Search, Eye, AlertTriangle } from 'lucide-react';
import { format, startOfMonth } from 'date-fns';

interface AuditEntry {
  id: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  user_id: string;
  user_name?: string;
  old_values: any;
  new_values: any;
  ip_address: string | null;
  created_at: string;
}

export const AuditControl: React.FC = () => {
  const [logs, setLogs] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [dateFrom, setDateFrom] = useState(startOfMonth(new Date()).toISOString().split('T')[0]);
  const [dateTo, setDateTo] = useState(new Date().toISOString().split('T')[0]);
  const [actionFilter, setActionFilter] = useState('all');
  const [entityFilter, setEntityFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');

  const { selectedCompany } = useAuth();

  useEffect(() => {
    if (selectedCompany?.id) {
      fetchAuditLogs();
    }
  }, [selectedCompany, dateFrom, dateTo, actionFilter, entityFilter]);

  const fetchAuditLogs = async () => {
    if (!selectedCompany?.id) return;
    setLoading(true);
    try {
      let query = supabase
        .from('audit_logs')
        .select('*')
        .eq('company_id', selectedCompany.id)
        .gte('created_at', `${dateFrom}T00:00:00`)
        .lte('created_at', `${dateTo}T23:59:59`)
        .order('created_at', { ascending: false })
        .limit(500);

      if (actionFilter !== 'all') {
        query = query.eq('action', actionFilter);
      }
      if (entityFilter !== 'all') {
        query = query.eq('entity_type', entityFilter);
      }

      const { data, error } = await query;
      if (error) throw error;

      setLogs(data || []);
    } catch (error) {
      console.error('Error fetching audit logs:', error);
    } finally {
      setLoading(false);
    }
  };

  const getActions = () => ['all', 'create', 'update', 'delete', 'login', 'logout', 'view', 'export', 'print'];
  const getEntities = () => ['all', 'sale', 'product', 'user', 'expense', 'shift', 'stock_adjustment', 'credit_note', 'journal_entry'];

  const filteredLogs = logs.filter(log =>
    log.entity_id?.includes(searchTerm) ||
    log.action.toLowerCase().includes(searchTerm.toLowerCase()) ||
    log.entity_type.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const getActionBadge = (action: string) => {
    switch (action) {
      case 'create': return <Badge className="text-xs bg-green-100 text-green-800">{action.toUpperCase()}</Badge>;
      case 'update': return <Badge className="text-xs bg-blue-100 text-blue-800">{action.toUpperCase()}</Badge>;
      case 'delete': return <Badge className="text-xs bg-red-100 text-red-800">{action.toUpperCase()}</Badge>;
      case 'login': return <Badge className="text-xs bg-purple-100 text-purple-800">{action.toUpperCase()}</Badge>;
      case 'logout': return <Badge className="text-xs bg-gray-100 text-gray-800">{action.toUpperCase()}</Badge>;
      default: return <Badge variant="outline" className="text-xs">{action.toUpperCase()}</Badge>;
    }
  };

  const exportData = () => {
    const csv = 'TIMESTAMP,ACTION,ENTITY,ENTITY ID,USER ID,IP ADDRESS\n' +
      filteredLogs.map(l => 
        `${format(new Date(l.created_at), 'yyyy-MM-dd HH:mm:ss')},${l.action},${l.entity_type},${l.entity_id || ''},${l.user_id},${l.ip_address || ''}`
      ).join('\n');

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `audit_log_${format(new Date(), 'yyyy-MM-dd')}.csv`;
    a.click();
  };

  // Statistics
  const actionCounts = logs.reduce((acc, log) => {
    acc[log.action] = (acc[log.action] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  const entityCounts = logs.reduce((acc, log) => {
    acc[log.entity_type] = (acc[log.entity_type] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  const sensitiveActions = logs.filter(l => ['delete', 'update'].includes(l.action) && ['user', 'product', 'sale'].includes(l.entity_type));

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold uppercase flex items-center gap-2">
          <Shield className="h-4 w-4" />
          AUDIT TRAIL & CONTROL
        </h2>
        <Button size="sm" variant="outline" onClick={exportData} className="h-7 text-xs uppercase">
          <Download className="h-3 w-3 mr-1" /> EXPORT
        </Button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-4 gap-2">
        <Card>
          <CardContent className="p-2">
            <p className="text-xs text-muted-foreground uppercase">TOTAL EVENTS</p>
            <p className="text-lg font-bold">{logs.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-2">
            <p className="text-xs text-muted-foreground uppercase">CREATES</p>
            <p className="text-lg font-bold text-green-600">{actionCounts['create'] || 0}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-2">
            <p className="text-xs text-muted-foreground uppercase">UPDATES</p>
            <p className="text-lg font-bold text-blue-600">{actionCounts['update'] || 0}</p>
          </CardContent>
        </Card>
        <Card className={sensitiveActions.length > 0 ? 'border-orange-200' : ''}>
          <CardContent className="p-2">
            <p className="text-xs text-muted-foreground uppercase flex items-center gap-1">
              {sensitiveActions.length > 0 && <AlertTriangle className="h-3 w-3 text-orange-600" />}
              SENSITIVE
            </p>
            <p className="text-lg font-bold text-orange-600">{sensitiveActions.length}</p>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-2">
          <div className="flex flex-wrap gap-2 items-end">
            <div className="flex-1 min-w-[150px]">
              <Label className="text-xs uppercase">SEARCH</Label>
              <div className="relative">
                <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3 w-3 text-muted-foreground" />
                <Input
                  placeholder="Search..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-7 h-7 text-xs"
                />
              </div>
            </div>
            <div>
              <Label className="text-xs uppercase">FROM</Label>
              <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="h-7 text-xs w-32" />
            </div>
            <div>
              <Label className="text-xs uppercase">TO</Label>
              <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="h-7 text-xs w-32" />
            </div>
            <div>
              <Label className="text-xs uppercase">ACTION</Label>
              <Select value={actionFilter} onValueChange={setActionFilter}>
                <SelectTrigger className="h-7 text-xs w-28">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {getActions().map(a => (
                    <SelectItem key={a} value={a}>{a === 'all' ? 'ALL' : a.toUpperCase()}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs uppercase">ENTITY</Label>
              <Select value={entityFilter} onValueChange={setEntityFilter}>
                <SelectTrigger className="h-7 text-xs w-32">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {getEntities().map(e => (
                    <SelectItem key={e} value={e}>{e === 'all' ? 'ALL' : e.toUpperCase().replace('_', ' ')}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Audit Logs Table */}
      <Card>
        <CardContent className="p-0">
          <ScrollArea className="h-[400px]">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-36">TIMESTAMP</TableHead>
                  <TableHead className="w-24">ACTION</TableHead>
                  <TableHead className="w-28">ENTITY</TableHead>
                  <TableHead>ENTITY ID</TableHead>
                  <TableHead>USER ID</TableHead>
                  <TableHead className="w-28">IP ADDRESS</TableHead>
                  <TableHead className="w-16">DETAILS</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredLogs.map((log) => (
                  <TableRow key={log.id} className={log.action === 'delete' ? 'bg-red-50' : ''}>
                    <TableCell className="text-xs font-mono">{format(new Date(log.created_at), 'dd/MM/yy HH:mm:ss')}</TableCell>
                    <TableCell>{getActionBadge(log.action)}</TableCell>
                    <TableCell className="text-xs uppercase">{log.entity_type.replace('_', ' ')}</TableCell>
                    <TableCell className="text-xs font-mono">{log.entity_id ? log.entity_id.slice(0, 8) + '...' : '-'}</TableCell>
                    <TableCell className="text-xs font-mono">{log.user_id.slice(0, 8)}...</TableCell>
                    <TableCell className="text-xs">{log.ip_address || '-'}</TableCell>
                    <TableCell>
                      {(log.old_values || log.new_values) && (
                        <Button size="sm" variant="ghost" className="h-6 w-6 p-0">
                          <Eye className="h-3 w-3" />
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
                {filteredLogs.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8 text-muted-foreground text-xs uppercase">
                      NO AUDIT LOGS FOUND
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
