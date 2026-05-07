import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { CompanySelector } from '@/components/auth/CompanySelector';
import { supabase } from '@/integrations/supabase/client';
import { Fingerprint, User, Lock, Loader2, Shield } from 'lucide-react';

const Auth = () => {
  const { signIn, user, companies, fetchCompanies, selectedCompany } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  
  const [isLoading, setIsLoading] = useState(false);
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [selectedCompanyId, setSelectedCompanyId] = useState(selectedCompany?.id || '');
  const [showCompanySelector, setShowCompanySelector] = useState(!selectedCompany);
  const [showSystemPassword, setShowSystemPassword] = useState(false);
  const [systemPassword, setSystemPassword] = useState('');
  const [fingerprintStatus, setFingerprintStatus] = useState<'idle' | 'scanning' | 'success' | 'error'>('idle');

  useEffect(() => {
    if (user) {
      navigate('/');
    }
  }, [user, navigate]);
  
  useEffect(() => {
    fetchCompanies();
  }, []);

  const handleCompanySelect = (companyId: string) => {
    setSelectedCompanyId(companyId);
    setShowSystemPassword(true);
  };

  const handleSystemPasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (systemPassword === '28132813') {
      setShowSystemPassword(false);
      setShowCompanySelector(false);
      toast({
        title: "SYSTEM ACCESS GRANTED",
        description: "You can now proceed to login.",
      });
    } else {
      toast({
        title: "ACCESS DENIED",
        description: "Invalid system password.",
        variant: "destructive",
      });
      setSystemPassword('');
    }
  };

  const handleFingerprintScan = async () => {
    setFingerprintStatus('scanning');
    
    // Simulate fingerprint scanning
    setTimeout(() => {
      setFingerprintStatus('error');
      toast({
        title: "FINGERPRINT LOGIN",
        description: "Fingerprint device not detected. Please use password login.",
        variant: "destructive",
      });
      setTimeout(() => setFingerprintStatus('idle'), 2000);
    }, 2000);
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!selectedCompanyId) {
      toast({
        title: "COMPANY REQUIRED",
        description: "Please select a company to sign in to.",
        variant: "destructive",
      });
      return;
    }
    
    setIsLoading(true);

    const cleanUsername = username.trim();
    const cleanPassword = password.trim();

    const superAdminEmail = `${cleanUsername}@superadmin.gbpawa.pos`;
    const companyEmail = `${cleanUsername}@company.local`;

    const internalEmails = new Set<string>();
    internalEmails.add(`${cleanUsername}_${selectedCompanyId.slice(0, 8)}@internal.gbpawa.pos`);

    try {
      const { data: saProfile } = await supabase
        .from('profiles')
        .select('company_id')
        .eq('username', cleanUsername)
        .eq('role', 'super_admin')
        .maybeSingle();

      if (saProfile?.company_id) {
        internalEmails.add(`${cleanUsername}_${saProfile.company_id.slice(0, 8)}@internal.gbpawa.pos`);
      }
    } catch {
      // ignore
    }

    let { error } = await signIn(superAdminEmail, cleanPassword, selectedCompanyId);

    if (error) {
      for (const email of internalEmails) {
        const internalResult = await signIn(email, cleanPassword, selectedCompanyId);
        error = internalResult.error;
        if (!error) break;
      }
    }

    if (error) {
      const companyResult = await signIn(companyEmail, cleanPassword, selectedCompanyId);
      error = companyResult.error;
    }

    if (error) {
      toast({
        title: "SIGN IN FAILED",
        description: "Invalid username or password.",
        variant: "destructive",
      });
      setIsLoading(false);
      return;
    }

    const selectedCompanyData = companies.find(c => c.id === selectedCompanyId);
    toast({
      title: "WELCOME BACK!",
      description: `Signed in to ${selectedCompanyData?.name || 'company'} POS system.`,
    });

    const { data: { user: authUser } } = await supabase.auth.getUser();
    if (authUser) {
      const { data: profileData } = await supabase
        .from('profiles')
        .select('role')
        .eq('user_id', authUser.id)
        .maybeSingle();

      if (profileData) {
        const userRole = profileData.role;
        
        switch (userRole) {
          case 'cashier':
            navigate('/cashier');
            break;
          case 'supervisor':
          case 'manager':
            navigate('/backoffice');
            break;
          case 'admin':
          case 'super_admin':
            navigate('/');
            break;
          default:
            navigate('/');
        }
      }
    }

    setIsLoading(false);
  };

  return (
    <>
      <Helmet>
        <title>GB PAWA POS - Login</title>
        <meta name="description" content="Sign in to GB PAWA POS - Professional Point of Sale System" />
      </Helmet>
      
      <div className="min-h-screen flex items-center justify-center p-3 relative bg-gradient-to-br from-blue-700 via-blue-600 to-blue-900">
        {/* Background Pattern */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_rgba(255,255,255,0.15),transparent_60%)] pointer-events-none" />

        <div className="w-full max-w-xs space-y-3 relative z-10">
          {/* Logo/Brand */}
          <div className="text-center mb-3">
            <div className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-white/15 backdrop-blur-sm mb-2 ring-1 ring-white/30">
              <Shield className="h-6 w-6 text-white" />
            </div>
            <h1 className="text-lg font-bold tracking-tight text-white drop-shadow">GB PAWA POS</h1>
            <p className="text-[10px] text-blue-100/90 uppercase tracking-widest">
              Enterprise Point of Sale
            </p>
          </div>

          {/* Company Selection */}
          {showCompanySelector && !showSystemPassword && (
            <div className="space-y-4">
              <CompanySelector 
                onCompanySelect={handleCompanySelect} 
                selectedCompanyId={selectedCompanyId}
              />
            </div>
          )}

          {/* System Password */}
          {showSystemPassword && (
            <Card className="border-primary/20 shadow-2xl">
              <CardHeader className="text-center pb-1 pt-3">
                <CardTitle className="text-sm font-bold uppercase">System Access</CardTitle>
                <CardDescription className="text-[10px]">
                  Enter system password to continue
                </CardDescription>
              </CardHeader>
              <CardContent className="pb-3">
                <form onSubmit={handleSystemPasswordSubmit} className="space-y-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="system-password" className="text-[10px] uppercase font-semibold">
                      System Password
                    </Label>
                    <div className="relative">
                      <Lock className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                      <Input
                        id="system-password"
                        type="password"
                        placeholder="System password"
                        value={systemPassword}
                        onChange={(e) => setSystemPassword(e.target.value)}
                        required
                        className="h-9 pl-8 text-sm"
                      />
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        setShowSystemPassword(false);
                        setSelectedCompanyId('');
                        setSystemPassword('');
                      }}
                      className="flex-1 h-9 text-[11px] uppercase font-semibold"
                    >
                      Back
                    </Button>
                    <Button type="submit" className="flex-1 h-9 text-[11px] uppercase font-semibold">
                      Continue
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          )}

          {/* Authentication Forms */}
          {!showCompanySelector && (
            <Card className="border-primary/20 shadow-2xl">
              <CardHeader className="text-center pb-1 pt-3">
                <CardTitle className="text-sm font-bold uppercase">Sign In</CardTitle>
                <CardDescription className="text-[10px]">
                  {selectedCompany ? (
                    <span className="text-primary font-medium uppercase">
                      {selectedCompany.name}
                    </span>
                  ) : (
                    <span>Multi-Tenant POS</span>
                  )}
                </CardDescription>
              </CardHeader>

              <CardContent className="space-y-3 pb-3">
                <form onSubmit={handleSignIn} className="space-y-3">
                  {/* Username */}
                  <div className="space-y-1.5">
                    <Label htmlFor="signin-username" className="text-[10px] uppercase font-semibold">
                      Username
                    </Label>
                    <div className="relative">
                      <User className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                      <Input
                        id="signin-username"
                        type="text"
                        placeholder="Username"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        required
                        className="h-9 pl-8 text-sm"
                        autoComplete="off"
                      />
                    </div>
                  </div>

                  {/* Password */}
                  <div className="space-y-1.5">
                    <Label htmlFor="signin-password" className="text-[10px] uppercase font-semibold">
                      Password
                    </Label>
                    <div className="relative">
                      <Lock className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                      <Input
                        id="signin-password"
                        type="password"
                        placeholder="Password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                        className="h-9 pl-8 text-sm"
                        autoComplete="off"
                      />
                    </div>
                  </div>

                  {/* Sign In Button */}
                  <Button type="submit" className="w-full h-9 text-xs uppercase font-semibold" disabled={isLoading}>
                    {isLoading ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 mr-2 animate-spin" />
                        Signing in...
                      </>
                    ) : (
                      "Sign In"
                    )}
                  </Button>
                </form>

                {/* Fingerprint (compact) */}
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleFingerprintScan}
                  disabled={fingerprintStatus === 'scanning'}
                  className="w-full h-8 text-[11px] uppercase font-semibold"
                >
                  {fingerprintStatus === 'scanning' ? (
                    <Loader2 className="h-3.5 w-3.5 mr-2 animate-spin" />
                  ) : (
                    <Fingerprint className="h-3.5 w-3.5 mr-2" />
                  )}
                  {fingerprintStatus === 'scanning' ? 'Scanning…' : 'Fingerprint Login'}
                </Button>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </>
  );
};

export default Auth;
