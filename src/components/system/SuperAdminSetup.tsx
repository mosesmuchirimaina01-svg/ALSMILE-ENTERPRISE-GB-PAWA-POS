import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { Shield, Loader2, CheckCircle2, Copy } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

export const SuperAdminSetup: React.FC = () => {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [username, setUsername] = useState('supa');
  const [password, setPassword] = useState('Supa2813');
  const [showSuccessDialog, setShowSuccessDialog] = useState(false);
  const [createdCredentials, setCreatedCredentials] = useState<{ username: string; password: string } | null>(null);

  const handleCreateSuperAdmin = async () => {
    if (!username || !password) {
      toast({
        title: "Error",
        description: "Username and password are required",
        variant: "destructive",
      });
      return;
    }

    if (password.length < 6) {
      toast({
        title: "Error",
        description: "Password must be at least 6 characters",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);

    try {
      const { data, error } = await supabase.functions.invoke('create-super-admin', {
        body: { username, password }
      });

      if (error) throw error;

      if (data.success) {
        setCreatedCredentials({ username, password });
        setShowSuccessDialog(true);
        toast({
          title: "Success",
          description: "Super admin user created successfully!",
        });
      } else {
        throw new Error(data.error || 'Failed to create super admin');
      }
    } catch (error: any) {
      console.error('Error creating super admin:', error);
      toast({
        title: "Error",
        description: error.message || "Failed to create super admin",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({
      title: "Copied",
      description: "Copied to clipboard",
    });
  };

  return (
    <>
      <Card className="border-2 border-yellow-500/50">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-yellow-600" />
            Super Admin Setup
          </CardTitle>
          <CardDescription>
            Create a super admin user that can access any company in the system.
            This user bypasses company restrictions and has full system access.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 text-sm">
            <p className="font-semibold text-yellow-800 mb-2">Super Admin Capabilities:</p>
            <ul className="list-disc list-inside text-yellow-700 space-y-1">
              <li>Access any company without being tied to one</li>
              <li>Login to Cashier, Backoffice, and System modules</li>
              <li>Manage all users across all companies</li>
              <li>Full database access through RLS policies</li>
              <li>All permissions automatically granted</li>
            </ul>
          </div>

          <div className="grid gap-4">
            <div className="space-y-2">
              <Label htmlFor="super-username">Username</Label>
              <Input
                id="super-username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="supa"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="super-password">Password</Label>
              <Input
                id="super-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
              />
            </div>
          </div>

          <Button 
            onClick={handleCreateSuperAdmin} 
            disabled={loading}
            className="w-full bg-yellow-600 hover:bg-yellow-700"
          >
            {loading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Creating Super Admin...
              </>
            ) : (
              <>
                <Shield className="mr-2 h-4 w-4" />
                Create Super Admin
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      <AlertDialog open={showSuccessDialog} onOpenChange={setShowSuccessDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-green-600">
              <CheckCircle2 className="h-5 w-5" />
              Super Admin Created Successfully!
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-4">
                <p className="text-muted-foreground">
                  The super admin user has been created. Save these credentials securely:
                </p>
                
                <div className="bg-muted p-4 rounded-lg space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs text-muted-foreground">Username</p>
                      <p className="font-mono font-bold">{createdCredentials?.username}</p>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => copyToClipboard(createdCredentials?.username || '')}
                    >
                      <Copy className="h-3 w-3" />
                    </Button>
                  </div>
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs text-muted-foreground">Password</p>
                      <p className="font-mono font-bold">{createdCredentials?.password}</p>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => copyToClipboard(createdCredentials?.password || '')}
                    >
                      <Copy className="h-3 w-3" />
                    </Button>
                  </div>
                </div>

                <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-sm text-blue-800">
                  <p className="font-semibold">How to use:</p>
                  <p>This user can log into any module (Cashier, Backoffice, System) from any company. 
                  Just select a company and use these credentials.</p>
                </div>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <Button onClick={() => setShowSuccessDialog(false)}>
              I've Saved the Credentials
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};
