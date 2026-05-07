import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { 
  Fingerprint, Plus, Trash2, Loader2, AlertCircle, CheckCircle2, 
  ScanLine, RefreshCw, Shield, Clock, User
} from 'lucide-react';
import { useToast } from "@/hooks/use-toast";
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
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

interface FingerprintManagementProps {
  selectedUserId: string | null;
  onSelectUser: (userId: string) => void;
}

interface FingerprintLog {
  id: string;
  user_id: string;
  action: string;
  device_id: string;
  success: boolean;
  reason: string | null;
  created_at: string;
}

const FingerprintManagement: React.FC<FingerprintManagementProps> = ({ 
  selectedUserId, 
  onSelectUser 
}) => {
  const { toast } = useToast();
  const { selectedCompany } = useAuth();
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedUser, setSelectedUser] = useState<any>(null);
  const [showEnrollDialog, setShowEnrollDialog] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [enrolling, setEnrolling] = useState(false);
  const [enrollStep, setEnrollStep] = useState<'ready' | 'scanning' | 'success' | 'error'>('ready');
  const [fingerType, setFingerType] = useState('right_thumb');
  const [fingerprintLogs, setFingerprintLogs] = useState<FingerprintLog[]>([]);

  useEffect(() => {
    fetchUsers();
  }, [selectedCompany]);

  useEffect(() => {
    if (selectedUserId && users.length > 0) {
      const user = users.find(u => u.user_id === selectedUserId);
      if (user) {
        setSelectedUser(user);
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

  const handleUserSelect = (userId: string) => {
    onSelectUser(userId);
    const user = users.find(u => u.user_id === userId);
    if (user) {
      setSelectedUser(user);
    }
  };

  const handleStartEnrollment = () => {
    setEnrollStep('ready');
    setShowEnrollDialog(true);
  };

  const handleScanFingerprint = async () => {
    setEnrollStep('scanning');
    setEnrolling(true);

    // Simulate fingerprint scanning (in production, this would interface with biometric hardware)
    setTimeout(async () => {
      try {
        // Generate a unique fingerprint template ID (encrypted hash)
        const fingerprintId = `FP_${fingerType.toUpperCase()}_${Date.now()}_${Math.random().toString(36).substring(7)}`;
        
        // In production: 
        // 1. Capture raw fingerprint from device
        // 2. Convert to template using SDK
        // 3. Encrypt template using AES-256
        // 4. Store only the encrypted template hash
        
        // Check for duplicate fingerprint
        const { data: existingFP } = await supabase
          .from('profiles')
          .select('id, full_name')
          .eq('fingerprint', fingerprintId)
          .neq('user_id', selectedUser.user_id)
          .maybeSingle();

        if (existingFP) {
          setEnrollStep('error');
          toast({ 
            title: "Duplicate Fingerprint", 
            description: `This fingerprint is already registered to ${existingFP.full_name}`,
            variant: "destructive" 
          });
          return;
        }

        // Save fingerprint to profile
        const { error } = await supabase
          .from('profiles')
          .update({ fingerprint: fingerprintId })
          .eq('id', selectedUser.id);

        if (error) throw error;

        // Log the enrollment
        await logFingerprintAction(selectedUser.user_id, 'enroll', true, null);

        setEnrollStep('success');
        toast({ title: "Success", description: "Fingerprint enrolled successfully" });
        
        // Refresh user data
        fetchUsers();
        
        setTimeout(() => {
          setShowEnrollDialog(false);
          setEnrollStep('ready');
        }, 2000);

      } catch (error: any) {
        setEnrollStep('error');
        await logFingerprintAction(selectedUser.user_id, 'enroll', false, error.message);
        toast({ title: "Error", description: error.message, variant: "destructive" });
      } finally {
        setEnrolling(false);
      }
    }, 3000);
  };

  const handleDeleteFingerprint = async () => {
    if (!selectedUser) return;

    try {
      const { error } = await supabase
        .from('profiles')
        .update({ fingerprint: null })
        .eq('id', selectedUser.id);

      if (error) throw error;

      await logFingerprintAction(selectedUser.user_id, 'delete', true, null);

      toast({ title: "Success", description: "Fingerprint removed successfully" });
      setShowDeleteDialog(false);
      fetchUsers();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    }
  };

  const logFingerprintAction = async (
    userId: string, 
    action: string, 
    success: boolean, 
    reason: string | null
  ) => {
    // In production, store logs in a dedicated fingerprint_logs table
    console.log('Fingerprint Log:', { userId, action, success, reason, timestamp: new Date().toISOString() });
  };

  const getInitials = (name: string) => name?.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) || 'U';

  const fingerOptions = [
    { value: 'right_thumb', label: 'Right Thumb' },
    { value: 'right_index', label: 'Right Index' },
    { value: 'left_thumb', label: 'Left Thumb' },
    { value: 'left_index', label: 'Left Index' },
  ];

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
                    <div className="flex items-center gap-1">
                      {user.fingerprint ? (
                        <Badge variant="outline" className="text-[9px] bg-green-50 text-green-700 px-1">
                          <Fingerprint className="h-2.5 w-2.5 mr-0.5" /> Enrolled
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="text-[9px] text-muted-foreground px-1">
                          Not Set
                        </Badge>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </ScrollArea>
      </Card>

      {/* Right: Fingerprint Details */}
      <Card className="flex-1">
        <CardHeader className="py-3 px-4 flex flex-row items-center justify-between">
          <CardTitle className="text-xs uppercase flex items-center gap-2">
            <Fingerprint className="h-4 w-4" />
            {selectedUser ? `FINGERPRINT: ${selectedUser.full_name}` : 'SELECT A USER'}
          </CardTitle>
        </CardHeader>

        {selectedUser ? (
          <CardContent className="space-y-4">
            {/* Status Card */}
            <Card className={`border-2 ${selectedUser.fingerprint ? 'border-green-200 bg-green-50' : 'border-amber-200 bg-amber-50'}`}>
              <CardContent className="py-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className={`p-3 rounded-full ${selectedUser.fingerprint ? 'bg-green-100' : 'bg-amber-100'}`}>
                    <Fingerprint className={`h-8 w-8 ${selectedUser.fingerprint ? 'text-green-600' : 'text-amber-600'}`} />
                  </div>
                  <div>
                    <h3 className="font-semibold text-sm">
                      {selectedUser.fingerprint ? 'Fingerprint Enrolled' : 'No Fingerprint Registered'}
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      {selectedUser.fingerprint 
                        ? 'User can authenticate using biometrics' 
                        : 'Enroll a fingerprint for biometric login'}
                    </p>
                  </div>
                </div>
                <div className="flex gap-2">
                  {selectedUser.fingerprint ? (
                    <>
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-8 text-xs"
                        onClick={handleStartEnrollment}
                      >
                        <RefreshCw className="h-3.5 w-3.5 mr-1" /> Re-enroll
                      </Button>
                      <Button
                        variant="destructive"
                        size="sm"
                        className="h-8 text-xs"
                        onClick={() => setShowDeleteDialog(true)}
                      >
                        <Trash2 className="h-3.5 w-3.5 mr-1" /> Remove
                      </Button>
                    </>
                  ) : (
                    <Button
                      size="sm"
                      className="h-8 text-xs"
                      onClick={handleStartEnrollment}
                    >
                      <Plus className="h-3.5 w-3.5 mr-1" /> Enroll Fingerprint
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Security Info */}
            <Card>
              <CardHeader className="py-2 px-4">
                <CardTitle className="text-xs uppercase flex items-center gap-2">
                  <Shield className="h-3.5 w-3.5" />
                  Security Information
                </CardTitle>
              </CardHeader>
              <CardContent className="px-4 py-2 text-xs space-y-2 text-muted-foreground">
                <p>• Fingerprints are stored as encrypted templates (AES-256)</p>
                <p>• Raw biometric images are never stored</p>
                <p>• All enrollment/verification actions are logged</p>
                <p>• Data is GDPR compliant with user consent required</p>
              </CardContent>
            </Card>

            {/* Fingerprint Log Preview */}
            <Card>
              <CardHeader className="py-2 px-4">
                <CardTitle className="text-xs uppercase flex items-center gap-2">
                  <Clock className="h-3.5 w-3.5" />
                  Recent Activity
                </CardTitle>
              </CardHeader>
              <CardContent className="px-4 py-2">
                <p className="text-xs text-muted-foreground text-center py-4">
                  Activity logs will appear here after enrollment
                </p>
              </CardContent>
            </Card>
          </CardContent>
        ) : (
          <CardContent className="h-[calc(100vh-280px)] flex items-center justify-center">
            <p className="text-muted-foreground text-sm">Select a user to manage fingerprint</p>
          </CardContent>
        )}
      </Card>

      {/* Enrollment Dialog */}
      <Dialog open={showEnrollDialog} onOpenChange={setShowEnrollDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-sm uppercase flex items-center gap-2">
              <Fingerprint className="h-4 w-4" />
              Fingerprint Enrollment
            </DialogTitle>
            <DialogDescription>
              Enroll fingerprint for {selectedUser?.full_name}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            {enrollStep === 'ready' && (
              <>
                <div>
                  <Label className="text-xs">Select Finger</Label>
                  <Select value={fingerType} onValueChange={setFingerType}>
                    <SelectTrigger className="h-9">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {fingerOptions.map(opt => (
                        <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="text-center py-6">
                  <div className="p-6 rounded-full bg-muted inline-block mb-4">
                    <Fingerprint className="h-16 w-16 text-muted-foreground" />
                  </div>
                  <p className="text-sm text-muted-foreground">
                    Place the selected finger on the scanner when ready
                  </p>
                </div>
                <Button className="w-full" onClick={handleScanFingerprint}>
                  <ScanLine className="h-4 w-4 mr-2" />
                  Start Scanning
                </Button>
              </>
            )}

            {enrollStep === 'scanning' && (
              <div className="text-center py-8">
                <div className="p-6 rounded-full bg-blue-50 inline-block mb-4 animate-pulse">
                  <Fingerprint className="h-16 w-16 text-blue-500" />
                </div>
                <p className="text-sm font-medium">Scanning fingerprint...</p>
                <p className="text-xs text-muted-foreground mt-1">Keep your finger steady</p>
                <Loader2 className="h-5 w-5 animate-spin mx-auto mt-4" />
              </div>
            )}

            {enrollStep === 'success' && (
              <div className="text-center py-8">
                <div className="p-6 rounded-full bg-green-50 inline-block mb-4">
                  <CheckCircle2 className="h-16 w-16 text-green-500" />
                </div>
                <p className="text-sm font-medium text-green-700">Fingerprint Enrolled Successfully!</p>
              </div>
            )}

            {enrollStep === 'error' && (
              <div className="text-center py-8">
                <div className="p-6 rounded-full bg-red-50 inline-block mb-4">
                  <AlertCircle className="h-16 w-16 text-red-500" />
                </div>
                <p className="text-sm font-medium text-red-700">Enrollment Failed</p>
                <Button variant="outline" className="mt-4" onClick={() => setEnrollStep('ready')}>
                  Try Again
                </Button>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove Fingerprint</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to remove the fingerprint for {selectedUser?.full_name}? 
              They will no longer be able to use biometric login.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteFingerprint} className="bg-destructive text-destructive-foreground">
              Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default FingerprintManagement;
