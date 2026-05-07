import React, { useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

type Role = 'super_admin' | 'admin' | 'manager' | 'supervisor' | 'cashier' | 'owner' | 'accountant' | 'storekeeper' | 'hr_manager' | 'viewer';

interface RouteGuardProps {
  children: React.ReactNode;
  /** Roles allowed to view this route. Empty = any authenticated user. */
  allowedRoles?: Role[];
  /**
   * Module key in company_settings.modules. When set and the company has this
   * module disabled, the route is blocked.
   * Examples: 'cashier', 'backoffice', 'system', 'connection'
   */
  moduleKey?: string;
}

/**
 * Strict route guard:
 *  - Requires authenticated user (otherwise redirects to /auth)
 *  - Enforces role-based access (otherwise redirects to /)
 *  - Enforces per-tenant Module Access Control via company_settings.modules
 *  - super_admin bypasses module + role restrictions
 */
export const RouteGuard: React.FC<RouteGuardProps> = ({ children, allowedRoles, moduleKey }) => {
  const { user, profile, selectedCompany, loading } = useAuth();
  const location = useLocation();
  const { toast } = useToast();

  const [moduleAllowed, setModuleAllowed] = useState<boolean | null>(null);
  const isSuperAdmin = profile?.role === 'super_admin';

  useEffect(() => {
    let cancelled = false;

    const check = async () => {
      // Super admin always allowed
      if (isSuperAdmin) {
        setModuleAllowed(true);
        return;
      }
      // No module key, or no company yet → defer / allow.
      if (!moduleKey) {
        setModuleAllowed(true);
        return;
      }
      if (!selectedCompany?.id) {
        setModuleAllowed(true); // company-selection screens handle this
        return;
      }

      const { data } = await supabase
        .from('company_settings')
        .select('settings')
        .eq('company_id', selectedCompany.id)
        .maybeSingle();

      const modules = ((data?.settings as any)?.modules) || {};
      // Default: enabled when key is missing
      const enabled = modules[moduleKey] !== false;
      if (!cancelled) setModuleAllowed(enabled);
    };

    check();
    return () => { cancelled = true; };
  }, [moduleKey, selectedCompany?.id, isSuperAdmin]);

  if (loading || moduleAllowed === null) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs uppercase text-muted-foreground tracking-wider">Verifying access…</p>
        </div>
      </div>
    );
  }

  // 1. Auth required
  if (!user || !profile) {
    return <Navigate to="/auth" replace state={{ from: location.pathname }} />;
  }

  // 2. Role gate (super_admin bypass)
  if (!isSuperAdmin && allowedRoles && allowedRoles.length > 0) {
    if (!allowedRoles.includes(profile.role as Role)) {
      // Defer toast to avoid setState during render
      setTimeout(() => {
        toast({
          title: 'ACCESS DENIED',
          description: 'Your role does not permit access to this module.',
          variant: 'destructive',
        });
      }, 0);
      return <Navigate to="/" replace />;
    }
  }

  // 3. Module gate
  if (!moduleAllowed) {
    setTimeout(() => {
      toast({
        title: 'MODULE DISABLED',
        description: 'This module has been disabled for your company by the administrator.',
        variant: 'destructive',
      });
    }, 0);
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
};

export default RouteGuard;
