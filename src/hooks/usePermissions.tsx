import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { 
  hasPermission, 
  hasAnyPermission, 
  hasAllPermissions,
  DEFAULT_ROLE_PERMISSIONS,
  ALL_PERMISSION_KEYS,
  resolvePermissionKey,
} from '@/lib/permissions';

export interface UsePermissionsResult {
  permissions: string[];
  role: string;
  loading: boolean;
  hasPermission: (permissionKey: string) => boolean;
  hasAnyPermission: (permissionKeys: string[]) => boolean;
  hasAllPermissions: (permissionKeys: string[]) => boolean;
  isOwner: boolean;
  isAdmin: boolean;
  isManager: boolean;
  isAccountant: boolean;
  isStorekeeper: boolean;
  isCashier: boolean;
  isSupervisor: boolean;
  isHRManager: boolean;
  isViewer: boolean;
  refresh: () => Promise<void>;
}

export const usePermissions = (): UsePermissionsResult => {
  const { user, profile } = useAuth();
  const [permissions, setPermissions] = useState<string[]>([]);
  const [role, setRole] = useState<string>('cashier');
  const [loading, setLoading] = useState(true);

  const fetchPermissions = useCallback(async () => {
    if (!user) {
      setPermissions([]);
      setRole('cashier');
      setLoading(false);
      return;
    }

    try {
      // Fetch user role
      const { data: roleData } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      const userRole = (roleData?.role || 'cashier') as string;
      setRole(userRole);

      // Fetch custom permissions
      const { data: permsData } = await supabase
        .from('user_permissions')
        .select('permission_key, enabled')
        .eq('user_id', user.id);

      // Start with role defaults
      let effectivePermissions = [...(DEFAULT_ROLE_PERMISSIONS[userRole] || [])];

      // Apply custom permission overrides
      if (permsData) {
        permsData.forEach(perm => {
          // Resolve legacy keys to new keys
          const resolvedKey = resolvePermissionKey(perm.permission_key);
          if (perm.enabled) {
            if (!effectivePermissions.includes(resolvedKey)) {
              effectivePermissions.push(resolvedKey);
            }
          } else {
            effectivePermissions = effectivePermissions.filter(p => p !== resolvedKey);
          }
        });
      }

      // Super admin / owner gets all permissions
      const superRoles = ['super_admin', 'owner', 'admin'];
      if (superRoles.includes(userRole as string)) {
        effectivePermissions = [...ALL_PERMISSION_KEYS];
      }

      setPermissions(effectivePermissions);
    } catch (error) {
      console.error('Error fetching permissions:', error);
      setPermissions([]);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchPermissions();
  }, [fetchPermissions]);

  const isSuperRole = ['super_admin', 'owner', 'admin'].includes(role);

  const checkPermission = useCallback((permissionKey: string): boolean => {
    if (isSuperRole) return true;
    return hasPermission(permissions, permissionKey);
  }, [permissions, isSuperRole]);

  const checkAnyPermission = useCallback((permissionKeys: string[]): boolean => {
    if (isSuperRole) return true;
    return hasAnyPermission(permissions, permissionKeys);
  }, [permissions, isSuperRole]);

  const checkAllPermissions = useCallback((permissionKeys: string[]): boolean => {
    if (isSuperRole) return true;
    return hasAllPermissions(permissions, permissionKeys);
  }, [permissions, isSuperRole]);

  return {
    permissions,
    role,
    loading,
    hasPermission: checkPermission,
    hasAnyPermission: checkAnyPermission,
    hasAllPermissions: checkAllPermissions,
    isOwner: role === 'owner' || role === 'super_admin',
    isAdmin: role === 'admin' || role === 'super_admin' || role === 'owner',
    isManager: role === 'manager',
    isAccountant: role === 'accountant',
    isStorekeeper: role === 'storekeeper',
    isCashier: role === 'cashier',
    isSupervisor: role === 'supervisor',
    isHRManager: role === 'hr_manager',
    isViewer: role === 'viewer',
    refresh: fetchPermissions,
  };
};

// HOC for permission-protected components
export const withPermission = <P extends object>(
  WrappedComponent: React.ComponentType<P>,
  requiredPermission: string | string[]
) => {
  return function PermissionGuard(props: P) {
    const { hasPermission, hasAnyPermission, loading } = usePermissions();
    
    if (loading) return null;
    
    const hasAccess = Array.isArray(requiredPermission)
      ? hasAnyPermission(requiredPermission)
      : hasPermission(requiredPermission);
    
    if (!hasAccess) return null;
    
    return <WrappedComponent {...props} />;
  };
};
