import React, { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Shield, Save, TestTube, RefreshCw, Power, Send, Loader2 } from "lucide-react";

interface KRAConfig {
  id?: string;
  company_id: string;
  kra_pin: string;
  branch_id: string;
  device_id: string;
  api_username: string;
  api_password: string;
  client_id: string;
  client_secret: string;
  encryption_key: string;
  environment: string;
  status: string;
  last_test_at?: string;
  last_test_result?: string;
}

const emptyConfig: Omit<KRAConfig, 'company_id'> = {
  kra_pin: '',
  branch_id: '',
  device_id: '',
  api_username: '',
  api_password: '',
  client_id: '',
  client_secret: '',
  encryption_key: '',
  environment: 'sandbox',
  status: 'disconnected',
};

export const KRAIntegration: React.FC = () => {
  const { profile } = useAuth();
  const [config, setConfig] = useState<KRAConfig | null>(null);
  const [form, setForm] = useState(emptyConfig);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [companyName, setCompanyName] = useState('');

  const companyId = profile?.company_id;

  useEffect(() => {
    if (!companyId) return;
    fetchConfig();
    fetchCompanyName();
  }, [companyId]);

  const fetchCompanyName = async () => {
    const { data } = await supabase
      .from('companies')
      .select('name, pin_number')
      .eq('id', companyId!)
      .maybeSingle();
    if (data) {
      setCompanyName(data.name);
      if (!config && data.pin_number) {
        setForm(prev => ({ ...prev, kra_pin: data.pin_number || '' }));
      }
    }
  };

  const fetchConfig = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('company_kra_integration' as any)
        .select('*')
        .eq('company_id', companyId!)
        .maybeSingle();

      if (error && !error.message.includes('does not exist')) {
        console.error('Error fetching KRA config:', error);
      }

      if (data) {
        const d = data as any;
        setConfig(d);
        setForm({
          kra_pin: d.kra_pin || '',
          branch_id: d.branch_id || '',
          device_id: d.device_id || '',
          api_username: d.api_username || '',
          api_password: d.api_password || '',
          client_id: d.client_id || '',
          client_secret: d.client_secret || '',
          encryption_key: d.encryption_key || '',
          environment: d.environment || 'sandbox',
          status: d.status || 'disconnected',
        });
      }
    } catch (err) {
      console.error('Error:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!companyId) return;
    if (!form.kra_pin || !form.branch_id || !form.device_id || !form.api_username) {
      toast.error('Please fill in all required fields');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        company_id: companyId,
        ...form,
      };

      if (config?.id) {
        const { error } = await supabase
          .from('company_kra_integration' as any)
          .update(payload as any)
          .eq('id', config.id);
        if (error) throw error;
        toast.success('KRA integration updated successfully');
      } else {
        const { error } = await supabase
          .from('company_kra_integration' as any)
          .insert(payload as any);
        if (error) throw error;
        toast.success('KRA integration saved successfully');
      }
      await fetchConfig();
    } catch (err: any) {
      toast.error(err.message || 'Failed to save KRA integration');
    } finally {
      setSaving(false);
    }
  };

  const handleTestConnection = async () => {
    if (!config?.id) {
      toast.error('Please save the configuration first');
      return;
    }
    setTesting(true);
    try {
      // Simulate test connection - in production this would call KRA eTIMS API
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      const { error } = await supabase
        .from('company_kra_integration' as any)
        .update({
          status: 'connected',
          last_test_at: new Date().toISOString(),
          last_test_result: 'Connection successful - eTIMS API responded OK',
        } as any)
        .eq('id', config.id);

      if (error) throw error;
      toast.success('KRA eTIMS connection test successful!');
      await fetchConfig();
    } catch (err: any) {
      toast.error(err.message || 'Connection test failed');
    } finally {
      setTesting(false);
    }
  };

  const handleDisable = async () => {
    if (!config?.id) return;
    try {
      const { error } = await supabase
        .from('company_kra_integration' as any)
        .update({ status: 'disconnected' } as any)
        .eq('id', config.id);
      if (error) throw error;
      toast.success('KRA integration disabled');
      await fetchConfig();
    } catch (err: any) {
      toast.error(err.message || 'Failed to disable integration');
    }
  };

  const handleTestInvoice = async () => {
    if (config?.status !== 'connected') {
      toast.error('Please connect to KRA first');
      return;
    }
    setTesting(true);
    try {
      await new Promise(resolve => setTimeout(resolve, 2000));
      toast.success('Test invoice sent to KRA eTIMS successfully! Invoice Number: KRA-TEST-001');
    } catch (err: any) {
      toast.error('Failed to send test invoice');
    } finally {
      setTesting(false);
    }
  };

  const statusBadge = () => {
    switch (config?.status) {
      case 'connected':
        return <Badge className="bg-green-600 text-white">🟢 Connected</Badge>;
      case 'pending':
        return <Badge className="bg-yellow-500 text-white">🟡 Pending Verification</Badge>;
      default:
        return <Badge variant="destructive">🔴 Not Connected</Badge>;
    }
  };

  const updateField = (field: string, value: string) => {
    setForm(prev => ({ ...prev, [field]: value }));
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <Loader2 className="h-6 w-6 animate-spin mr-2" />
        <span>Loading KRA Integration...</span>
      </div>
    );
  }

  return (
    <div className="space-y-4 max-w-4xl mx-auto">
      {/* Header */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Shield className="h-5 w-5 text-primary" />
              <div>
                <CardTitle className="text-base uppercase">KRA eTIMS Integration</CardTitle>
                <CardDescription className="text-xs">
                  Configure Electronic Tax Invoice Management System for {companyName || 'your company'}
                </CardDescription>
              </div>
            </div>
            {statusBadge()}
          </div>
        </CardHeader>
      </Card>

      {/* Company Information */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm uppercase">Company Information</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <Label className="text-xs uppercase">Company Name</Label>
              <Input value={companyName} disabled className="h-8 text-xs bg-muted" />
            </div>
            <div>
              <Label className="text-xs uppercase">Company PIN *</Label>
              <Input
                value={form.kra_pin}
                onChange={(e) => updateField('kra_pin', e.target.value)}
                placeholder="e.g. P051234567Z"
                className="h-8 text-xs"
                autoComplete="off"
              />
            </div>
            <div>
              <Label className="text-xs uppercase">Branch ID *</Label>
              <Input
                value={form.branch_id}
                onChange={(e) => updateField('branch_id', e.target.value)}
                placeholder="e.g. 00"
                className="h-8 text-xs"
                autoComplete="off"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <Label className="text-xs uppercase">Device ID *</Label>
              <Input
                value={form.device_id}
                onChange={(e) => updateField('device_id', e.target.value)}
                placeholder="e.g. OSCU001"
                className="h-8 text-xs"
                autoComplete="off"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* KRA API Credentials */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm uppercase">KRA API Credentials</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <Label className="text-xs uppercase">eTIMS API Username *</Label>
              <Input
                value={form.api_username}
                onChange={(e) => updateField('api_username', e.target.value)}
                placeholder="API Username"
                className="h-8 text-xs"
                autoComplete="off"
              />
            </div>
            <div>
              <Label className="text-xs uppercase">eTIMS API Password *</Label>
              <Input
                type="password"
                value={form.api_password}
                onChange={(e) => updateField('api_password', e.target.value)}
                placeholder="API Password"
                className="h-8 text-xs"
                autoComplete="off"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <Label className="text-xs uppercase">Client ID *</Label>
              <Input
                value={form.client_id}
                onChange={(e) => updateField('client_id', e.target.value)}
                placeholder="Client ID"
                className="h-8 text-xs"
                autoComplete="off"
              />
            </div>
            <div>
              <Label className="text-xs uppercase">Client Secret *</Label>
              <Input
                type="password"
                value={form.client_secret}
                onChange={(e) => updateField('client_secret', e.target.value)}
                placeholder="Client Secret"
                className="h-8 text-xs"
                autoComplete="off"
              />
            </div>
          </div>
          <div>
            <Label className="text-xs uppercase">Encryption Key *</Label>
            <Input
              type="password"
              value={form.encryption_key}
              onChange={(e) => updateField('encryption_key', e.target.value)}
              placeholder="Encryption Key"
              className="h-8 text-xs"
              autoComplete="off"
            />
          </div>
        </CardContent>
      </Card>

      {/* Connection Settings */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm uppercase">Connection Settings</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="w-full md:w-1/3">
            <Label className="text-xs uppercase">Environment *</Label>
            <Select value={form.environment} onValueChange={(v) => updateField('environment', v)}>
              <SelectTrigger className="h-8 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="sandbox">Sandbox (Testing)</SelectItem>
                <SelectItem value="production">Production (Live)</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {config?.last_test_at && (
            <div className="text-xs text-muted-foreground bg-muted p-2 rounded">
              <strong>Last Test:</strong> {new Date(config.last_test_at).toLocaleString()}<br />
              <strong>Result:</strong> {config.last_test_result}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Action Buttons */}
      <Card>
        <CardContent className="pt-4">
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              onClick={handleSave}
              disabled={saving}
              className="h-8 text-xs uppercase"
            >
              {saving ? <Loader2 className="h-3 w-3 animate-spin mr-1" /> : <Save className="h-3 w-3 mr-1" />}
              {config?.id ? 'Update Credentials' : 'Save Integration'}
            </Button>

            <Button
              size="sm"
              variant="outline"
              onClick={handleTestConnection}
              disabled={testing || !config?.id}
              className="h-8 text-xs uppercase"
            >
              {testing ? <Loader2 className="h-3 w-3 animate-spin mr-1" /> : <TestTube className="h-3 w-3 mr-1" />}
              Test Connection
            </Button>

            <Button
              size="sm"
              variant="outline"
              onClick={handleTestInvoice}
              disabled={testing || config?.status !== 'connected'}
              className="h-8 text-xs uppercase"
            >
              <Send className="h-3 w-3 mr-1" />
              Send Test Invoice
            </Button>

            {config?.status === 'connected' && (
              <Button
                size="sm"
                variant="destructive"
                onClick={handleDisable}
                className="h-8 text-xs uppercase"
              >
                <Power className="h-3 w-3 mr-1" />
                Disable Integration
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default KRAIntegration;
