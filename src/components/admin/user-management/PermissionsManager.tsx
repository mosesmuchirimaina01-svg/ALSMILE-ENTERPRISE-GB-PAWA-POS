import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Shield, Save, Loader2, User, CheckCircle2 } from 'lucide-react';
import { useToast } from "@/hooks/use-toast";
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { logAudit } from '@/lib/auditLog';
import { PERMISSION_GROUPS, DEFAULT_ROLE_PERMISSIONS, toggleGroupSelectAll, isGroupFullySelected, isGroupPartiallySelected } from '@/lib/permissions';

interface PermissionsManagerProps {
  selectedUserId: string | null;
  onSelectUser: (userId: string) => void;
}

const PermissionsManager: React.FC<PermissionsManagerProps> = ({ selectedUserId, onSelectUser }) => {
  const { toast } = useToast();
  const { selectedCompany } = useAuth();
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>([]);
  const [originalPermissions, setOriginalPermissions] = useState<string[]>([]);
  const [selectedUser, setSelectedUser] = useState<any>(null);

  useEffect(() => {
    fetchUsers();
  }, [selectedCompany]);

  useEffect(() => {
    if (selectedUserId && users.length > 0) {
      const user = users.find(u => u.user_id === selectedUserId);
      if (user) {
        setSelectedUser(user);
        fetchUserPermissions(user.user_id);
      }
    }
  }, [selectedUserId, users]);

  const fetchUsers = async () => {
    if (!selectedCompany) return;
    
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('company_id', selectedCompany.id)
        .eq('is_active', true);

      if (error) throw error;

      const usersWithRoles = await Promise.all(
        (data || []).map(async (p) => {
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

  const fetchUserPermissions = async (userId: string) => {
    try {
      const { data, error } = await supabase
        .from('user_permissions')
        .select('permission_key')
        .eq('user_id', userId)
        .eq('enabled', true);

      if (error) throw error;

      const perms = data?.map(p => p.permission_key) || [];
      setSelectedPermissions(perms);
      setOriginalPermissions(perms);
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    }
  };

  const handleUserSelect = (userId: string) => {
    onSelectUser(userId);
    const user = users.find(u => u.user_id === userId);
    if (user) {
      setSelectedUser(user);
      fetchUserPermissions(userId);
    }
  };

  const handleTogglePermission = (permissionKey: string) => {
    setSelectedPermissions(prev =>
      prev.includes(permissionKey)
        ? prev.filter(p => p !== permissionKey)
        : [...prev, permissionKey]
    );
  };

  const handleToggleGroup = (groupKey: string) => {
    const isFullySelected = isGroupFullySelected(selectedPermissions, groupKey);
    setSelectedPermissions(toggleGroupSelectAll(selectedPermissions, groupKey, !isFullySelected));
  };

  const handleApplyRoleDefaults = () => {
    if (!selectedUser) return;
    const role = selectedUser.roles?.[0] || 'cashier';
    setSelectedPermissions(DEFAULT_ROLE_PERMISSIONS[role] || []);
    toast({ title: "Applied", description: `Default ${role} permissions applied` });
  };

  const handleSave = async () => {
    if (!selectedUser) return;

    setSaving(true);
    try {
      // Delete existing permissions
      await supabase
        .from('user_permissions')
        .delete()
        .eq('user_id', selectedUser.user_id);

      // Insert new permissions
      if (selectedPermissions.length > 0) {
        const permissionsToInsert = selectedPermissions.map(key => ({
          user_id: selectedUser.user_id,
          permission_key: key,
          enabled: true
        }));

        const { error } = await supabase
          .from('user_permissions')
          .insert(permissionsToInsert);

        if (error) throw error;
      }

      await logAudit({
        action: 'USER_PERMISSIONS_UPDATED',
        entityType: 'user_permissions',
        entityId: selectedUser.user_id,
        companyId: selectedCompany?.id,
        oldValues: { permissions: originalPermissions },
        newValues: { permissions: selectedPermissions },
      });
      setOriginalPermissions(selectedPermissions);
      toast({ title: "Success", description: "Permissions saved successfully" });
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const hasChanges = JSON.stringify(selectedPermissions.sort()) !== JSON.stringify(originalPermissions.sort());
  const getInitials = (name: string) => name?.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) || 'U';

  return (
    <div className="h-full flex gap-4">
      {/* Left: User Selection */}
      <Card className="w-1/4">
        <CardHeader className="py-3 px-4">
          <CardTitle className="text-xs uppercase flex items-center gap-2">
            <User className="h-4 w-4" />
            SELECT USER
          </CardTitle>
        </CardHeader>
        <ScrollArea className="h-[calc(100vh-280px)]">
          <CardContent className="px-2 space-y-1">
            {loading ? (
              <div className="text-center py-4">
                <Loader2 className="h-5 w-5 animate-spin mx-auto" />
              </div>
            ) : (
              users.map((user) => (
                <div
                  key={user.user_id}
                  onClick={() => handleUserSelect(user.user_id)}
                  className={`flex items-center gap-2 p-2 rounded cursor-pointer transition-colors ${
                    selectedUser?.user_id === user.user_id
                      ? 'bg-primary/10 border-l-2 border-primary'
                      : 'hover:bg-muted'
                  }`}
                >
                  <Avatar className="h-7 w-7">
                    <AvatarFallback className="text-[10px] bg-primary/10 text-primary">
                      {getInitials(user.full_name)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-medium truncate">{user.full_name}</div>
                    <div className="text-[10px] text-muted-foreground">
                      {user.roles?.[0]?.toUpperCase() || 'NO ROLE'}
                    </div>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </ScrollArea>
      </Card>

      {/* Right: Permissions Matrix */}
      <Card className="flex-1">
        <CardHeader className="py-3 px-4 flex flex-row items-center justify-between">
          <CardTitle className="text-xs uppercase flex items-center gap-2">
            <Shield className="h-4 w-4" />
            {selectedUser ? `PERMISSIONS: ${selectedUser.full_name}` : 'SELECT A USER'}
          </CardTitle>
          {selectedUser && (
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                className="h-7 text-xs"
                onClick={handleApplyRoleDefaults}
              >
                Apply Role Defaults
              </Button>
              <Button
                size="sm"
                className="h-7 text-xs"
                onClick={handleSave}
                disabled={saving || !hasChanges}
              >
                {saving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" />
                ) : (
                  <Save className="h-3.5 w-3.5 mr-1" />
                )}
                SAVE
              </Button>
            </div>
          )}
        </CardHeader>
        
        {selectedUser ? (
          <ScrollArea className="h-[calc(100vh-280px)]">
            <CardContent className="px-4 space-y-3">
              {PERMISSION_GROUPS.map((group) => {
                const fullySelected = isGroupFullySelected(selectedPermissions, group.key);
                const partiallySelected = isGroupPartiallySelected(selectedPermissions, group.key);
                
                return (
                  <div key={group.key} className="space-y-2">
                    <div className="flex items-center gap-2 bg-muted/50 p-2 rounded">
                      <Checkbox
                        checked={fullySelected}
                        ref={(el) => {
                          if (el) (el as any).indeterminate = partiallySelected && !fullySelected;
                        }}
                        onCheckedChange={() => handleToggleGroup(group.key)}
                        className="h-3.5 w-3.5"
                      />
                      <span className="text-xs font-semibold uppercase">{group.label}</span>
                      <Badge variant="outline" className="text-[9px] ml-auto">
                        {group.permissions.filter(p => selectedPermissions.includes(p.key)).length}/{group.permissions.length}
                      </Badge>
                    </div>
                    <div className="grid grid-cols-4 gap-x-4 gap-y-1 pl-6">
                      {group.permissions.filter(p => !p.key.includes('select_all')).map((perm) => (
                        <div key={perm.key} className="flex items-center gap-1.5">
                          <Checkbox
                            id={`perm-${perm.key}`}
                            checked={selectedPermissions.includes(perm.key)}
                            onCheckedChange={() => handleTogglePermission(perm.key)}
                            className="h-3 w-3"
                          />
                          <Label htmlFor={`perm-${perm.key}`} className="text-[10px] cursor-pointer leading-tight">
                            {perm.label}
                          </Label>
                        </div>
                      ))}
                    </div>
                    <Separator />
                  </div>
                );
              })}
            </CardContent>
          </ScrollArea>
        ) : (
          <CardContent className="h-[calc(100vh-280px)] flex items-center justify-center">
            <p className="text-muted-foreground text-sm">Select a user to manage permissions</p>
          </CardContent>
        )}
      </Card>
    </div>
  );
};

export default PermissionsManager;
