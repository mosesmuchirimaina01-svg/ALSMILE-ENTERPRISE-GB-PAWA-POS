import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { LayoutGrid, Save, Loader2, User } from 'lucide-react';
import { useToast } from "@/hooks/use-toast";
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { logAudit } from '@/lib/auditLog';

export const BACKOFFICE_TABS: { id: string; label: string }[] = [
  { id: 'admin', label: 'ADMIN' },
  { id: 'catalogue', label: 'CATALOGUE' },
  { id: 'plstocks', label: 'PL STOCKS' },
  { id: 'adjustments', label: 'ADJUSTMENTS' },
  { id: 'suppliers', label: 'SUPPLIER & PURCHASE' },
  { id: 'sales-reports', label: 'SALES & REPORTS' },
  { id: 'receipts', label: 'RECEIPTS' },
  { id: 'account-ledger', label: 'ACCOUNT LEDGER' },
  { id: 'hr-payroll', label: 'HRS BS VIEW' },
  { id: 'mpesa', label: 'M-PESA CENTER' },
  { id: 'loyalty', label: 'LOYALTY' },
  { id: 'my-account', label: 'MY ACCOUNT' },
];

export const TAB_PERMISSION_PREFIX = 'tab.';
export const tabKey = (id: string) => `${TAB_PERMISSION_PREFIX}${id}`;

interface Props {
  selectedUserId: string | null;
  onSelectUser: (userId: string) => void;
}

const TabAccessControl: React.FC<Props> = ({ selectedUserId, onSelectUser }) => {
  const { toast } = useToast();
  const { selectedCompany } = useAuth();
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [allowed, setAllowed] = useState<string[]>([]);
  const [original, setOriginal] = useState<string[]>([]);
  const [selectedUser, setSelectedUser] = useState<any>(null);

  useEffect(() => { fetchUsers(); }, [selectedCompany]);

  useEffect(() => {
    if (selectedUserId && users.length > 0) {
      const u = users.find(x => x.user_id === selectedUserId);
      if (u) { setSelectedUser(u); fetchTabs(u.user_id); }
    }
  }, [selectedUserId, users]);

  const fetchUsers = async () => {
    if (!selectedCompany) return;
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('profiles').select('*')
        .eq('company_id', selectedCompany.id).eq('is_active', true);
      if (error) throw error;
      const withRoles = await Promise.all((data || []).map(async (p) => {
        const { data: r } = await supabase.from('user_roles').select('role').eq('user_id', p.user_id);
        return { ...p, roles: r?.map(x => x.role) || [] };
      }));
      setUsers(withRoles);
    } catch (e: any) {
      toast({ title: "Error", description: e.message, variant: "destructive" });
    } finally { setLoading(false); }
  };

  const fetchTabs = async (userId: string) => {
    try {
      const { data, error } = await supabase
        .from('user_permissions')
        .select('permission_key, enabled')
        .eq('user_id', userId)
        .like('permission_key', `${TAB_PERMISSION_PREFIX}%`);
      if (error) throw error;

      const role = users.find(u => u.user_id === userId)?.roles?.[0];
      const isSuper = ['super_admin', 'owner', 'admin'].includes(role);
      const explicit = (data || []).filter(d => d.enabled).map(d => d.permission_key);
      const explicitDisabled = (data || []).filter(d => !d.enabled).map(d => d.permission_key);

      // Default: all tabs allowed unless explicitly disabled (admins always all)
      let effective: string[];
      if (isSuper) {
        effective = BACKOFFICE_TABS.map(t => tabKey(t.id));
      } else if (explicit.length === 0 && explicitDisabled.length === 0) {
        effective = BACKOFFICE_TABS.map(t => tabKey(t.id));
      } else {
        effective = BACKOFFICE_TABS
          .map(t => tabKey(t.id))
          .filter(k => !explicitDisabled.includes(k));
        // also include explicit-enabled
        explicit.forEach(k => { if (!effective.includes(k)) effective.push(k); });
      }
      setAllowed(effective);
      setOriginal(effective);
    } catch (e: any) {
      toast({ title: "Error", description: e.message, variant: "destructive" });
    }
  };

  const handleSelect = (id: string) => {
    onSelectUser(id);
    const u = users.find(x => x.user_id === id);
    if (u) { setSelectedUser(u); fetchTabs(id); }
  };

  const toggle = (k: string) => {
    setAllowed(prev => prev.includes(k) ? prev.filter(p => p !== k) : [...prev, k]);
  };

  const selectAll = () => setAllowed(BACKOFFICE_TABS.map(t => tabKey(t.id)));
  const clearAll = () => setAllowed([]);

  const save = async () => {
    if (!selectedUser) return;
    setSaving(true);
    try {
      // Remove all existing tab.* keys
      await supabase.from('user_permissions')
        .delete()
        .eq('user_id', selectedUser.user_id)
        .like('permission_key', `${TAB_PERMISSION_PREFIX}%`);

      // Insert one row per tab with enabled flag
      const rows = BACKOFFICE_TABS.map(t => ({
        user_id: selectedUser.user_id,
        permission_key: tabKey(t.id),
        enabled: allowed.includes(tabKey(t.id)),
      }));
      const { error } = await supabase.from('user_permissions').insert(rows);
      if (error) throw error;

      await logAudit({
        action: 'USER_TAB_ACCESS_UPDATED',
        entityType: 'user_permissions',
        entityId: selectedUser.user_id,
        companyId: selectedCompany?.id,
        oldValues: { tabs: original },
        newValues: { tabs: allowed },
      });
      setOriginal(allowed);
      toast({ title: "Saved", description: "Tab access updated" });
    } catch (e: any) {
      toast({ title: "Error", description: e.message, variant: "destructive" });
    } finally { setSaving(false); }
  };

  const hasChanges = JSON.stringify([...allowed].sort()) !== JSON.stringify([...original].sort());
  const initials = (n: string) => n?.split(' ').map(x => x[0]).join('').toUpperCase().slice(0, 2) || 'U';

  return (
    <div className="h-full flex gap-4">
      <Card className="w-1/4">
        <CardHeader className="py-3 px-4">
          <CardTitle className="text-xs uppercase flex items-center gap-2">
            <User className="h-4 w-4" /> SELECT USER
          </CardTitle>
        </CardHeader>
        <ScrollArea className="h-[calc(100vh-280px)]">
          <CardContent className="px-2 space-y-1">
            {loading ? (
              <div className="text-center py-4"><Loader2 className="h-5 w-5 animate-spin mx-auto" /></div>
            ) : users.map(u => (
              <div key={u.user_id} onClick={() => handleSelect(u.user_id)}
                className={`flex items-center gap-2 p-2 rounded cursor-pointer transition-colors ${
                  selectedUser?.user_id === u.user_id ? 'bg-primary/10 border-l-2 border-primary' : 'hover:bg-muted'
                }`}>
                <Avatar className="h-7 w-7"><AvatarFallback className="text-[10px] bg-primary/10 text-primary">{initials(u.full_name)}</AvatarFallback></Avatar>
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-medium truncate">{u.full_name}</div>
                  <div className="text-[10px] text-muted-foreground">{u.roles?.[0]?.toUpperCase() || 'NO ROLE'}</div>
                </div>
              </div>
            ))}
          </CardContent>
        </ScrollArea>
      </Card>

      <Card className="flex-1">
        <CardHeader className="py-3 px-4 flex flex-row items-center justify-between">
          <CardTitle className="text-xs uppercase flex items-center gap-2">
            <LayoutGrid className="h-4 w-4" />
            {selectedUser ? `TAB ACCESS: ${selectedUser.full_name}` : 'SELECT A USER'}
          </CardTitle>
          {selectedUser && (
            <div className="flex gap-2">
              <Button variant="outline" size="sm" className="h-7 text-xs" onClick={selectAll}>SELECT ALL</Button>
              <Button variant="outline" size="sm" className="h-7 text-xs" onClick={clearAll}>CLEAR</Button>
              <Button size="sm" className="h-7 text-xs" onClick={save} disabled={saving || !hasChanges}>
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" /> : <Save className="h-3.5 w-3.5 mr-1" />}
                SAVE
              </Button>
            </div>
          )}
        </CardHeader>
        {selectedUser ? (
          <ScrollArea className="h-[calc(100vh-280px)]">
            <CardContent className="px-4 space-y-2">
              <div className="text-[10px] text-muted-foreground uppercase mb-2">
                Toggle which BACKOFFICE tabs this user can view. Admins always have full access.
              </div>
              <div className="grid grid-cols-2 gap-2">
                {BACKOFFICE_TABS.map(t => {
                  const k = tabKey(t.id);
                  const checked = allowed.includes(k);
                  return (
                    <div key={t.id} className="flex items-center gap-2 p-2 rounded border">
                      <Checkbox id={`tab-${t.id}`} checked={checked} onCheckedChange={() => toggle(k)} />
                      <Label htmlFor={`tab-${t.id}`} className="text-xs uppercase cursor-pointer flex-1">{t.label}</Label>
                      <Badge variant={checked ? 'default' : 'outline'} className="text-[9px]">{checked ? 'VISIBLE' : 'HIDDEN'}</Badge>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </ScrollArea>
        ) : (
          <CardContent className="h-[calc(100vh-280px)] flex items-center justify-center">
            <p className="text-muted-foreground text-sm">Select a user to manage tab access</p>
          </CardContent>
        )}
      </Card>
    </div>
  );
};

export default TabAccessControl;
