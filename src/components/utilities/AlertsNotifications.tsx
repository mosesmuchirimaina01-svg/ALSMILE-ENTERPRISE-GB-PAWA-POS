import React, { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Bell, AlertTriangle, Package, DollarSign, Server, Check, X, RefreshCw } from "lucide-react";
import { format, formatDistanceToNow } from "date-fns";

interface Alert {
  id: string;
  type: 'low_stock' | 'ledger_imbalance' | 'system_error' | 'payment_due' | 'expiry';
  title: string;
  message: string;
  severity: 'info' | 'warning' | 'critical';
  created_at: string;
  is_read: boolean;
  entity_id?: string;
}

interface AlertSetting {
  id: string;
  type: string;
  label: string;
  enabled: boolean;
  threshold?: number;
}

export const AlertsNotifications: React.FC = () => {
  const { toast } = useToast();
  const { selectedCompany } = useAuth();
  const [refreshing, setRefreshing] = useState(false);

  const [alerts, setAlerts] = useState<Alert[]>([
    { id: "1", type: "low_stock", title: "LOW STOCK ALERT", message: "15 products below minimum stock level", severity: "warning", created_at: new Date().toISOString(), is_read: false },
    { id: "2", type: "ledger_imbalance", title: "LEDGER IMBALANCE", message: "Supplier ledger shows KES 5,230 variance", severity: "critical", created_at: new Date(Date.now() - 3600000).toISOString(), is_read: false },
    { id: "3", type: "expiry", title: "EXPIRY WARNING", message: "8 products expiring within 30 days", severity: "warning", created_at: new Date(Date.now() - 7200000).toISOString(), is_read: true },
    { id: "4", type: "system_error", title: "SYNC ERROR", message: "Last sync failed - retry pending", severity: "info", created_at: new Date(Date.now() - 86400000).toISOString(), is_read: true },
  ]);

  const [settings, setSettings] = useState<AlertSetting[]>([
    { id: "1", type: "low_stock", label: "LOW STOCK ALERTS", enabled: true, threshold: 10 },
    { id: "2", type: "ledger_imbalance", label: "LEDGER IMBALANCE", enabled: true, threshold: 100 },
    { id: "3", type: "system_error", label: "SYSTEM ERRORS", enabled: true },
    { id: "4", type: "expiry", label: "EXPIRY WARNINGS", enabled: true, threshold: 30 },
    { id: "5", type: "payment_due", label: "PAYMENT DUE REMINDERS", enabled: false, threshold: 7 },
  ]);

  const handleToggleSetting = (id: string) => {
    setSettings(prev => prev.map(s => s.id === id ? { ...s, enabled: !s.enabled } : s));
    toast({ title: "SETTING UPDATED" });
  };

  const handleUpdateThreshold = (id: string, value: number) => {
    setSettings(prev => prev.map(s => s.id === id ? { ...s, threshold: value } : s));
  };

  const handleMarkRead = (id: string) => {
    setAlerts(prev => prev.map(a => a.id === id ? { ...a, is_read: true } : a));
  };

  const handleMarkAllRead = () => {
    setAlerts(prev => prev.map(a => ({ ...a, is_read: true })));
    toast({ title: "ALL ALERTS MARKED AS READ" });
  };

  const handleDismiss = (id: string) => {
    setAlerts(prev => prev.filter(a => a.id !== id));
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await new Promise(resolve => setTimeout(resolve, 1000));
    setRefreshing(false);
    toast({ title: "ALERTS REFRESHED" });
  };

  const getSeverityBadge = (severity: string) => {
    switch (severity) {
      case 'critical': return <Badge variant="destructive" className="text-[8px] px-1 py-0">CRITICAL</Badge>;
      case 'warning': return <Badge className="text-[8px] px-1 py-0 bg-amber-500">WARNING</Badge>;
      case 'info': return <Badge variant="secondary" className="text-[8px] px-1 py-0">INFO</Badge>;
    }
  };

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'low_stock': return <Package className="h-3 w-3 text-amber-500" />;
      case 'ledger_imbalance': return <DollarSign className="h-3 w-3 text-destructive" />;
      case 'system_error': return <Server className="h-3 w-3 text-muted-foreground" />;
      case 'expiry': return <AlertTriangle className="h-3 w-3 text-amber-500" />;
      default: return <Bell className="h-3 w-3" />;
    }
  };

  const unreadCount = alerts.filter(a => !a.is_read).length;

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        {/* Alert Settings */}
        <Card className="lg:col-span-1">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs uppercase flex items-center gap-2">
              <Bell className="h-3 w-3" />
              ALERT SETTINGS
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {settings.map((setting) => (
              <div key={setting.id} className="space-y-1">
                <div className="flex items-center justify-between">
                  <Label className="text-[10px]">{setting.label}</Label>
                  <Switch checked={setting.enabled} onCheckedChange={() => handleToggleSetting(setting.id)} />
                </div>
                {setting.threshold !== undefined && setting.enabled && (
                  <div className="flex items-center gap-2">
                    <span className="text-[9px] text-muted-foreground">Threshold:</span>
                    <Input
                      type="number"
                      value={setting.threshold}
                      onChange={(e) => handleUpdateThreshold(setting.id, parseInt(e.target.value) || 0)}
                      className="h-6 w-16 text-[10px]"
                    />
                    <span className="text-[9px] text-muted-foreground">
                      {setting.type === 'expiry' ? 'days' : setting.type === 'ledger_imbalance' ? 'KES' : 'units'}
                    </span>
                  </div>
                )}
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Active Alerts */}
        <Card className="lg:col-span-2">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-xs uppercase flex items-center gap-2">
                <AlertTriangle className="h-3 w-3" />
                ACTIVE ALERTS
                {unreadCount > 0 && (
                  <Badge variant="destructive" className="text-[8px] px-1 py-0">{unreadCount} NEW</Badge>
                )}
              </CardTitle>
              <div className="flex gap-1">
                <Button size="sm" variant="outline" className="h-6 text-[9px]" onClick={handleRefresh} disabled={refreshing}>
                  <RefreshCw className={`h-2.5 w-2.5 mr-0.5 ${refreshing ? 'animate-spin' : ''}`} />
                  REFRESH
                </Button>
                <Button size="sm" variant="outline" className="h-6 text-[9px]" onClick={handleMarkAllRead} disabled={unreadCount === 0}>
                  <Check className="h-2.5 w-2.5 mr-0.5" />
                  MARK ALL READ
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <ScrollArea className="h-[350px]">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-[10px] py-1 px-2 w-8"></TableHead>
                    <TableHead className="text-[10px] py-1 px-2">ALERT</TableHead>
                    <TableHead className="text-[10px] py-1 px-2">SEVERITY</TableHead>
                    <TableHead className="text-[10px] py-1 px-2">TIME</TableHead>
                    <TableHead className="text-[10px] py-1 px-2 text-center">ACTIONS</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {alerts.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center py-8 text-[10px] text-muted-foreground">
                        No active alerts
                      </TableCell>
                    </TableRow>
                  ) : (
                    alerts.map((alert) => (
                      <TableRow key={alert.id} className={`text-[10px] ${!alert.is_read ? 'bg-primary/5' : ''}`}>
                        <TableCell className="py-1 px-2">{getTypeIcon(alert.type)}</TableCell>
                        <TableCell className="py-1 px-2">
                          <div className={`font-semibold ${!alert.is_read ? 'text-foreground' : 'text-muted-foreground'}`}>
                            {alert.title}
                          </div>
                          <div className="text-[9px] text-muted-foreground">{alert.message}</div>
                        </TableCell>
                        <TableCell className="py-1 px-2">{getSeverityBadge(alert.severity)}</TableCell>
                        <TableCell className="py-1 px-2 text-muted-foreground">
                          {formatDistanceToNow(new Date(alert.created_at), { addSuffix: true })}
                        </TableCell>
                        <TableCell className="py-1 px-2">
                          <div className="flex gap-1 justify-center">
                            {!alert.is_read && (
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-5 px-1 text-[9px]"
                                onClick={() => handleMarkRead(alert.id)}
                              >
                                <Check className="h-2.5 w-2.5" />
                              </Button>
                            )}
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-5 px-1 text-[9px] text-destructive"
                              onClick={() => handleDismiss(alert.id)}
                            >
                              <X className="h-2.5 w-2.5" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </ScrollArea>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
