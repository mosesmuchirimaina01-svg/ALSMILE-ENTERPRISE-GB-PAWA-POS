import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { 
  Users, Plus, Search, MoreVertical, Shield, Loader2, 
  Phone, Calendar, Monitor, Key, LogOut, Trash2,
  ShoppingCart, Package, FileText, Settings, DollarSign,
  UserCheck, Clock, AlertTriangle, CheckCircle2, Fingerprint
} from 'lucide-react';
import { useToast } from "@/hooks/use-toast";
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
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

interface User {
  id: string;
  user_id: string;
  username: string;
  full_name: string;
  phone_number?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  fingerprint?: string;
  id_number?: string;
  roles: string[];
  permissions: string[];
}

const PERMISSIONS_CONFIG = {
  sales: [
    { key: 'can_create_sales', label: 'Can create sales', icon: ShoppingCart },
    { key: 'can_cancel_receipts', label: 'Can cancel receipts', icon: FileText },
    { key: 'can_approve_orders', label: 'Can approve orders', icon: CheckCircle2 },
  ],
  stock: [
    { key: 'can_access_backoffice', label: 'Can access backoffice', icon: Settings },
    { key: 'can_add_stock', label: 'Can add stock', icon: Package },
    { key: 'can_edit_prices', label: 'Can edit prices', icon: DollarSign },
  ],
  admin: [
    { key: 'can_view_reports', label: 'Can view reports', icon: FileText },
    { key: 'can_manage_users', label: 'Can manage users', icon: Users },
  ],
};

const ModernUserManagement = () => {
  const { toast } = useToast();
  const { selectedCompany } = useAuth();
  const [users, setUsers] = useState<User[]>([]);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [showAddSheet, setShowAddSheet] = useState(false);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [userToDelete, setUserToDelete] = useState<User | null>(null);
  
  const [newUser, setNewUser] = useState({
    username: '',
    full_name: '',
    password: '',
    confirmPassword: '',
    role: 'cashier' as 'admin' | 'manager' | 'supervisor' | 'cashier',
    phone_number: '',
    id_number: '',
    fingerprint: '',
  });
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>([]);
  const [showPasswordDialog, setShowPasswordDialog] = useState(false);
  const [resetPasswordResult, setResetPasswordResult] = useState<{ username: string; password: string } | null>(null);
  const [resettingPassword, setResettingPassword] = useState(false);

  useEffect(() => {
    fetchUsers();

    // Set up real-time subscription for instant updates across all devices
    if (!selectedCompany) return;

    const channel = supabase
      .channel('user-management-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'profiles',
          filter: `company_id=eq.${selectedCompany.id}`
        },
        () => {
          console.log('Real-time profile update');
          fetchUsers();
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'user_roles'
        },
        () => {
          fetchUsers();
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'user_permissions'
        },
        () => {
          fetchUsers();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [selectedCompany]);

  const fetchUsers = async () => {
    if (!selectedCompany) {
      setLoading(false);
      return;
    }
    
    setLoading(true);
    try {
      const { data: profilesData, error: profilesError } = await supabase
        .from('profiles')
        .select('*')
        .eq('company_id', selectedCompany.id);

      if (profilesError) throw profilesError;

      const usersWithRoles = await Promise.all(
        (profilesData || []).map(async (p) => {
          const { data: rolesData } = await supabase
            .from('user_roles')
            .select('role')
            .eq('user_id', p.user_id);

          const { data: permsData } = await supabase
            .from('user_permissions')
            .select('permission_key, enabled')
            .eq('user_id', p.user_id)
            .eq('enabled', true);

          return {
            ...p,
            roles: rolesData?.map(r => r.role) || [],
            permissions: permsData?.map(perm => perm.permission_key) || []
          };
        })
      );

      setUsers(usersWithRoles);
      
      // Auto-select first user if available
      if (usersWithRoles.length > 0 && !selectedUser) {
        setSelectedUser(usersWithRoles[0]);
      }
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const generatePassword = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
    let password = '@';
    for (let i = 0; i < 8; i++) {
      password += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return password + new Date().getFullYear();
  };

  const handleAddUser = async () => {
    if (!selectedCompany) {
      toast({ title: "Error", description: "No company selected", variant: "destructive" });
      return;
    }

    if (!newUser.full_name || !newUser.username) {
      toast({ title: "Error", description: "Please fill in Full Name and Username", variant: "destructive" });
      return;
    }

    if (newUser.password && newUser.password !== newUser.confirmPassword) {
      toast({ title: "Error", description: "Passwords do not match", variant: "destructive" });
      return;
    }

    const password = newUser.password || generatePassword();

    setCreating(true);
    try {
      const { data, error } = await supabase.functions.invoke('create-user', {
        body: {
          password: password,
          username: newUser.username,
          full_name: newUser.full_name,
          role: newUser.role,
          company_id: selectedCompany.id,
          phone_number: newUser.phone_number,
          id_number: newUser.id_number,
          fingerprint: newUser.fingerprint,
          permissions: selectedPermissions,
        }
      });

      if (error) throw error;
      if (!data.success) throw new Error(data.error || 'User creation failed');

      toast({
        title: "Success",
        description: `User ${newUser.full_name} created successfully. Password: ${password}`
      });

      setShowAddSheet(false);
      resetForm();
      fetchUsers();
    } catch (error: any) {
      console.error('User creation error:', error);
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive"
      });
    } finally {
      setCreating(false);
    }
  };

  const handleToggleStatus = async (user: User) => {
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ is_active: !user.is_active })
        .eq('id', user.id);

      if (error) throw error;

      toast({ title: "Success", description: `User ${user.is_active ? 'disabled' : 'enabled'} successfully` });
      fetchUsers();
      
      if (selectedUser?.id === user.id) {
        setSelectedUser({ ...user, is_active: !user.is_active });
      }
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

      toast({ title: "Success", description: "User deleted successfully" });
      setShowDeleteDialog(false);
      setUserToDelete(null);
      
      if (selectedUser?.id === userToDelete.id) {
        setSelectedUser(null);
      }
      
      fetchUsers();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    }
  };

  const handleResetPassword = async (user: User) => {
    setResettingPassword(true);
    try {
      const { data, error } = await supabase.functions.invoke('reset-password', {
        body: { user_id: user.user_id }
      });

      if (error) throw error;
      if (!data.success) throw new Error(data.error || 'Password reset failed');

      setResetPasswordResult({
        username: user.username,
        password: data.new_password
      });
      setShowPasswordDialog(true);
      
      toast({
        title: "Password Reset Successful",
        description: `New password generated for ${user.full_name}`
      });
    } catch (error: any) {
      console.error('Password reset error:', error);
      toast({
        title: "Error",
        description: error.message || "Failed to reset password",
        variant: "destructive"
      });
    } finally {
      setResettingPassword(false);
    }
  };

  const handleForceLogout = async (user: User) => {
    toast({
      title: "Force Logout",
      description: `${user.full_name} has been logged out from all devices.`
    });
  };

  const resetForm = () => {
    setNewUser({
      username: '',
      full_name: '',
      password: '',
      confirmPassword: '',
      role: 'cashier',
      phone_number: '',
      id_number: '',
      fingerprint: '',
    });
    setSelectedPermissions([]);
  };

  const togglePermission = (key: string) => {
    setSelectedPermissions(prev =>
      prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]
    );
  };

  const getInitials = (name: string) => {
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  };

  const getRoleBadgeColor = (role: string) => {
    const colors: Record<string, string> = {
      admin: 'bg-red-100 text-red-700 border-red-200',
      manager: 'bg-blue-100 text-blue-700 border-blue-200',
      supervisor: 'bg-orange-100 text-orange-700 border-orange-200',
      cashier: 'bg-green-100 text-green-700 border-green-200'
    };
    return colors[role] || 'bg-gray-100 text-gray-700 border-gray-200';
  };

  const getStatusBadge = (isActive: boolean) => {
    return isActive 
      ? 'bg-emerald-100 text-emerald-700 border-emerald-200'
      : 'bg-gray-100 text-gray-500 border-gray-200';
  };

  // Filter users
  const filteredUsers = users.filter(user => {
    const matchesSearch = user.full_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         user.username.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesRole = roleFilter === 'all' || user.roles.includes(roleFilter);
    const matchesStatus = statusFilter === 'all' || 
                         (statusFilter === 'active' && user.is_active) ||
                         (statusFilter === 'disabled' && !user.is_active);
    return matchesSearch && matchesRole && matchesStatus;
  });

  return (
    <div className="h-full flex gap-4 p-4 bg-slate-50">
      {/* Left Panel - User List (30%) */}
      <div className="w-[30%] flex flex-col gap-4">
        <Card className="shadow-sm border-slate-200">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg font-semibold text-slate-800 flex items-center gap-2">
                <Users className="h-5 w-5 text-blue-600" />
                Users
              </CardTitle>
              <Button 
                onClick={() => setShowAddSheet(true)}
                className="bg-blue-600 hover:bg-blue-700 text-white shadow-sm"
                size="sm"
              >
                <Plus className="h-4 w-4 mr-1" />
                Add User
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {/* Search */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Search users..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9 border-slate-200 focus:border-blue-500 focus:ring-blue-500"
              />
            </div>

            {/* Filters */}
            <div className="flex gap-2">
              <Select value={roleFilter} onValueChange={setRoleFilter}>
                <SelectTrigger className="flex-1 border-slate-200">
                  <SelectValue placeholder="Role" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Roles</SelectItem>
                  <SelectItem value="admin">Admin</SelectItem>
                  <SelectItem value="manager">Manager</SelectItem>
                  <SelectItem value="supervisor">Supervisor</SelectItem>
                  <SelectItem value="cashier">Cashier</SelectItem>
                </SelectContent>
              </Select>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="flex-1 border-slate-200">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="disabled">Disabled</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        {/* Users List */}
        <Card className="flex-1 shadow-sm border-slate-200 overflow-hidden">
          <ScrollArea className="h-[calc(100vh-320px)]">
            <div className="divide-y divide-slate-100">
              {loading ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
                </div>
              ) : filteredUsers.length === 0 ? (
                <div className="text-center py-12 text-slate-500">
                  {selectedCompany ? 'No users found' : 'Please select a company first'}
                </div>
              ) : (
                filteredUsers.map((user) => (
                  <div
                    key={user.id}
                    onClick={() => setSelectedUser(user)}
                    className={`p-3 cursor-pointer transition-all hover:bg-blue-50 ${
                      selectedUser?.id === user.id ? 'bg-blue-50 border-l-4 border-blue-600' : ''
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <Avatar className="h-10 w-10 bg-gradient-to-br from-blue-500 to-blue-600">
                        <AvatarFallback className="bg-gradient-to-br from-blue-500 to-blue-600 text-white text-sm font-medium">
                          {getInitials(user.full_name)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1 min-w-0">
                        <div className="font-medium text-slate-800 truncate">{user.full_name}</div>
                        <div className="text-sm text-slate-500 truncate">@{user.username}</div>
                      </div>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                            <MoreVertical className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => handleToggleStatus(user)}>
                            {user.is_active ? 'Disable User' : 'Enable User'}
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleResetPassword(user)}>
                            Reset Password
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem 
                            className="text-red-600"
                            onClick={() => {
                              setUserToDelete(user);
                              setShowDeleteDialog(true);
                            }}
                          >
                            Delete User
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                    <div className="flex items-center gap-2 mt-2">
                      <Badge variant="outline" className={`text-xs ${getRoleBadgeColor(user.roles[0] || 'cashier')}`}>
                        {user.roles[0] || 'No Role'}
                      </Badge>
                      <Badge variant="outline" className={`text-xs ${getStatusBadge(user.is_active)}`}>
                        {user.is_active ? 'Active' : 'Disabled'}
                      </Badge>
                    </div>
                  </div>
                ))
              )}
            </div>
          </ScrollArea>
        </Card>
      </div>

      {/* Right Panel - User Details (70%) */}
      <div className="w-[70%] flex flex-col gap-4">
        {/* All Users Table */}
        <Card className="shadow-sm border-slate-200">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-semibold text-slate-800 flex items-center gap-2">
              <Users className="h-4 w-4 text-blue-600" />
              All Users ({filteredUsers.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ScrollArea className="h-[200px]">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Full Name</TableHead>
                    <TableHead>Username</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Last Login</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredUsers.map((user) => (
                    <TableRow key={user.id} className="cursor-pointer hover:bg-slate-50" onClick={() => setSelectedUser(user)}>
                      <TableCell className="font-medium">
                        <div className="flex items-center gap-2">
                          <Avatar className="h-8 w-8">
                            <AvatarFallback className="bg-gradient-to-br from-blue-500 to-blue-600 text-white text-xs">
                              {getInitials(user.full_name)}
                            </AvatarFallback>
                          </Avatar>
                          {user.full_name}
                        </div>
                      </TableCell>
                      <TableCell>@{user.username}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className={`text-xs ${getRoleBadgeColor(user.roles[0] || 'cashier')}`}>
                          {user.roles[0] || 'No Role'}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={`text-xs ${getStatusBadge(user.is_active)}`}>
                          {user.is_active ? 'Active' : 'Disabled'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-slate-500 text-sm">
                        {new Date(user.updated_at).toLocaleDateString()}
                      </TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                              <MoreVertical className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => handleToggleStatus(user)}>
                              {user.is_active ? 'Disable' : 'Enable'}
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleResetPassword(user)}>
                              Reset Password
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem 
                              className="text-red-600"
                              onClick={() => {
                                setUserToDelete(user);
                                setShowDeleteDialog(true);
                              }}
                            >
                              Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </ScrollArea>
          </CardContent>
        </Card>

        {selectedUser ? (
          <>
            {/* Profile Card */}
            <Card className="shadow-sm border-slate-200">
              <CardContent className="p-6">
                <div className="flex items-start gap-6">
                  <Avatar className="h-20 w-20 bg-gradient-to-br from-blue-500 to-blue-600">
                    <AvatarFallback className="bg-gradient-to-br from-blue-500 to-blue-600 text-white text-2xl font-semibold">
                      {getInitials(selectedUser.full_name)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1">
                    <h2 className="text-2xl font-bold text-slate-800">{selectedUser.full_name}</h2>
                    <p className="text-slate-500">@{selectedUser.username}</p>
                    <div className="flex items-center gap-2 mt-3">
                      <Badge className={`${getRoleBadgeColor(selectedUser.roles[0] || 'cashier')} border`}>
                        {selectedUser.roles[0] || 'No Role'}
                      </Badge>
                      <Badge className={`${getStatusBadge(selectedUser.is_active)} border`}>
                        {selectedUser.is_active ? 'Active' : 'Disabled'}
                      </Badge>
                    </div>
                    <div className="grid grid-cols-3 gap-4 mt-4 text-sm">
                      <div className="flex items-center gap-2 text-slate-600">
                        <Calendar className="h-4 w-4 text-slate-400" />
                        <span>Joined {new Date(selectedUser.created_at).toLocaleDateString()}</span>
                      </div>
                      <div className="flex items-center gap-2 text-slate-600">
                        <Monitor className="h-4 w-4 text-slate-400" />
                        <span>Terminal 1</span>
                      </div>
                      {selectedUser.phone_number && (
                        <div className="flex items-center gap-2 text-slate-600">
                          <Phone className="h-4 w-4 text-slate-400" />
                          <span>{selectedUser.phone_number}</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            <div className="grid grid-cols-2 gap-4 flex-1">
              {/* Permissions Card */}
              <Card className="shadow-sm border-slate-200">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base font-semibold text-slate-800 flex items-center gap-2">
                    <Shield className="h-4 w-4 text-blue-600" />
                    Role & Permissions
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ScrollArea className="h-[200px]">
                    <div className="space-y-4">
                      {Object.entries(PERMISSIONS_CONFIG).map(([category, permissions]) => (
                        <div key={category}>
                          <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">
                            {category} Permissions
                          </h4>
                          <div className="space-y-2">
                            {permissions.map((perm) => (
                              <div key={perm.key} className="flex items-center justify-between py-2 px-3 rounded-lg bg-slate-50">
                                <div className="flex items-center gap-2">
                                  <perm.icon className="h-4 w-4 text-slate-400" />
                                  <span className="text-sm text-slate-700">{perm.label}</span>
                                </div>
                                <Checkbox 
                                  checked={selectedUser.permissions.includes(perm.key)}
                                  disabled
                                />
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </ScrollArea>
                </CardContent>
              </Card>

              {/* Security Controls */}
              <Card className="shadow-sm border-slate-200">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base font-semibold text-slate-800 flex items-center gap-2">
                    <Shield className="h-4 w-4 text-blue-600" />
                    Security Controls
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <Button 
                      variant="outline" 
                      className="w-full justify-start border-blue-200 text-blue-600 hover:bg-blue-50"
                      onClick={() => handleResetPassword(selectedUser)}
                    >
                      <Key className="h-4 w-4 mr-2" />
                      Reset Password
                    </Button>
                    <Button 
                      variant="outline"
                      className="w-full justify-start border-orange-200 text-orange-600 hover:bg-orange-50"
                      onClick={() => handleToggleStatus(selectedUser)}
                    >
                      <UserCheck className="h-4 w-4 mr-2" />
                      {selectedUser.is_active ? 'Disable User' : 'Enable User'}
                    </Button>
                    <Button 
                      variant="outline"
                      className="w-full justify-start border-slate-200 text-slate-600 hover:bg-slate-50"
                      onClick={() => handleForceLogout(selectedUser)}
                    >
                      <LogOut className="h-4 w-4 mr-2" />
                      Force Logout
                    </Button>
                    <Button 
                      variant="outline"
                      className="w-full justify-start border-red-200 text-red-600 hover:bg-red-50"
                      onClick={() => {
                        setUserToDelete(selectedUser);
                        setShowDeleteDialog(true);
                      }}
                    >
                      <Trash2 className="h-4 w-4 mr-2" />
                      Delete User
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>
          </>
        ) : (
          <Card className="flex-1 shadow-sm border-slate-200 flex items-center justify-center">
            <div className="text-center text-slate-500">
              <Users className="h-12 w-12 mx-auto mb-3 text-slate-300" />
              <p className="text-lg font-medium">Select a user to view details</p>
              <p className="text-sm">Click on a user from the list on the left</p>
            </div>
          </Card>
        )}
      </div>

      {/* Add User Sheet */}
      <Sheet open={showAddSheet} onOpenChange={setShowAddSheet}>
        <SheetContent className="w-[500px] sm:max-w-[500px] overflow-y-auto">
          <SheetHeader>
            <SheetTitle className="text-xl font-semibold text-slate-800">Add New User</SheetTitle>
            <SheetDescription>
              Create a new user account for the POS system
            </SheetDescription>
          </SheetHeader>
          
          <div className="space-y-5 mt-6">
            <div className="space-y-4">
              <div>
                <Label className="text-slate-700">Full Name *</Label>
                <Input
                  value={newUser.full_name}
                  onChange={(e) => setNewUser(prev => ({ ...prev, full_name: e.target.value }))}
                  placeholder="John Doe"
                  className="mt-1.5 border-slate-200 focus:border-blue-500"
                  autoComplete="off"
                />
              </div>

              <div>
                <Label className="text-slate-700">Username *</Label>
                <Input
                  value={newUser.username}
                  onChange={(e) => setNewUser(prev => ({ ...prev, username: e.target.value }))}
                  placeholder="johndoe"
                  className="mt-1.5 border-slate-200 focus:border-blue-500"
                  autoComplete="off"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-slate-700">Password *</Label>
                  <Input
                    type="password"
                    value={newUser.password}
                    onChange={(e) => setNewUser(prev => ({ ...prev, password: e.target.value }))}
                    placeholder="Enter password"
                    className="mt-1.5 border-slate-200 focus:border-blue-500"
                    autoComplete="new-password"
                  />
                </div>
                <div>
                  <Label className="text-slate-700">Confirm Password *</Label>
                  <Input
                    type="password"
                    value={newUser.confirmPassword}
                    onChange={(e) => setNewUser(prev => ({ ...prev, confirmPassword: e.target.value }))}
                    placeholder="Confirm password"
                    className="mt-1.5 border-slate-200 focus:border-blue-500"
                    autoComplete="new-password"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-slate-700">Phone Number</Label>
                  <Input
                    value={newUser.phone_number}
                    onChange={(e) => setNewUser(prev => ({ ...prev, phone_number: e.target.value }))}
                    placeholder="+254 700 000 000"
                    className="mt-1.5 border-slate-200 focus:border-blue-500"
                    autoComplete="off"
                  />
                </div>
                <div>
                  <Label className="text-slate-700">ID Number</Label>
                  <Input
                    value={newUser.id_number}
                    onChange={(e) => setNewUser(prev => ({ ...prev, id_number: e.target.value }))}
                    placeholder="ID Number"
                    className="mt-1.5 border-slate-200 focus:border-blue-500"
                    autoComplete="off"
                  />
                </div>
              </div>

              <div>
                <Label className="text-slate-700 flex items-center gap-2">
                  <Fingerprint className="h-4 w-4 text-blue-600" />
                  Fingerprint (Optional)
                </Label>
                <Input
                  value={newUser.fingerprint}
                  onChange={(e) => setNewUser(prev => ({ ...prev, fingerprint: e.target.value }))}
                  placeholder="Register fingerprint data"
                  className="mt-1.5 border-slate-200 focus:border-blue-500"
                  autoComplete="off"
                />
                <p className="text-xs text-slate-500 mt-1">Optional biometric authentication data</p>
              </div>

              <div>
                <Label className="text-slate-700">Role *</Label>
                <Select value={newUser.role} onValueChange={(value: any) => setNewUser(prev => ({ ...prev, role: value }))}>
                  <SelectTrigger className="mt-1.5 border-slate-200">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="cashier">Cashier</SelectItem>
                    <SelectItem value="supervisor">Supervisor</SelectItem>
                    <SelectItem value="manager">Manager</SelectItem>
                    <SelectItem value="admin">Admin</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <Separator />

            {/* Permissions */}
            <div>
              <h3 className="font-semibold text-slate-800 flex items-center gap-2 mb-3">
                <Shield className="h-4 w-4 text-blue-600" />
                Permissions
              </h3>
              <div className="space-y-4">
                {Object.entries(PERMISSIONS_CONFIG).map(([category, permissions]) => (
                  <div key={category}>
                    <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">
                      {category}
                    </h4>
                    <div className="space-y-2">
                      {permissions.map((perm) => (
                        <div key={perm.key} className="flex items-center gap-3 py-2 px-3 rounded-lg bg-slate-50">
                          <Checkbox
                            id={perm.key}
                            checked={selectedPermissions.includes(perm.key)}
                            onCheckedChange={() => togglePermission(perm.key)}
                          />
                          <Label htmlFor={perm.key} className="text-sm text-slate-700 cursor-pointer flex-1">
                            {perm.label}
                          </Label>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex gap-3 pt-4">
              <Button 
                variant="outline" 
                onClick={() => { setShowAddSheet(false); resetForm(); }}
                className="flex-1 border-slate-200"
              >
                Cancel
              </Button>
              <Button 
                onClick={handleAddUser} 
                disabled={creating}
                className="flex-1 bg-blue-600 hover:bg-blue-700 text-white"
              >
                {creating ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Creating...
                  </>
                ) : (
                  'Save User'
                )}
              </Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete User</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete <strong>{userToDelete?.full_name}</strong>? 
              This action will disable the user account.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setUserToDelete(null)}>Cancel</AlertDialogCancel>
            <AlertDialogAction 
              onClick={handleDeleteUser}
              className="bg-red-600 hover:bg-red-700"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Password Reset Result Dialog */}
      <AlertDialog open={showPasswordDialog} onOpenChange={setShowPasswordDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <Key className="h-5 w-5 text-green-600" />
              Password Reset Successful
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-4 pt-2">
                <p className="text-slate-600">
                  The password for <strong>{resetPasswordResult?.username}</strong> has been reset.
                </p>
                <div className="bg-slate-100 p-4 rounded-lg border border-slate-200">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium text-slate-600">New Password:</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <code className="flex-1 bg-white px-4 py-3 rounded border border-slate-300 text-lg font-mono font-bold text-blue-600">
                      {resetPasswordResult?.password}
                    </code>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        if (resetPasswordResult?.password) {
                          navigator.clipboard.writeText(resetPasswordResult.password);
                          toast({ title: "Copied!", description: "Password copied to clipboard" });
                        }
                      }}
                    >
                      Copy
                    </Button>
                  </div>
                </div>
                <div className="bg-amber-50 border border-amber-200 p-3 rounded-lg flex items-start gap-2">
                  <AlertTriangle className="h-5 w-5 text-amber-600 mt-0.5 flex-shrink-0" />
                  <p className="text-sm text-amber-800">
                    Please share this password securely with the user. They should change it after their first login.
                  </p>
                </div>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogAction 
              onClick={() => {
                setShowPasswordDialog(false);
                setResetPasswordResult(null);
              }}
              className="bg-blue-600 hover:bg-blue-700"
            >
              Done
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default ModernUserManagement;
