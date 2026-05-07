import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { 
  Users, Plus, Search, Shield, Loader2, Fingerprint, Key, UserCog, Settings2, LayoutGrid
} from 'lucide-react';
import { useToast } from "@/hooks/use-toast";
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { usePermissions } from '@/hooks/usePermissions';
import { PermissionGate } from '@/components/rbac/PermissionGate';
import UserListTab from './user-management/UserListTab';
import UserFormTab from './user-management/UserFormTab';
import RoleManagement from './user-management/RoleManagement';
import PermissionsManager from './user-management/PermissionsManager';
import FingerprintManagement from './user-management/FingerprintManagement';
import TabAccessControl from './user-management/TabAccessControl';

const ComprehensiveUserManagement = () => {
  const { toast } = useToast();
  const { selectedCompany } = useAuth();
  const permissions = usePermissions();
  const [activeTab, setActiveTab] = useState('users');
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [editingUser, setEditingUser] = useState<any>(null);

  const handleEditUser = (user: any) => {
    setEditingUser(user);
    setActiveTab('edit');
  };

  const handleCreateSuccess = () => {
    setActiveTab('users');
    setEditingUser(null);
  };

  const handleSelectUserForPermissions = (userId: string) => {
    setSelectedUserId(userId);
    setActiveTab('permissions');
  };

  const handleSelectUserForFingerprint = (userId: string) => {
    setSelectedUserId(userId);
    setActiveTab('fingerprint');
  };

  if (!selectedCompany) {
    return (
      <div className="flex items-center justify-center h-full">
        <p className="text-muted-foreground">Please select a company first</p>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col">
      <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col">
        <div className="border-b bg-card px-4 py-2">
          <TabsList className="h-9">
            <PermissionGate permission="users.view">
              <TabsTrigger value="users" className="text-xs uppercase gap-1.5">
                <Users className="h-3.5 w-3.5" />
                ALL USERS
              </TabsTrigger>
            </PermissionGate>
            <PermissionGate permission="users.create">
              <TabsTrigger value="create" className="text-xs uppercase gap-1.5">
                <Plus className="h-3.5 w-3.5" />
                CREATE USER
              </TabsTrigger>
            </PermissionGate>
            <PermissionGate permission="users.edit">
              <TabsTrigger value="edit" className="text-xs uppercase gap-1.5" disabled={!editingUser}>
                <UserCog className="h-3.5 w-3.5" />
                EDIT USER
              </TabsTrigger>
            </PermissionGate>
            <PermissionGate permission="users.view">
              <TabsTrigger value="fingerprint" className="text-xs uppercase gap-1.5">
                <Fingerprint className="h-3.5 w-3.5" />
                FINGERPRINT
              </TabsTrigger>
            </PermissionGate>
            <PermissionGate permission="roles.view">
              <TabsTrigger value="roles" className="text-xs uppercase gap-1.5">
                <Shield className="h-3.5 w-3.5" />
                ROLES
              </TabsTrigger>
            </PermissionGate>
            <PermissionGate permission="users.manage_permissions">
              <TabsTrigger value="permissions" className="text-xs uppercase gap-1.5">
                <Settings2 className="h-3.5 w-3.5" />
                PERMISSIONS
              </TabsTrigger>
            </PermissionGate>
            <PermissionGate permission="users.manage_permissions">
              <TabsTrigger value="tab-access" className="text-xs uppercase gap-1.5">
                <LayoutGrid className="h-3.5 w-3.5" />
                TAB CONTROL
              </TabsTrigger>
            </PermissionGate>
          </TabsList>
        </div>

        <div className="flex-1 overflow-hidden">
          <TabsContent value="users" className="h-full m-0 p-4">
            <UserListTab 
              onEditUser={handleEditUser}
              onManagePermissions={handleSelectUserForPermissions}
              onManageFingerprint={handleSelectUserForFingerprint}
            />
          </TabsContent>

          <TabsContent value="create" className="h-full m-0 p-4">
            <UserFormTab 
              mode="create"
              onSuccess={handleCreateSuccess}
            />
          </TabsContent>

          <TabsContent value="edit" className="h-full m-0 p-4">
            {editingUser ? (
              <UserFormTab 
                mode="edit"
                user={editingUser}
                onSuccess={handleCreateSuccess}
              />
            ) : (
              <div className="flex items-center justify-center h-full text-muted-foreground">
                Select a user to edit from the Users tab
              </div>
            )}
          </TabsContent>

          <TabsContent value="fingerprint" className="h-full m-0 p-4">
            <FingerprintManagement 
              selectedUserId={selectedUserId}
              onSelectUser={setSelectedUserId}
            />
          </TabsContent>

          <TabsContent value="roles" className="h-full m-0 p-4">
            <RoleManagement />
          </TabsContent>

          <TabsContent value="permissions" className="h-full m-0 p-4">
            <PermissionsManager 
              selectedUserId={selectedUserId}
              onSelectUser={setSelectedUserId}
            />
          </TabsContent>

          <TabsContent value="tab-access" className="h-full m-0 p-4">
            <TabAccessControl
              selectedUserId={selectedUserId}
              onSelectUser={setSelectedUserId}
            />
          </TabsContent>
        </div>
      </Tabs>
    </div>
  );
};

export default ComprehensiveUserManagement;
