import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Shield, Plus, Loader2, RefreshCw, UserPlus } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';

interface SuperUser {
  id: string;
  user_id: string;
  username: string;
  full_name: string | null;
  is_active: boolean;
  email: string | null;
  last_sign_in_at: string | null;
  created_at: string;
}

export const SuperUsersManagement: React.FC = () => {
  const { toast } = useToast();
  const [users, setUsers] = useState<SuperUser[]>([]);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('list-super-admins', { body: {} });
      if (error) throw error;
      if (data?.success) setUsers(data.users || []);
    } catch (e: any) {
      toast({ title: 'Error', description: e.message || 'Failed to load', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username || !password || password.length < 6) {
      toast({ title: 'Invalid', description: 'Username and password (min 6 chars) required', variant: 'destructive' });
      return;
    }
    setCreating(true);
    try {
      const { data, error } = await supabase.functions.invoke('create-super-admin', {
        body: { username, password, fullName }
      });
      if (error) throw error;
      if (!data?.success) throw new Error(data?.error || 'Failed');
      toast({ title: 'Super User Created', description: `${username} can now log in to any module.` });
      setUsername(''); setPassword(''); setFullName(''); setShowForm(false);
      await load();
    } catch (e: any) {
      toast({ title: 'Error', description: e.message || 'Failed to create', variant: 'destructive' });
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card className="border-2 border-yellow-500/40">
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 uppercase text-base">
              <Shield className="h-5 w-5 text-yellow-600" />
              Super Users
            </CardTitle>
            <CardDescription className="text-xs">
              Any super user password can log in to System, Backoffice, and Cashier across any company.
            </CardDescription>
          </div>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={load} disabled={loading} className="uppercase text-xs">
              <RefreshCw className={`h-3.5 w-3.5 mr-1 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
            <Button size="sm" onClick={() => setShowForm(v => !v)} className="uppercase text-xs bg-yellow-600 hover:bg-yellow-700">
              <UserPlus className="h-3.5 w-3.5 mr-1" />
              {showForm ? 'Cancel' : 'Add Super User'}
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {showForm && (
            <form onSubmit={handleCreate} className="grid grid-cols-1 md:grid-cols-4 gap-3 mb-4 p-3 bg-muted/40 rounded-lg">
              <div>
                <Label className="text-xs uppercase">Username</Label>
                <Input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="e.g. supa2" />
              </div>
              <div>
                <Label className="text-xs uppercase">Full Name</Label>
                <Input value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Optional" />
              </div>
              <div>
                <Label className="text-xs uppercase">Password</Label>
                <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Min 6 chars" />
              </div>
              <div className="flex items-end">
                <Button type="submit" disabled={creating} className="w-full uppercase text-xs">
                  {creating ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Plus className="h-4 w-4 mr-1" />}
                  Create
                </Button>
              </div>
            </form>
          )}

          <div className="border rounded-lg overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="uppercase text-xs">Username</TableHead>
                  <TableHead className="uppercase text-xs">Full Name</TableHead>
                  <TableHead className="uppercase text-xs">Email</TableHead>
                  <TableHead className="uppercase text-xs">Status</TableHead>
                  <TableHead className="uppercase text-xs">Last Sign-In</TableHead>
                  <TableHead className="uppercase text-xs">Created</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow><TableCell colSpan={6} className="text-center py-6"><Loader2 className="h-4 w-4 animate-spin inline" /></TableCell></TableRow>
                ) : users.length === 0 ? (
                  <TableRow><TableCell colSpan={6} className="text-center py-6 text-muted-foreground text-xs uppercase">No super users yet</TableCell></TableRow>
                ) : users.map(u => (
                  <TableRow key={u.id}>
                    <TableCell className="font-mono font-semibold">{u.username}</TableCell>
                    <TableCell>{u.full_name || '-'}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{u.email || '-'}</TableCell>
                    <TableCell>
                      <Badge variant={u.is_active ? 'default' : 'secondary'} className="uppercase text-[10px]">
                        {u.is_active ? 'Active' : 'Inactive'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs">{u.last_sign_in_at ? new Date(u.last_sign_in_at).toLocaleString() : 'Never'}</TableCell>
                    <TableCell className="text-xs">{new Date(u.created_at).toLocaleDateString()}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default SuperUsersManagement;
