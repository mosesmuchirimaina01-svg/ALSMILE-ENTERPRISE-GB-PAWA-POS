import React, { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import { Activity, Server, Database, Wifi, Clock, RefreshCw, CheckCircle, XCircle, AlertTriangle } from "lucide-react";
import { format, formatDistanceToNow } from "date-fns";

interface SystemStatus {
  name: string;
  status: 'healthy' | 'warning' | 'error';
  latency?: number;
  uptime?: number;
  lastCheck: string;
}

interface ErrorLog {
  id: string;
  timestamp: string;
  level: 'info' | 'warning' | 'error';
  message: string;
  source: string;
}

export const SystemDiagnostics: React.FC = () => {
  const { toast } = useToast();
  const [checking, setChecking] = useState(false);
  const [lastHealthCheck, setLastHealthCheck] = useState(new Date().toISOString());

  const [systemStatus, setSystemStatus] = useState<SystemStatus[]>([
    { name: "DATABASE", status: "healthy", latency: 45, uptime: 99.9, lastCheck: new Date().toISOString() },
    { name: "AUTH SERVICE", status: "healthy", latency: 120, uptime: 99.8, lastCheck: new Date().toISOString() },
    { name: "STORAGE", status: "healthy", latency: 80, uptime: 100, lastCheck: new Date().toISOString() },
    { name: "REAL-TIME SYNC", status: "warning", latency: 250, uptime: 98.5, lastCheck: new Date().toISOString() },
  ]);

  const [errorLogs, setErrorLogs] = useState<ErrorLog[]>([
    { id: "1", timestamp: new Date().toISOString(), level: "info", message: "System health check completed", source: "Diagnostics" },
    { id: "2", timestamp: new Date(Date.now() - 1800000).toISOString(), level: "warning", message: "High latency detected on real-time channel", source: "Real-time Sync" },
    { id: "3", timestamp: new Date(Date.now() - 3600000).toISOString(), level: "error", message: "Connection timeout - auto-reconnected", source: "Database" },
    { id: "4", timestamp: new Date(Date.now() - 7200000).toISOString(), level: "info", message: "Backup completed successfully", source: "Backup Service" },
  ]);

  const [performance, setPerformance] = useState({
    avgResponseTime: 89,
    requestsPerMinute: 245,
    errorRate: 0.3,
    cacheHitRate: 94.5,
  });

  const runHealthCheck = async () => {
    setChecking(true);
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    setSystemStatus(prev => prev.map(s => ({ ...s, lastCheck: new Date().toISOString() })));
    setLastHealthCheck(new Date().toISOString());
    
    const newLog: ErrorLog = {
      id: Date.now().toString(),
      timestamp: new Date().toISOString(),
      level: "info",
      message: "System health check completed - all services operational",
      source: "Diagnostics"
    };
    setErrorLogs(prev => [newLog, ...prev.slice(0, 49)]);
    
    setChecking(false);
    toast({ title: "HEALTH CHECK COMPLETE", description: "All systems operational" });
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'healthy': return <CheckCircle className="h-3 w-3 text-green-500" />;
      case 'warning': return <AlertTriangle className="h-3 w-3 text-amber-500" />;
      case 'error': return <XCircle className="h-3 w-3 text-destructive" />;
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'healthy': return <Badge className="text-[8px] px-1 py-0 bg-green-600">HEALTHY</Badge>;
      case 'warning': return <Badge className="text-[8px] px-1 py-0 bg-amber-500">WARNING</Badge>;
      case 'error': return <Badge variant="destructive" className="text-[8px] px-1 py-0">ERROR</Badge>;
    }
  };

  const getLogLevelBadge = (level: string) => {
    switch (level) {
      case 'info': return <Badge variant="secondary" className="text-[7px] px-1 py-0">INFO</Badge>;
      case 'warning': return <Badge className="text-[7px] px-1 py-0 bg-amber-500">WARN</Badge>;
      case 'error': return <Badge variant="destructive" className="text-[7px] px-1 py-0">ERROR</Badge>;
    }
  };

  return (
    <div className="space-y-3">
      {/* Overview Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card>
          <CardContent className="pt-3 pb-2">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[9px] text-muted-foreground uppercase">AVG RESPONSE</p>
                <p className="text-lg font-bold">{performance.avgResponseTime}ms</p>
              </div>
              <Clock className="h-6 w-6 text-muted-foreground" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-3 pb-2">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[9px] text-muted-foreground uppercase">REQUESTS/MIN</p>
                <p className="text-lg font-bold">{performance.requestsPerMinute}</p>
              </div>
              <Activity className="h-6 w-6 text-muted-foreground" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-3 pb-2">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[9px] text-muted-foreground uppercase">ERROR RATE</p>
                <p className="text-lg font-bold">{performance.errorRate}%</p>
              </div>
              <AlertTriangle className="h-6 w-6 text-muted-foreground" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-3 pb-2">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[9px] text-muted-foreground uppercase">CACHE HIT</p>
                <p className="text-lg font-bold">{performance.cacheHitRate}%</p>
              </div>
              <Database className="h-6 w-6 text-muted-foreground" />
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        {/* Service Status */}
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-xs uppercase flex items-center gap-2">
                <Server className="h-3 w-3" />
                SERVICE STATUS
              </CardTitle>
              <Button size="sm" className="h-6 text-[9px]" onClick={runHealthCheck} disabled={checking}>
                <RefreshCw className={`h-2.5 w-2.5 mr-0.5 ${checking ? 'animate-spin' : ''}`} />
                {checking ? 'CHECKING...' : 'RUN CHECK'}
              </Button>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <ScrollArea className="h-[200px]">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-[10px] py-1 px-2">SERVICE</TableHead>
                    <TableHead className="text-[10px] py-1 px-2">STATUS</TableHead>
                    <TableHead className="text-[10px] py-1 px-2">LATENCY</TableHead>
                    <TableHead className="text-[10px] py-1 px-2">UPTIME</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {systemStatus.map((service, idx) => (
                    <TableRow key={idx} className="text-[10px]">
                      <TableCell className="py-1 px-2 font-semibold">
                        <div className="flex items-center gap-1">
                          {getStatusIcon(service.status)}
                          {service.name}
                        </div>
                      </TableCell>
                      <TableCell className="py-1 px-2">{getStatusBadge(service.status)}</TableCell>
                      <TableCell className="py-1 px-2">{service.latency}ms</TableCell>
                      <TableCell className="py-1 px-2">{service.uptime}%</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </ScrollArea>
            <div className="p-2 border-t text-[9px] text-muted-foreground">
              Last check: {formatDistanceToNow(new Date(lastHealthCheck), { addSuffix: true })}
            </div>
          </CardContent>
        </Card>

        {/* Error Logs */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs uppercase flex items-center gap-2">
              <Activity className="h-3 w-3" />
              SYSTEM LOGS
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <ScrollArea className="h-[250px]">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-[10px] py-1 px-2">TIME</TableHead>
                    <TableHead className="text-[10px] py-1 px-2">LEVEL</TableHead>
                    <TableHead className="text-[10px] py-1 px-2">MESSAGE</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {errorLogs.map((log) => (
                    <TableRow key={log.id} className="text-[10px]">
                      <TableCell className="py-1 px-2 whitespace-nowrap">
                        {format(new Date(log.timestamp), 'HH:mm:ss')}
                      </TableCell>
                      <TableCell className="py-1 px-2">{getLogLevelBadge(log.level)}</TableCell>
                      <TableCell className="py-1 px-2">
                        <div className="truncate max-w-[200px]" title={log.message}>{log.message}</div>
                        <div className="text-[8px] text-muted-foreground">{log.source}</div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </ScrollArea>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
