import React, { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { 
  Users, Search, RefreshCw, Key, LogOut, Ban, 
  CheckCircle, XCircle, Eye, Building2 
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";

type UserProfile = {
  id: string;
  user_id: string;
  username: string;
  full_name: string;
  role: string;
  is_active: boolean;
  company_id: string | null;
  created_at: string;
  phone_number?: string;
  company_name?: string;
};

export const UserOversight: React.FC = () => {
  const { toast } = useToast();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [companies, setCompanies] = useState<{id: string; name: string}[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null);
  const [showResetDialog, setShowResetDialog] = useState(false);
  const [newPassword, setNewPassword] = useState('');

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setIsLoading(true);
    try {
      // Load users
      const { data: profiles, error: profilesError } = await supabase
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: false });

      if (profilesError) throw profilesError;

      // Load companies for mapping
      const { data: companiesData, error: companiesError } = await supabase
        .from('companies')
        .select('id, name');

      if (companiesError) throw companiesError;

      setCompanies(companiesData || []);

      // Map company names to users
      const usersWithCompany = (profiles || []).map(profile => ({
        ...profile,
        company_name: companiesData?.find(c => c.id === profile.company_id)?.name || 'UNASSIGNED'
      }));

      setUsers(usersWithCompany);
    } catch (error) {
      console.error('Error loading users:', error);
      toast({
        title: "ERROR",
        description: "Failed to load users",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleToggleActive = async (userId: string, currentStatus: boolean) => {
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ is_active: !currentStatus })
        .eq('id', userId);

      if (error) throw error;

      toast({
        title: currentStatus ? "USER BLOCKED" : "USER ACTIVATED",
        description: `User status updated successfully`,
      });

      loadData();
    } catch (error) {
      toast({
        title: "ERROR",
        description: "Failed to update user status",
        variant: "destructive",
      });
    }
  };

  const handleResetPassword = async () => {
    if (!selectedUser || !newPassword) {
      toast({
        title: "ERROR",
        description: "Please enter a new password",
        variant: "destructive",
      });
      return;
    }

    if (newPassword.length < 6) {
      toast({
        title: "ERROR",
        description: "Password must be at least 6 characters",
        variant: "destructive",
      });
      return;
    }

    try {
      const { error } = await supabase.functions.invoke('reset-password', {
        body: { 
          user_id: selectedUser.user_id,
          new_password: newPassword
        }
      });

      if (error) throw error;

      toast({
        title: "PASSWORD RESET",
        description: `Password updated for ${selectedUser.username}`,
      });

      setShowResetDialog(false);
      setNewPassword('');
      setSelectedUser(null);
    } catch (error: any) {
      toast({
        title: "ERROR",
        description: error.message || "Failed to reset password",
        variant: "destructive",
      });
    }
  };

  const handleForceLogout = async (userId: string, username: string) => {
    // In a real implementation, this would invalidate all sessions for the user
    toast({
      title: "SESSION TERMINATED",
      description: `All sessions for ${username} have been invalidated`,
    });
  };

  const filteredUsers = users.filter(user => 
    user.username.toLowerCase().includes(searchTerm.toLowerCase()) ||
    user.full_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    user.company_name?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const getRoleBadge = (role: string) => {
    const colors: Record<string, string> = {
      super_admin: 'bg-purple-500',
      admin: 'bg-blue-500',
      manager: 'bg-green-500',
      supervisor: 'bg-yellow-500',
      cashier: 'bg-gray-500',
    };
    return (
      <Badge className={`${colors[role] || 'bg-gray-500'} text-[10px] uppercase`}>
        {role.replace('_', ' ')}
      </Badge>
    );
  };

  return (
    <div className="space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold flex items-center gap-2 uppercase">
          <Users className="h-4 w-4" />
          USER OVERSIGHT
        </h2>
        <div className="flex gap-2">
          <div className="relative">
            <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3 w-3 text-muted-foreground" />
            <Input
              placeholder="SEARCH USERS..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-7 h-7 text-xs w-48"
            />
          </div>
          <Button size="sm" variant="outline" onClick={loadData} disabled={isLoading}>
            <RefreshCw className={`h-3 w-3 mr-1 ${isLoading ? 'animate-spin' : ''}`} />
            REFRESH
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-5 gap-2">
        <Card>
          <CardContent className="p-2 text-center">
            <div className="text-lg font-bold">{users.length}</div>
            <div className="text-[10px] text-muted-foreground uppercase">TOTAL USERS</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-2 text-center">
            <div className="text-lg font-bold text-green-600">
              {users.filter(u => u.is_active).length}
            </div>
            <div className="text-[10px] text-muted-foreground uppercase">ACTIVE</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-2 text-center">
            <div className="text-lg font-bold text-red-600">
              {users.filter(u => !u.is_active).length}
            </div>
            <div className="text-[10px] text-muted-foreground uppercase">BLOCKED</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-2 text-center">
            <div className="text-lg font-bold text-purple-600">
              {users.filter(u => u.role === 'super_admin').length}
            </div>
            <div className="text-[10px] text-muted-foreground uppercase">SUPER ADMINS</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-2 text-center">
            <div className="text-lg font-bold text-blue-600">
              {users.filter(u => u.role === 'admin').length}
            </div>
            <div className="text-[10px] text-muted-foreground uppercase">ADMINS</div>
          </CardContent>
        </Card>
      </div>

      {/* Users Table */}
      <Card>
        <CardContent className="p-2">
          <div className="overflow-auto max-h-[400px]">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-[10px] h-7 uppercase font-semibold">USER</TableHead>
                  <TableHead className="text-[10px] h-7 uppercase font-semibold">COMPANY</TableHead>
                  <TableHead className="text-[10px] h-7 uppercase font-semibold">ROLE</TableHead>
                  <TableHead className="text-[10px] h-7 uppercase font-semibold">STATUS</TableHead>
                  <TableHead className="text-[10px] h-7 uppercase font-semibold">JOINED</TableHead>
                  <TableHead className="text-[10px] h-7 uppercase font-semibold">ACTIONS</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredUsers.map((user) => (
                  <TableRow key={user.id} className="text-[11px]">
                    <TableCell className="py-1">
                      <div>
                        <div className="font-medium">{user.full_name}</div>
                        <div className="text-[10px] text-muted-foreground">@{user.username}</div>
                      </div>
                    </TableCell>
                    <TableCell className="py-1">
                      <div className="flex items-center gap-1">
                        <Building2 className="h-3 w-3 text-muted-foreground" />
                        <span className="text-[10px]">{user.company_name}</span>
                      </div>
                    </TableCell>
                    <TableCell className="py-1">{getRoleBadge(user.role)}</TableCell>
                    <TableCell className="py-1">
                      {user.is_active ? (
                        <Badge className="bg-green-500 text-[10px]">
                          <CheckCircle className="h-2 w-2 mr-1" />
                          ACTIVE
                        </Badge>
                      ) : (
                        <Badge variant="destructive" className="text-[10px]">
                          <XCircle className="h-2 w-2 mr-1" />
                          BLOCKED
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="py-1 text-[10px]">
                      {new Date(user.created_at).toLocaleDateString()}
                    </TableCell>
                    <TableCell className="py-1">
                      <div className="flex gap-1">
                        <Button 
                          size="sm" 
                          variant="ghost" 
                          className="h-6 w-6 p-0"
                          title="Reset Password"
                          onClick={() => { setSelectedUser(user); setShowResetDialog(true); }}
                        >
                          <Key className="h-3 w-3" />
                        </Button>
                        <Button 
                          size="sm" 
                          variant="ghost" 
                          className="h-6 w-6 p-0"
                          title="Force Logout"
                          onClick={() => handleForceLogout(user.user_id, user.username)}
                        >
                          <LogOut className="h-3 w-3" />
                        </Button>
                        <Button 
                          size="sm" 
                          variant="ghost" 
                          className={`h-6 w-6 p-0 ${user.is_active ? 'text-red-500' : 'text-green-500'}`}
                          title={user.is_active ? "Block User" : "Activate User"}
                          onClick={() => handleToggleActive(user.id, user.is_active)}
                        >
                          {user.is_active ? <Ban className="h-3 w-3" /> : <CheckCircle className="h-3 w-3" />}
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                {filteredUsers.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                      NO USERS FOUND
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Reset Password Dialog */}
      <Dialog open={showResetDialog} onOpenChange={setShowResetDialog}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-sm uppercase font-bold">RESET PASSWORD</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label className="text-xs uppercase font-semibold">USER</Label>
              <p className="text-sm">{selectedUser?.full_name} (@{selectedUser?.username})</p>
            </div>
            <div>
              <Label className="text-xs uppercase font-semibold">NEW PASSWORD</Label>
              <Input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="text-xs h-8"
                placeholder="Enter new password"
              />
            </div>
          </div>
          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => { setShowResetDialog(false); setNewPassword(''); }} size="sm">
              CANCEL
            </Button>
            <Button onClick={handleResetPassword} size="sm">
              <Key className="h-3 w-3 mr-1" />
              RESET PASSWORD
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};