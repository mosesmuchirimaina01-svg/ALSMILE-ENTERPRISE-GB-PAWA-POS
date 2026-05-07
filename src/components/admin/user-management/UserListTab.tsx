import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Switch } from "@/components/ui/switch";
import { 
  Users, Search, MoreVertical, Loader2, Edit, Trash2, Fingerprint, Shield, Key
} from 'lucide-react';
import { useToast } from "@/hooks/use-toast";
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { PermissionGate } from '@/components/rbac/PermissionGate';
import { logAudit } from '@/lib/auditLog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

interface UserListTabProps {
  onEditUser: (user: any) => void;
  onManagePermissions: (userId: string) => void;
  onManageFingerprint: (userId: string) => void;
}

const UserListTab: React.FC<UserListTabProps> = ({ 
  onEditUser, 
  onManagePermissions, 
  onManageFingerprint 
}) => {
  const { toast } = useToast();
  const { selectedCompany } = useAuth();
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [userToDelete, setUserToDelete] = useState<any>(null);
  const [showPasswordDialog, setShowPasswordDialog] = useState(false);
  const [resetPasswordResult, setResetPasswordResult] = useState<{ username: string; password: string } | null>(null);

  useEffect(() => {
    fetchUsers();
    
    if (!selectedCompany) return;
    
    const channel = supabase
      .channel('user-list-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles', filter: `company_id=eq.${selectedCompany.id}` }, () => fetchUsers())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'user_roles' }, () => fetchUsers())
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [selectedCompany]);

  const fetchUsers = async () => {
    if (!selectedCompany) return;
    
    setLoading(true);
    try {
      const { data: profilesData, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('company_id', selectedCompany.id);

      if (error) throw error;

      const usersWithRoles = await Promise.all(
        (profilesData || []).map(async (p) => {
          const { data: rolesData } = await supabase
            .from('user_roles')
            .select('role')
            .eq('user_id', p.user_id);

          return { ...p, roles: rolesData?.map(r => r.role) || [] };
        })
      );

      setUsers(usersWithRoles);
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const handleToggleStatus = async (user: any) => {
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ is_active: !user.is_active })
        .eq('id', user.id);

      if (error) throw error;
      await logAudit({
        action: user.is_active ? 'USER_DISABLED' : 'USER_ENABLED',
        entityType: 'profile',
        entityId: user.id,
        companyId: selectedCompany?.id,
        oldValues: { is_active: user.is_active },
        newValues: { is_active: !user.is_active },
      });
      toast({ title: "Success", description: `User ${user.is_active ? 'disabled' : 'enabled'}` });
      fetchUsers();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    }
  };

  const handleDeleteUser = async () => {
    if (!userToDelete) return;
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ is_active: false })
        .eq('id', userToDelete.id);

      if (error) throw error;
      await logAudit({
        action: 'USER_DEACTIVATED',
        entityType: 'profile',
        entityId: userToDelete.id,
        companyId: selectedCompany?.id,
        oldValues: { full_name: userToDelete.full_name, username: userToDelete.username },
      });
      toast({ title: "Success", description: "User deactivated" });
      setShowDeleteDialog(false);
      setUserToDelete(null);
      fetchUsers();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    }
  };

  const handleResetPassword = async (user: any) => {
    try {
      const { data, error } = await supabase.functions.invoke('reset-password', {
        body: { user_id: user.user_id }
      });

      if (error) throw error;
      if (!data.success) throw new Error(data.error);

      await logAudit({
        action: 'USER_PASSWORD_RESET',
        entityType: 'profile',
        entityId: user.id,
        companyId: selectedCompany?.id,
      });
      setResetPasswordResult({ username: user.username, password: data.new_password });
      setShowPasswordDialog(true);
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    }
  };

  const getInitials = (name: string) => name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);

  const getRoleBadgeColor = (role: string) => {
    const colors: Record<string, string> = {
      admin: 'bg-red-100 text-red-700',
      manager: 'bg-blue-100 text-blue-700',
      supervisor: 'bg-orange-100 text-orange-700',
      cashier: 'bg-green-100 text-green-700',
      owner: 'bg-purple-100 text-purple-700',
      super_admin: 'bg-purple-100 text-purple-700',
      accountant: 'bg-teal-100 text-teal-700',
      storekeeper: 'bg-amber-100 text-amber-700',
    };
    return colors[role] || 'bg-gray-100 text-gray-700';
  };

  const filteredUsers = users.filter(user => {
    const matchesSearch = user.full_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         user.username?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesRole = roleFilter === 'all' || user.roles.includes(roleFilter);
    const matchesStatus = statusFilter === 'all' || 
                         (statusFilter === 'active' && user.is_active) ||
                         (statusFilter === 'disabled' && !user.is_active);
    return matchesSearch && matchesRole && matchesStatus;
  });

  return (
    <div className="h-full flex flex-col gap-3">
      {/* Stats */}
      <div className="grid grid-cols-4 gap-3">
        <Card className="p-3">
          <div className="text-center">
            <div className="text-xl font-bold">{users.length}</div>
            <div className="text-xs text-muted-foreground uppercase">Total</div>
          </div>
        </Card>
        <Card className="p-3">
          <div className="text-center">
            <div className="text-xl font-bold text-green-600">{users.filter(u => u.is_active).length}</div>
            <div className="text-xs text-muted-foreground uppercase">Active</div>
          </div>
        </Card>
        <Card className="p-3">
          <div className="text-center">
            <div className="text-xl font-bold text-red-600">{users.filter(u => u.roles?.includes('admin')).length}</div>
            <div className="text-xs text-muted-foreground uppercase">Admins</div>
          </div>
        </Card>
        <Card className="p-3">
          <div className="text-center">
            <div className="text-xl font-bold text-blue-600">{users.filter(u => u.roles?.includes('cashier')).length}</div>
            <div className="text-xs text-muted-foreground uppercase">Cashiers</div>
          </div>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search users..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-8 h-8 text-sm"
          />
        </div>
        <Select value={roleFilter} onValueChange={setRoleFilter}>
          <SelectTrigger className="w-32 h-8 text-sm">
            <SelectValue placeholder="Role" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Roles</SelectItem>
            <SelectItem value="admin">Admin</SelectItem>
            <SelectItem value="manager">Manager</SelectItem>
            <SelectItem value="supervisor">Supervisor</SelectItem>
            <SelectItem value="cashier">Cashier</SelectItem>
            <SelectItem value="accountant">Accountant</SelectItem>
            <SelectItem value="storekeeper">Storekeeper</SelectItem>
          </SelectContent>
        </Select>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-28 h-8 text-sm">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="disabled">Disabled</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Users Table */}
      <Card className="flex-1 overflow-hidden">
        <ScrollArea className="h-full">
          <Table>
            <TableHeader>
              <TableRow className="text-xs uppercase">
                <TableHead className="w-[200px]">USER</TableHead>
                <TableHead>ROLE</TableHead>
                <TableHead>PHONE</TableHead>
                <TableHead>ID NUMBER</TableHead>
                <TableHead className="text-center">FINGERPRINT</TableHead>
                <TableHead className="text-center">STATUS</TableHead>
                <TableHead className="text-right">ACTIONS</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-8">
                    <Loader2 className="h-5 w-5 animate-spin mx-auto" />
                  </TableCell>
                </TableRow>
              ) : filteredUsers.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                    No users found
                  </TableCell>
                </TableRow>
              ) : (
                filteredUsers.map((user) => (
                  <TableRow key={user.id} className="text-sm">
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Avatar className="h-7 w-7">
                          <AvatarFallback className="text-xs bg-primary/10 text-primary">
                            {getInitials(user.full_name || 'U')}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <div className="font-medium text-xs">{user.full_name}</div>
                          <div className="text-xs text-muted-foreground">@{user.username}</div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-1 flex-wrap">
                        {user.roles.map((role: string) => (
                          <Badge key={role} className={`text-[10px] px-1.5 py-0 ${getRoleBadgeColor(role)}`}>
                            {role.toUpperCase()}
                          </Badge>
                        ))}
                      </div>
                    </TableCell>
                    <TableCell className="text-xs">{user.phone_number || '-'}</TableCell>
                    <TableCell className="text-xs">{user.id_number || '-'}</TableCell>
                    <TableCell className="text-center">
                      {user.fingerprint ? (
                        <Badge variant="outline" className="text-[10px] bg-green-50 text-green-700">
                          <Fingerprint className="h-3 w-3 mr-1" /> Enrolled
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="text-[10px] text-muted-foreground">
                          Not Set
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-center">
                      <Switch
                        checked={user.is_active}
                        onCheckedChange={() => handleToggleStatus(user)}
                        className="scale-75"
                      />
                    </TableCell>
                    <TableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="sm" className="h-7 w-7 p-0">
                            <MoreVertical className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="text-xs">
                          <PermissionGate permission="users.edit">
                            <DropdownMenuItem onClick={() => onEditUser(user)}>
                              <Edit className="h-3.5 w-3.5 mr-2" /> Edit User
                            </DropdownMenuItem>
                          </PermissionGate>
                          <PermissionGate permission="users.manage_permissions">
                            <DropdownMenuItem onClick={() => onManagePermissions(user.user_id)}>
                              <Shield className="h-3.5 w-3.5 mr-2" /> Permissions
                            </DropdownMenuItem>
                          </PermissionGate>
                          <DropdownMenuItem onClick={() => onManageFingerprint(user.user_id)}>
                            <Fingerprint className="h-3.5 w-3.5 mr-2" /> Fingerprint
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <PermissionGate permission="users.reset_password">
                            <DropdownMenuItem onClick={() => handleResetPassword(user)}>
                              <Key className="h-3.5 w-3.5 mr-2" /> Reset Password
                            </DropdownMenuItem>
                          </PermissionGate>
                          <PermissionGate permission="users.delete">
                            <DropdownMenuItem 
                              className="text-destructive"
                              onClick={() => { setUserToDelete(user); setShowDeleteDialog(true); }}
                            >
                              <Trash2 className="h-3.5 w-3.5 mr-2" /> Delete
                            </DropdownMenuItem>
                          </PermissionGate>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </ScrollArea>
      </Card>

      {/* Delete Dialog */}
      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete User</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete {userToDelete?.full_name}? This will deactivate the user.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteUser} className="bg-destructive text-destructive-foreground">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Password Reset Dialog */}
      <AlertDialog open={showPasswordDialog} onOpenChange={setShowPasswordDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Password Reset Successful</AlertDialogTitle>
            <AlertDialogDescription className="space-y-3">
              <p>New password for <strong>{resetPasswordResult?.username}</strong>:</p>
              <div className="bg-muted p-3 rounded-md font-mono text-center text-lg">
                {resetPasswordResult?.password}
              </div>
              <p className="text-xs text-muted-foreground">
                Please copy this password and share it securely with the user.
              </p>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                navigator.clipboard.writeText(resetPasswordResult?.password || '');
                toast({ title: "Copied", description: "Password copied to clipboard" });
              }}
            >
              Copy Password
            </Button>
            <AlertDialogAction>Close</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default UserListTab;
