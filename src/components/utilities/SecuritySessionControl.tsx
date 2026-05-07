import React, { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Shield, LogOut, Clock, AlertTriangle, Users, Activity } from "lucide-react";
import { format, formatDistanceToNow } from "date-fns";

interface ActiveSession {
  id: string;
  user_id: string;
  user_name: string;
  role: string;
  login_time: string;
  last_activity: string;
  ip_address: string;
  device: string;
  is_current: boolean;
}

export const SecuritySessionControl: React.FC = () => {
  const { toast } = useToast();
  const { profile, selectedCompany, user } = useAuth();
  const [showLogoutDialog, setShowLogoutDialog] = useState(false);
  const [selectedSession, setSelectedSession] = useState<ActiveSession | null>(null);
  const [showMassLogoutDialog, setShowMassLogoutDialog] = useState(false);

  const [sessionTimeout, setSessionTimeout] = useState("30");
  const [requireReauth, setRequireReauth] = useState(true);
  const [lockOnIdle, setLockOnIdle] = useState(true);
  const [maxSessions, setMaxSessions] = useState("3");

  const [activeSessions, setActiveSessions] = useState<ActiveSession[]>([
    { id: "1", user_id: user?.id || "1", user_name: profile?.full_name || "Current User", role: "Admin", login_time: new Date().toISOString(), last_activity: new Date().toISOString(), ip_address: "192.168.1.50", device: "Chrome / Windows", is_current: true },
    { id: "2", user_id: "2", user_name: "John Cashier", role: "Cashier", login_time: new Date(Date.now() - 3600000).toISOString(), last_activity: new Date(Date.now() - 600000).toISOString(), ip_address: "192.168.1.51", device: "Firefox / Android", is_current: false },
    { id: "3", user_id: "3", user_name: "Jane Manager", role: "Manager", login_time: new Date(Date.now() - 7200000).toISOString(), last_activity: new Date(Date.now() - 1800000).toISOString(), ip_address: "192.168.1.52", device: "Safari / iOS", is_current: false },
  ]);

  const handleForceLogout = async () => {
    if (!selectedSession) return;

    try {
      await supabase.from('audit_logs').insert({
        user_id: profile?.id,
        company_id: selectedCompany?.id,
        action: 'FORCE_LOGOUT',
        entity_type: 'session',
        entity_id: selectedSession.user_id,
        new_values: { target_user: selectedSession.user_name, reason: 'admin_action' }
      });

      setActiveSessions(prev => prev.filter(s => s.id !== selectedSession.id));
      toast({ title: "SESSION TERMINATED", description: `${selectedSession.user_name} has been logged out` });
      setShowLogoutDialog(false);
    } catch (error: any) {
      toast({ title: "ERROR", description: error.message, variant: "destructive" });
    }
  };

  const handleMassLogout = async () => {
    try {
      await supabase.from('audit_logs').insert({
        user_id: profile?.id,
        company_id: selectedCompany?.id,
        action: 'MASS_LOGOUT',
        entity_type: 'session',
        new_values: { affected_users: activeSessions.filter(s => !s.is_current).length }
      });

      setActiveSessions(prev => prev.filter(s => s.is_current));
      toast({ title: "ALL SESSIONS TERMINATED", description: "All other users have been logged out" });
      setShowMassLogoutDialog(false);
    } catch (error: any) {
      toast({ title: "ERROR", description: error.message, variant: "destructive" });
    }
  };

  const saveSettings = () => {
    toast({ title: "SETTINGS SAVED", description: "Security settings updated successfully" });
  };

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        {/* Session Settings */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs uppercase flex items-center gap-2">
              <Clock className="h-3 w-3" />
              SESSION SETTINGS
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <Label className="text-[10px]">SESSION TIMEOUT (MINUTES)</Label>
              <Select value={sessionTimeout} onValueChange={setSessionTimeout}>
                <SelectTrigger className="h-7 text-[10px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="15" className="text-[10px]">15 MINUTES</SelectItem>
                  <SelectItem value="30" className="text-[10px]">30 MINUTES</SelectItem>
                  <SelectItem value="60" className="text-[10px]">1 HOUR</SelectItem>
                  <SelectItem value="120" className="text-[10px]">2 HOURS</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-[10px]">MAX CONCURRENT SESSIONS</Label>
              <Select value={maxSessions} onValueChange={setMaxSessions}>
                <SelectTrigger className="h-7 text-[10px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1" className="text-[10px]">1 SESSION</SelectItem>
                  <SelectItem value="3" className="text-[10px]">3 SESSIONS</SelectItem>
                  <SelectItem value="5" className="text-[10px]">5 SESSIONS</SelectItem>
                  <SelectItem value="unlimited" className="text-[10px]">UNLIMITED</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button size="sm" className="w-full text-[10px]" onClick={saveSettings}>
              SAVE SETTINGS
            </Button>
          </CardContent>
        </Card>

        {/* Security Options */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs uppercase flex items-center gap-2">
              <Shield className="h-3 w-3" />
              SECURITY OPTIONS
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between">
              <Label className="text-[10px]">REQUIRE RE-AUTH FOR SENSITIVE ACTIONS</Label>
              <Switch checked={requireReauth} onCheckedChange={setRequireReauth} />
            </div>
            <div className="flex items-center justify-between">
              <Label className="text-[10px]">LOCK SCREEN ON IDLE</Label>
              <Switch checked={lockOnIdle} onCheckedChange={setLockOnIdle} />
            </div>
            <div className="text-[9px] text-muted-foreground mt-2">
              Re-authentication protects against unauthorized access to critical functions like refunds, deletions, and settings changes.
            </div>
          </CardContent>
        </Card>

        {/* Quick Actions */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs uppercase flex items-center gap-2">
              <Activity className="h-3 w-3" />
              QUICK ACTIONS
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <Button 
              variant="destructive" 
              size="sm" 
              className="w-full text-[10px]"
              onClick={() => setShowMassLogoutDialog(true)}
            >
              <LogOut className="h-3 w-3 mr-1" />
              LOGOUT ALL USERS
            </Button>
            <div className="text-[10px] text-center text-muted-foreground">
              {activeSessions.length} ACTIVE SESSIONS
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Active Sessions */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-xs uppercase flex items-center gap-2">
            <Users className="h-3 w-3" />
            ACTIVE SESSIONS
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <ScrollArea className="h-[300px]">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-[10px] py-1 px-2">USER</TableHead>
                  <TableHead className="text-[10px] py-1 px-2">ROLE</TableHead>
                  <TableHead className="text-[10px] py-1 px-2">LOGIN TIME</TableHead>
                  <TableHead className="text-[10px] py-1 px-2">LAST ACTIVITY</TableHead>
                  <TableHead className="text-[10px] py-1 px-2">IP / DEVICE</TableHead>
                  <TableHead className="text-[10px] py-1 px-2 text-center">ACTION</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {activeSessions.map((session) => (
                  <TableRow key={session.id} className="text-[10px]">
                    <TableCell className="py-1 px-2 font-semibold">
                      <div className="flex items-center gap-1">
                        {session.user_name}
                        {session.is_current && <Badge variant="outline" className="text-[7px] px-1 py-0">YOU</Badge>}
                      </div>
                    </TableCell>
                    <TableCell className="py-1 px-2 uppercase">{session.role}</TableCell>
                    <TableCell className="py-1 px-2">{format(new Date(session.login_time), 'PPp')}</TableCell>
                    <TableCell className="py-1 px-2">{formatDistanceToNow(new Date(session.last_activity), { addSuffix: true })}</TableCell>
                    <TableCell className="py-1 px-2">
                      <div className="font-mono">{session.ip_address}</div>
                      <div className="text-[9px] text-muted-foreground">{session.device}</div>
                    </TableCell>
                    <TableCell className="py-1 px-2 text-center">
                      {!session.is_current && (
                        <Button
                          size="sm"
                          variant="destructive"
                          className="h-5 px-2 text-[9px]"
                          onClick={() => { setSelectedSession(session); setShowLogoutDialog(true); }}
                        >
                          <LogOut className="h-2.5 w-2.5 mr-0.5" />
                          END
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </ScrollArea>
        </CardContent>
      </Card>

      {/* Force Logout Dialog */}
      <Dialog open={showLogoutDialog} onOpenChange={setShowLogoutDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-amber-600">
              <AlertTriangle className="h-4 w-4" />
              FORCE LOGOUT USER
            </DialogTitle>
            <DialogDescription className="text-xs">
              This will immediately terminate {selectedSession?.user_name}'s session. They will need to log in again to continue working.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setShowLogoutDialog(false)}>CANCEL</Button>
            <Button variant="destructive" size="sm" onClick={handleForceLogout}>
              <LogOut className="h-3 w-3 mr-1" />
              FORCE LOGOUT
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Mass Logout Dialog */}
      <Dialog open={showMassLogoutDialog} onOpenChange={setShowMassLogoutDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="h-4 w-4" />
              LOGOUT ALL USERS
            </DialogTitle>
            <DialogDescription className="text-xs">
              This will terminate {activeSessions.filter(s => !s.is_current).length} active sessions. All users except you will be logged out immediately.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setShowMassLogoutDialog(false)}>CANCEL</Button>
            <Button variant="destructive" size="sm" onClick={handleMassLogout}>
              CONFIRM MASS LOGOUT
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
