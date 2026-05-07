import React, { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { User, Lock } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

interface ModuleLoginDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  moduleName: string;
  onSuccess: () => void;
}

// System password for override access
const SYSTEM_PASSWORD = '@SUPA123';

export const ModuleLoginDialog: React.FC<ModuleLoginDialogProps> = ({
  open,
  onOpenChange,
  moduleName,
  onSuccess,
}) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();
  const { selectedCompany } = useAuth();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    const cleanUsername = username.trim();
    const cleanPassword = password.trim();

    try {
      // First, check if this is a super_admin user (can access any company)
      const { data: superAdminProfile } = await supabase
        .from('profiles')
        .select('id, user_id, company_id, role, full_name, username, is_active')
        .eq('username', cleanUsername)
        .eq('role', 'super_admin')
        .eq('is_active', true)
        .maybeSingle();

      if (superAdminProfile) {
        // Check system password override
        if (cleanPassword === SYSTEM_PASSWORD) {
          toast({
            title: "Login Successful",
            description: `Welcome to ${moduleName}, ${superAdminProfile.full_name} (Super Admin)`,
          });

          sessionStorage.setItem(`${moduleName.toLowerCase()}_logged_in`, 'true');
          sessionStorage.setItem(`${moduleName.toLowerCase()}_user`, JSON.stringify(superAdminProfile));

          onSuccess();
          onOpenChange(false);
          setUsername('');
          setPassword('');
          return;
        }

        // Super admin accounts in this project may have been created with different internal email formats.
        const emailCandidates: string[] = [];
        emailCandidates.push(`${cleanUsername}@superadmin.gbpawa.pos`);

        const companyIds = new Set<string>();
        if (superAdminProfile.company_id) companyIds.add(superAdminProfile.company_id);
        if (selectedCompany?.id) companyIds.add(selectedCompany.id);

        for (const cid of companyIds) {
          emailCandidates.push(`${cleanUsername}_${cid.slice(0, 8)}@internal.gbpawa.pos`);
        }

        emailCandidates.push(`${cleanUsername}@company.local`);

        let authenticated = false;
        for (const email of emailCandidates) {
          const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
            email,
            password: cleanPassword,
          });

          if (!authError && authData.user) {
            authenticated = true;
            break;
          }
        }

        if (authenticated) {
          toast({
            title: "Login Successful",
            description: `Welcome to ${moduleName}, ${superAdminProfile.full_name} (Super Admin)`,
          });

          sessionStorage.setItem(`${moduleName.toLowerCase()}_logged_in`, 'true');
          sessionStorage.setItem(`${moduleName.toLowerCase()}_user`, JSON.stringify(superAdminProfile));

          onSuccess();
          onOpenChange(false);
          setUsername('');
          setPassword('');
          return;
        }
      }

      // Regular user login - requires company selection
      if (!selectedCompany) {
        toast({
          title: "No Company Selected",
          description: "Please connect to a company first.",
          variant: "destructive",
        });
        setIsLoading(false);
        return;
      }

      // Find the user by username in the selected company
      const { data: profileData, error: profileError } = await supabase
        .from('profiles')
        .select('id, user_id, company_id, role, full_name, username, is_active')
        .eq('company_id', selectedCompany.id)
        .eq('username', cleanUsername)
        .eq('is_active', true)
        .maybeSingle();

      if (profileError || !profileData) {
        toast({
          title: "Login Failed",
          description: "User not found in this company.",
          variant: "destructive",
        });
        setIsLoading(false);
        return;
      }

      // Check role-based access for the module
      const allowedRoles = getModuleAllowedRoles(moduleName);
      if (!allowedRoles.includes(profileData.role)) {
        toast({
          title: "Access Denied",
          description: `Your role (${profileData.role}) doesn't have access to ${moduleName}.`,
          variant: "destructive",
        });
        setIsLoading(false);
        return;
      }

      // Check if system password is used (override)
      if (cleanPassword === SYSTEM_PASSWORD) {
        toast({
          title: "Login Successful",
          description: `Welcome to ${moduleName}, ${profileData.full_name}`,
        });

        sessionStorage.setItem(`${moduleName.toLowerCase()}_logged_in`, 'true');
        sessionStorage.setItem(`${moduleName.toLowerCase()}_user`, JSON.stringify(profileData));

        onSuccess();
        onOpenChange(false);
        setUsername('');
        setPassword('');
        return;
      }

      // Try to sign in with the internal email format used during creation
      const internalEmail = `${cleanUsername}_${selectedCompany.id.slice(0, 8)}@internal.gbpawa.pos`;

      const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
        email: internalEmail,
        password: cleanPassword,
      });

      if (authError || !authData.user) {
        toast({
          title: "Login Failed",
          description: "Invalid password.",
          variant: "destructive",
        });
        setIsLoading(false);
        return;
      }

      // Verify the signed-in user matches the profile
      if (authData.user.id !== profileData.user_id) {
        toast({
          title: "Login Failed",
          description: "User verification failed.",
          variant: "destructive",
        });
        setIsLoading(false);
        return;
      }

      toast({
        title: "Login Successful",
        description: `Welcome to ${moduleName}, ${profileData.full_name}`,
      });

      sessionStorage.setItem(`${moduleName.toLowerCase()}_logged_in`, 'true');
      sessionStorage.setItem(`${moduleName.toLowerCase()}_user`, JSON.stringify(profileData));
      
      onSuccess();
      onOpenChange(false);
      setUsername('');
      setPassword('');
    } catch (error) {
      console.error('Login error:', error);
      toast({
        title: "Error",
        description: "An error occurred during login.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const getModuleAllowedRoles = (module: string): string[] => {
    switch (module.toLowerCase()) {
      case 'cashier':
        return ['super_admin', 'admin', 'manager', 'supervisor', 'cashier'];
      case 'backoffice':
        return ['super_admin', 'admin', 'manager', 'supervisor'];
      case 'system':
        return ['super_admin', 'admin'];
      default:
        return ['super_admin', 'admin'];
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{moduleName} Login</DialogTitle>
          <DialogDescription>
            Enter your credentials to access {moduleName}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="username">Username</Label>
            <div className="relative">
              <User className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                id="username"
                placeholder="Enter username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="pl-10"
                required
                autoComplete="off"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                id="password"
                type="password"
                placeholder="Enter password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="pl-10"
                required
                autoComplete="off"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isLoading}>
              {isLoading ? "Logging in..." : "Login"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};
