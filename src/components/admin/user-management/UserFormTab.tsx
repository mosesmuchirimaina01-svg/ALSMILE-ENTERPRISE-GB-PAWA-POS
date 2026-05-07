import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { UserPlus, Save, Loader2, Shield } from 'lucide-react';
import { useToast } from "@/hooks/use-toast";
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { PERMISSION_GROUPS, DEFAULT_ROLE_PERMISSIONS, toggleGroupSelectAll, isGroupFullySelected } from '@/lib/permissions';

interface UserFormTabProps {
  mode: 'create' | 'edit';
  user?: any;
  onSuccess: () => void;
}

const UserFormTab: React.FC<UserFormTabProps> = ({ mode, user, onSuccess }) => {
  const { toast } = useToast();
  const { selectedCompany } = useAuth();
  const [saving, setSaving] = useState(false);
  
  const [formData, setFormData] = useState({
    username: user?.username || '',
    full_name: user?.full_name || '',
    password: '',
    confirmPassword: '',
    role: user?.roles?.[0] || 'cashier',
    phone_number: user?.phone_number || '',
    id_number: user?.id_number || '',
    fingerprint: user?.fingerprint || '',
  });
  
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>(
    user?.roles?.[0] ? DEFAULT_ROLE_PERMISSIONS[user.roles[0]] || [] : DEFAULT_ROLE_PERMISSIONS['cashier']
  );

  const generatePassword = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
    let password = '@';
    for (let i = 0; i < 8; i++) {
      password += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return password + new Date().getFullYear();
  };

  const handleRoleChange = (role: string) => {
    setFormData(prev => ({ ...prev, role }));
    // Apply default permissions for the selected role
    setSelectedPermissions(DEFAULT_ROLE_PERMISSIONS[role] || []);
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

  const handleSubmit = async () => {
    if (!selectedCompany) {
      toast({ title: "Error", description: "No company selected", variant: "destructive" });
      return;
    }

    if (!formData.full_name || !formData.username) {
      toast({ title: "Error", description: "Full Name and Username are required", variant: "destructive" });
      return;
    }

    if (mode === 'create' && formData.password && formData.password !== formData.confirmPassword) {
      toast({ title: "Error", description: "Passwords do not match", variant: "destructive" });
      return;
    }

    setSaving(true);
    try {
      if (mode === 'create') {
        const password = formData.password || generatePassword();
        
        const { data, error } = await supabase.functions.invoke('create-user', {
          body: {
            password,
            username: formData.username,
            full_name: formData.full_name,
            role: formData.role,
            company_id: selectedCompany.id,
            phone_number: formData.phone_number,
            id_number: formData.id_number,
            fingerprint: formData.fingerprint,
            permissions: selectedPermissions,
          }
        });

        if (error) throw error;
        if (!data.success) throw new Error(data.error);

        toast({
          title: "User Created",
          description: `Password: ${password}`,
        });
      } else {
        // Update existing user
        const { error: profileError } = await supabase
          .from('profiles')
          .update({
            full_name: formData.full_name,
            phone_number: formData.phone_number,
            id_number: formData.id_number,
            fingerprint: formData.fingerprint,
          })
          .eq('id', user.id);

        if (profileError) throw profileError;

        // Update role
        const { error: roleError } = await supabase
          .from('user_roles')
          .upsert({
            user_id: user.user_id,
            role: formData.role as any,
          }, { onConflict: 'user_id,role' });

        if (roleError) throw roleError;

        // Update permissions
        // First delete existing permissions
        await supabase
          .from('user_permissions')
          .delete()
          .eq('user_id', user.user_id);

        // Insert new permissions
        if (selectedPermissions.length > 0) {
          const permissionsToInsert = selectedPermissions.map(key => ({
            user_id: user.user_id,
            permission_key: key,
            enabled: true
          }));

          const { error: permError } = await supabase
            .from('user_permissions')
            .insert(permissionsToInsert);

          if (permError) throw permError;
        }

        toast({ title: "Success", description: "User updated successfully" });
      }

      onSuccess();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="h-full flex gap-4">
      {/* Left: User Details */}
      <Card className="w-1/3">
        <CardHeader className="py-3 px-4">
          <CardTitle className="text-sm uppercase flex items-center gap-2">
            <UserPlus className="h-4 w-4" />
            {mode === 'create' ? 'CREATE USER' : 'EDIT USER'}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 px-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2">
              <Label className="text-xs">Full Name *</Label>
              <Input
                value={formData.full_name}
                onChange={(e) => setFormData(prev => ({ ...prev, full_name: e.target.value }))}
                className="h-8 text-sm"
                placeholder="John Doe"
              />
            </div>
            <div className="col-span-2">
              <Label className="text-xs">Username *</Label>
              <Input
                value={formData.username}
                onChange={(e) => setFormData(prev => ({ ...prev, username: e.target.value }))}
                className="h-8 text-sm"
                placeholder="johndoe"
                disabled={mode === 'edit'}
              />
            </div>
            {mode === 'create' && (
              <>
                <div>
                  <Label className="text-xs">Password</Label>
                  <Input
                    type="password"
                    value={formData.password}
                    onChange={(e) => setFormData(prev => ({ ...prev, password: e.target.value }))}
                    className="h-8 text-sm"
                    placeholder="Auto-generated"
                  />
                </div>
                <div>
                  <Label className="text-xs">Confirm</Label>
                  <Input
                    type="password"
                    value={formData.confirmPassword}
                    onChange={(e) => setFormData(prev => ({ ...prev, confirmPassword: e.target.value }))}
                    className="h-8 text-sm"
                  />
                </div>
              </>
            )}
            <div>
              <Label className="text-xs">Phone</Label>
              <Input
                value={formData.phone_number}
                onChange={(e) => setFormData(prev => ({ ...prev, phone_number: e.target.value }))}
                className="h-8 text-sm"
                placeholder="+254..."
              />
            </div>
            <div>
              <Label className="text-xs">ID Number</Label>
              <Input
                value={formData.id_number}
                onChange={(e) => setFormData(prev => ({ ...prev, id_number: e.target.value }))}
                className="h-8 text-sm"
              />
            </div>
            <div className="col-span-2">
              <Label className="text-xs">Role</Label>
              <Select value={formData.role} onValueChange={handleRoleChange}>
                <SelectTrigger className="h-8 text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="owner">Owner</SelectItem>
                  <SelectItem value="admin">Admin</SelectItem>
                  <SelectItem value="manager">Manager</SelectItem>
                  <SelectItem value="accountant">Accountant</SelectItem>
                  <SelectItem value="storekeeper">Storekeeper</SelectItem>
                  <SelectItem value="supervisor">Supervisor</SelectItem>
                  <SelectItem value="cashier">Cashier</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="col-span-2">
              <Label className="text-xs">Fingerprint ID</Label>
              <Input
                value={formData.fingerprint}
                onChange={(e) => setFormData(prev => ({ ...prev, fingerprint: e.target.value }))}
                className="h-8 text-sm"
                placeholder="Scan or enter ID"
              />
            </div>
          </div>
          
          <Button 
            onClick={handleSubmit} 
            disabled={saving}
            className="w-full h-8 text-xs uppercase mt-4"
          >
            {saving ? (
              <><Loader2 className="h-3.5 w-3.5 mr-2 animate-spin" /> Saving...</>
            ) : (
              <><Save className="h-3.5 w-3.5 mr-2" /> {mode === 'create' ? 'CREATE USER' : 'SAVE CHANGES'}</>
            )}
          </Button>
        </CardContent>
      </Card>

      {/* Right: Permissions */}
      <Card className="flex-1">
        <CardHeader className="py-3 px-4">
          <CardTitle className="text-sm uppercase flex items-center gap-2">
            <Shield className="h-4 w-4" />
            PERMISSIONS
          </CardTitle>
        </CardHeader>
        <ScrollArea className="h-[calc(100vh-280px)]">
          <CardContent className="px-4 space-y-4">
            {PERMISSION_GROUPS.map((group) => (
              <div key={group.key} className="space-y-2">
                <div className="flex items-center gap-2">
                  <Checkbox
                    checked={isGroupFullySelected(selectedPermissions, group.key)}
                    onCheckedChange={() => handleToggleGroup(group.key)}
                    className="h-3.5 w-3.5"
                  />
                  <span className="text-xs font-semibold uppercase text-primary">{group.label}</span>
                </div>
                <div className="grid grid-cols-3 gap-2 pl-5">
                  {group.permissions.filter(p => !p.key.includes('select_all')).map((perm) => (
                    <div key={perm.key} className="flex items-center gap-1.5">
                      <Checkbox
                        id={perm.key}
                        checked={selectedPermissions.includes(perm.key)}
                        onCheckedChange={() => handleTogglePermission(perm.key)}
                        className="h-3 w-3"
                      />
                      <Label htmlFor={perm.key} className="text-[11px] cursor-pointer">
                        {perm.label}
                      </Label>
                    </div>
                  ))}
                </div>
                <Separator className="mt-2" />
              </div>
            ))}
          </CardContent>
        </ScrollArea>
      </Card>
    </div>
  );
};

export default UserFormTab;
