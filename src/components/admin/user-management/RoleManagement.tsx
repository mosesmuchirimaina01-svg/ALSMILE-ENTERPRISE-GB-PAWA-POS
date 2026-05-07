import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Checkbox } from "@/components/ui/checkbox";
import { Separator } from "@/components/ui/separator";
import { Shield, Plus, Edit, Trash2, Save, Loader2 } from 'lucide-react';
import { useToast } from "@/hooks/use-toast";
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { PERMISSION_GROUPS, DEFAULT_ROLE_PERMISSIONS, toggleGroupSelectAll, isGroupFullySelected } from '@/lib/permissions';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { PermissionGate } from '@/components/rbac/PermissionGate';

interface Role {
  id: string;
  name: string;
  description: string;
  permissions: string[];
  isDefault: boolean;
}

const RoleManagement = () => {
  const { toast } = useToast();
  const { selectedCompany } = useAuth();
  const [roles, setRoles] = useState<Role[]>([]);
  const [loading, setLoading] = useState(true);
  const [showDialog, setShowDialog] = useState(false);
  const [editingRole, setEditingRole] = useState<Role | null>(null);
  const [saving, setSaving] = useState(false);

  const [formData, setFormData] = useState({
    name: '',
    description: '',
  });
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>([]);

  // Default system roles
  const defaultRoles: Role[] = [
    { id: 'owner', name: 'Owner', description: 'Full system access — all modules and actions', permissions: DEFAULT_ROLE_PERMISSIONS.owner, isDefault: true },
    { id: 'admin', name: 'Admin', description: 'Full administrative access', permissions: DEFAULT_ROLE_PERMISSIONS.admin, isDefault: true },
    { id: 'manager', name: 'Manager', description: 'Management access without sensitive settings', permissions: DEFAULT_ROLE_PERMISSIONS.manager, isDefault: true },
    { id: 'supervisor', name: 'Supervisor', description: 'POS supervision and basic inventory', permissions: DEFAULT_ROLE_PERMISSIONS.supervisor, isDefault: true },
    { id: 'cashier', name: 'Cashier', description: 'POS sales access only', permissions: DEFAULT_ROLE_PERMISSIONS.cashier, isDefault: true },
    { id: 'accountant', name: 'Accountant', description: 'Accounting, reports, and expenses', permissions: DEFAULT_ROLE_PERMISSIONS.accountant, isDefault: true },
    { id: 'storekeeper', name: 'Inventory Manager', description: 'Stock management and adjustments', permissions: DEFAULT_ROLE_PERMISSIONS.storekeeper, isDefault: true },
    { id: 'hr_manager', name: 'HR Manager', description: 'Employee management and payroll', permissions: DEFAULT_ROLE_PERMISSIONS.hr_manager, isDefault: true },
    { id: 'viewer', name: 'Viewer', description: 'Read-only access to all modules', permissions: DEFAULT_ROLE_PERMISSIONS.viewer, isDefault: true },
  ];

  useEffect(() => {
    // For now, use default roles - can be extended to fetch custom roles from DB
    setRoles(defaultRoles);
    setLoading(false);
  }, []);

  const handleEditRole = (role: Role) => {
    setEditingRole(role);
    setFormData({ name: role.name, description: role.description });
    setSelectedPermissions(role.permissions);
    setShowDialog(true);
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

  const handleSave = async () => {
    if (!formData.name) {
      toast({ title: "Error", description: "Role name is required", variant: "destructive" });
      return;
    }

    setSaving(true);
    try {
      // In a full implementation, save custom roles to the database
      toast({ title: "Info", description: "Custom roles are managed at the database level. Default roles cannot be modified." });
      setShowDialog(false);
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const resetForm = () => {
    setEditingRole(null);
    setFormData({ name: '', description: '' });
    setSelectedPermissions([]);
    setShowDialog(false);
  };

  return (
    <div className="h-full flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold uppercase flex items-center gap-2">
          <Shield className="h-4 w-4" />
          Role Management
        </h3>
        <PermissionGate permission="role_add">
          <Button size="sm" className="h-7 text-xs" onClick={() => setShowDialog(true)}>
            <Plus className="h-3.5 w-3.5 mr-1" /> ADD ROLE
          </Button>
        </PermissionGate>
      </div>

      <Card className="flex-1 overflow-hidden">
        <ScrollArea className="h-full">
          <Table>
            <TableHeader>
              <TableRow className="text-xs uppercase">
                <TableHead className="w-[150px]">ROLE</TableHead>
                <TableHead>DESCRIPTION</TableHead>
                <TableHead className="text-center">PERMISSIONS</TableHead>
                <TableHead className="text-center">TYPE</TableHead>
                <TableHead className="text-right">ACTIONS</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-8">
                    <Loader2 className="h-5 w-5 animate-spin mx-auto" />
                  </TableCell>
                </TableRow>
              ) : (
                roles.map((role) => (
                  <TableRow key={role.id} className="text-sm">
                    <TableCell>
                      <div className="font-medium text-xs uppercase">{role.name}</div>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {role.description}
                    </TableCell>
                    <TableCell className="text-center">
                      <Badge variant="outline" className="text-[10px]">
                        {role.permissions.length} permissions
                      </Badge>
                    </TableCell>
                    <TableCell className="text-center">
                      <Badge className={role.isDefault ? 'bg-blue-100 text-blue-700' : 'bg-green-100 text-green-700'}>
                        {role.isDefault ? 'System' : 'Custom'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 w-7 p-0"
                          onClick={() => handleEditRole(role)}
                        >
                          <Edit className="h-3.5 w-3.5" />
                        </Button>
                        {!role.isDefault && (
                          <PermissionGate permission="role_delete">
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-7 w-7 p-0 text-destructive"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </PermissionGate>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </ScrollArea>
      </Card>

      {/* Role Edit Dialog */}
      <Dialog open={showDialog} onOpenChange={(open) => !open && resetForm()}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle className="text-sm uppercase">
              {editingRole ? `EDIT ROLE: ${editingRole.name}` : 'CREATE ROLE'}
            </DialogTitle>
          </DialogHeader>
          
          <div className="flex gap-4 flex-1 overflow-hidden">
            {/* Left: Role Info */}
            <div className="w-1/3 space-y-3">
              <div>
                <Label className="text-xs">Role Name *</Label>
                <Input
                  value={formData.name}
                  onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                  className="h-8 text-sm"
                  disabled={editingRole?.isDefault}
                />
              </div>
              <div>
                <Label className="text-xs">Description</Label>
                <Input
                  value={formData.description}
                  onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                  className="h-8 text-sm"
                  disabled={editingRole?.isDefault}
                />
              </div>
              {editingRole?.isDefault && (
                <p className="text-xs text-muted-foreground">
                  System roles cannot be modified. You can view their permissions.
                </p>
              )}
            </div>

            {/* Right: Permissions */}
            <Card className="flex-1 overflow-hidden">
              <CardHeader className="py-2 px-3">
                <CardTitle className="text-xs uppercase">Permissions</CardTitle>
              </CardHeader>
              <ScrollArea className="h-[400px]">
                <CardContent className="px-3 space-y-3">
                  {PERMISSION_GROUPS.map((group) => (
                    <div key={group.key} className="space-y-1.5">
                      <div className="flex items-center gap-2">
                        <Checkbox
                          checked={isGroupFullySelected(selectedPermissions, group.key)}
                          onCheckedChange={() => handleToggleGroup(group.key)}
                          className="h-3 w-3"
                          disabled={editingRole?.isDefault}
                        />
                        <span className="text-[11px] font-semibold uppercase text-primary">{group.label}</span>
                      </div>
                      <div className="grid grid-cols-2 gap-1 pl-4">
                        {group.permissions.filter(p => !p.key.includes('select_all')).map((perm) => (
                          <div key={perm.key} className="flex items-center gap-1">
                            <Checkbox
                              id={`role-${perm.key}`}
                              checked={selectedPermissions.includes(perm.key)}
                              onCheckedChange={() => handleTogglePermission(perm.key)}
                              className="h-2.5 w-2.5"
                              disabled={editingRole?.isDefault}
                            />
                            <Label htmlFor={`role-${perm.key}`} className="text-[10px] cursor-pointer">
                              {perm.label}
                            </Label>
                          </div>
                        ))}
                      </div>
                      <Separator className="mt-1" />
                    </div>
                  ))}
                </CardContent>
              </ScrollArea>
            </Card>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t">
            <Button variant="outline" size="sm" onClick={resetForm}>
              Cancel
            </Button>
            {!editingRole?.isDefault && (
              <Button size="sm" onClick={handleSave} disabled={saving}>
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" /> : <Save className="h-3.5 w-3.5 mr-1" />}
                Save Role
              </Button>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default RoleManagement;
