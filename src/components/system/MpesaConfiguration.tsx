import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { 
  Smartphone, Eye, EyeOff, ChevronDown, ChevronUp, 
  Shield, CheckCircle, AlertTriangle, Loader2, Copy
} from 'lucide-react';

interface MpesaConfigurationProps {
  companyId: string;
  companyName: string;
  onSave?: () => void;
}

interface MpesaSettings {
  id?: string;
  business_shortcode: string;
  consumer_key: string;
  consumer_secret: string;
  passkey: string;
  environment: 'sandbox' | 'live';
  is_enabled: boolean;
  callback_url?: string;
}

export const MpesaConfiguration: React.FC<MpesaConfigurationProps> = ({
  companyId,
  companyName,
  onSave
}) => {
  const { toast } = useToast();
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [hasExistingConfig, setHasExistingConfig] = useState(false);
  
  // Visibility toggles
  const [showConsumerKey, setShowConsumerKey] = useState(false);
  const [showConsumerSecret, setShowConsumerSecret] = useState(false);
  const [showPasskey, setShowPasskey] = useState(false);

  const [settings, setSettings] = useState<MpesaSettings>({
    business_shortcode: '',
    consumer_key: '',
    consumer_secret: '',
    passkey: '',
    environment: 'sandbox',
    is_enabled: false,
  });

  // Auto-generated callback URL
  const callbackUrl = `${window.location.origin}/api/mpesa/callback/${companyId}`;

  useEffect(() => {
    if (companyId && isOpen) {
      loadExistingSettings();
    }
  }, [companyId, isOpen]);

  const loadExistingSettings = async () => {
    setIsLoading(true);
    try {
      // Check if settings exist (we don't expose credentials to frontend)
      const { data, error } = await supabase
        .from('company_mpesa_settings')
        .select('id, business_shortcode, environment, is_enabled, callback_url')
        .eq('company_id', companyId)
        .single();

      if (data) {
        setHasExistingConfig(true);
        setSettings(prev => ({
          ...prev,
          id: data.id,
          business_shortcode: data.business_shortcode || '',
          environment: data.environment as 'sandbox' | 'live',
          is_enabled: data.is_enabled || false,
        }));
      }
    } catch (error) {
      // No existing config - that's fine
      console.log('No existing M-Pesa config');
    } finally {
      setIsLoading(false);
    }
  };

  const validateForm = (): boolean => {
    if (!settings.business_shortcode || !/^\d{5,6}$/.test(settings.business_shortcode)) {
      toast({
        title: 'VALIDATION ERROR',
        description: 'Business Shortcode must be 5-6 digits',
        variant: 'destructive',
      });
      return false;
    }

    if (!hasExistingConfig) {
      if (!settings.consumer_key || settings.consumer_key.length < 20) {
        toast({
          title: 'VALIDATION ERROR',
          description: 'Consumer Key appears invalid',
          variant: 'destructive',
        });
        return false;
      }

      if (!settings.consumer_secret || settings.consumer_secret.length < 20) {
        toast({
          title: 'VALIDATION ERROR',
          description: 'Consumer Secret appears invalid',
          variant: 'destructive',
        });
        return false;
      }

      if (!settings.passkey || settings.passkey.length < 20) {
        toast({
          title: 'VALIDATION ERROR',
          description: 'Passkey appears invalid',
          variant: 'destructive',
        });
        return false;
      }
    }

    return true;
  };

  const handleSave = async () => {
    if (!validateForm()) return;

    setIsSaving(true);
    try {
      // Call edge function to securely save credentials
      const { data, error } = await supabase.functions.invoke('mpesa-save-settings', {
        body: {
          company_id: companyId,
          business_shortcode: settings.business_shortcode,
          consumer_key: settings.consumer_key || undefined,
          consumer_secret: settings.consumer_secret || undefined,
          passkey: settings.passkey || undefined,
          environment: settings.environment,
          is_enabled: settings.is_enabled,
          callback_url: callbackUrl,
        }
      });

      if (error) throw error;
      if (!data?.success) throw new Error(data?.error || 'Failed to save settings');

      setHasExistingConfig(true);
      // Clear sensitive fields after save
      setSettings(prev => ({
        ...prev,
        consumer_key: '',
        consumer_secret: '',
        passkey: '',
      }));

      toast({
        title: '✅ M-PESA SETTINGS SAVED',
        description: 'Credentials encrypted and stored securely',
      });

      onSave?.();
    } catch (error: any) {
      toast({
        title: '❌ SAVE FAILED',
        description: error.message || 'Failed to save M-Pesa settings',
        variant: 'destructive',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleTestConnection = async () => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('mpesa-test-connection', {
        body: { company_id: companyId }
      });

      if (error) throw error;

      if (data?.success) {
        toast({
          title: '✅ CONNECTION SUCCESSFUL',
          description: 'M-Pesa API credentials are valid',
        });
      } else {
        throw new Error(data?.error || 'Connection test failed');
      }
    } catch (error: any) {
      toast({
        title: '❌ CONNECTION FAILED',
        description: error.message || 'Could not connect to M-Pesa API',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({ title: 'COPIED', description: 'URL copied to clipboard' });
  };

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen}>
      <Card className="border-emerald-200 dark:border-emerald-900">
        <CollapsibleTrigger asChild>
          <CardHeader className="p-3 cursor-pointer hover:bg-muted/50 transition-colors">
            <div className="flex items-center justify-between">
              <CardTitle className="text-xs uppercase font-bold flex items-center gap-2">
                <Smartphone className="h-4 w-4 text-emerald-600" />
                M-PESA STK PUSH CONFIGURATION
                {hasExistingConfig && (
                  <Badge variant="outline" className="text-[10px] ml-2">
                    <CheckCircle className="h-3 w-3 mr-1 text-green-500" />
                    CONFIGURED
                  </Badge>
                )}
              </CardTitle>
              <div className="flex items-center gap-2">
                {settings.is_enabled ? (
                  <Badge className="bg-green-500 text-[10px]">ENABLED</Badge>
                ) : (
                  <Badge variant="secondary" className="text-[10px]">DISABLED</Badge>
                )}
                {isOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </div>
            </div>
          </CardHeader>
        </CollapsibleTrigger>

        <CollapsibleContent>
          <CardContent className="p-3 pt-0 space-y-4">
            {isLoading && !isSaving ? (
              <div className="flex items-center justify-center py-4">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : (
              <>
                {/* Enable/Disable Toggle */}
                <div className="flex items-center justify-between p-2 bg-muted rounded-lg">
                  <div>
                    <Label className="text-xs uppercase font-semibold">ENABLE M-PESA PAYMENTS</Label>
                    <p className="text-[10px] text-muted-foreground">Allow customers to pay via M-Pesa STK Push</p>
                  </div>
                  <Switch
                    checked={settings.is_enabled}
                    onCheckedChange={(checked) => setSettings(prev => ({ ...prev, is_enabled: checked }))}
                  />
                </div>

                {/* Credentials Section */}
                <div className="grid gap-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label className="text-xs uppercase font-semibold">
                        BUSINESS SHORTCODE *
                        <span className="text-[10px] text-muted-foreground ml-1">(Paybill/Till)</span>
                      </Label>
                      <Input
                        value={settings.business_shortcode}
                        onChange={(e) => setSettings(prev => ({ 
                          ...prev, 
                          business_shortcode: e.target.value.replace(/\D/g, '').slice(0, 6)
                        }))}
                        className="h-8 text-xs font-mono"
                        placeholder="174379"
                        maxLength={6}
                      />
                      <p className="text-[10px] text-muted-foreground mt-0.5">5-6 digit Safaricom shortcode</p>
                    </div>

                    <div>
                      <Label className="text-xs uppercase font-semibold">ENVIRONMENT *</Label>
                      <Select 
                        value={settings.environment} 
                        onValueChange={(v: 'sandbox' | 'live') => setSettings(prev => ({ ...prev, environment: v }))}
                      >
                        <SelectTrigger className="h-8 text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="sandbox">
                            <span className="flex items-center gap-1">
                              <AlertTriangle className="h-3 w-3 text-yellow-500" />
                              SANDBOX (Testing)
                            </span>
                          </SelectItem>
                          <SelectItem value="live">
                            <span className="flex items-center gap-1">
                              <Shield className="h-3 w-3 text-green-500" />
                              LIVE (Production)
                            </span>
                          </SelectItem>
                        </SelectContent>
                      </Select>
                      <p className="text-[10px] text-muted-foreground mt-0.5">
                        {settings.environment === 'sandbox' ? 'Test mode - no real transactions' : 'Production - real money'}
                      </p>
                    </div>
                  </div>

                  {/* Consumer Key */}
                  <div>
                    <Label className="text-xs uppercase font-semibold">
                      CONSUMER KEY *
                      {hasExistingConfig && (
                        <span className="text-[10px] text-green-600 ml-2">(Leave blank to keep existing)</span>
                      )}
                    </Label>
                    <div className="relative">
                      <Input
                        type={showConsumerKey ? 'text' : 'password'}
                        value={settings.consumer_key}
                        onChange={(e) => setSettings(prev => ({ ...prev, consumer_key: e.target.value }))}
                        className="h-8 text-xs font-mono pr-10"
                        placeholder={hasExistingConfig ? '••••••••••••••••••••' : 'Enter Consumer Key from Daraja'}
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="absolute right-0 top-0 h-8 w-8 p-0"
                        onClick={() => setShowConsumerKey(!showConsumerKey)}
                      >
                        {showConsumerKey ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                      </Button>
                    </div>
                    <p className="text-[10px] text-muted-foreground mt-0.5">From Safaricom Daraja portal</p>
                  </div>

                  {/* Consumer Secret */}
                  <div>
                    <Label className="text-xs uppercase font-semibold">
                      CONSUMER SECRET *
                      {hasExistingConfig && (
                        <span className="text-[10px] text-green-600 ml-2">(Leave blank to keep existing)</span>
                      )}
                    </Label>
                    <div className="relative">
                      <Input
                        type={showConsumerSecret ? 'text' : 'password'}
                        value={settings.consumer_secret}
                        onChange={(e) => setSettings(prev => ({ ...prev, consumer_secret: e.target.value }))}
                        className="h-8 text-xs font-mono pr-10"
                        placeholder={hasExistingConfig ? '••••••••••••••••••••' : 'Enter Consumer Secret from Daraja'}
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="absolute right-0 top-0 h-8 w-8 p-0"
                        onClick={() => setShowConsumerSecret(!showConsumerSecret)}
                      >
                        {showConsumerSecret ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                      </Button>
                    </div>
                    <p className="text-[10px] text-muted-foreground mt-0.5">Keep this secret - never share publicly</p>
                  </div>

                  {/* Passkey */}
                  <div>
                    <Label className="text-xs uppercase font-semibold">
                      PASSKEY *
                      {hasExistingConfig && (
                        <span className="text-[10px] text-green-600 ml-2">(Leave blank to keep existing)</span>
                      )}
                    </Label>
                    <div className="relative">
                      <Input
                        type={showPasskey ? 'text' : 'password'}
                        value={settings.passkey}
                        onChange={(e) => setSettings(prev => ({ ...prev, passkey: e.target.value }))}
                        className="h-8 text-xs font-mono pr-10"
                        placeholder={hasExistingConfig ? '••••••••••••••••••••' : 'Enter Lipa Na M-Pesa Passkey'}
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="absolute right-0 top-0 h-8 w-8 p-0"
                        onClick={() => setShowPasskey(!showPasskey)}
                      >
                        {showPasskey ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                      </Button>
                    </div>
                    <p className="text-[10px] text-muted-foreground mt-0.5">Used to generate STK Push password</p>
                  </div>

                  {/* Callback URL (Read-only) */}
                  <div>
                    <Label className="text-xs uppercase font-semibold">CALLBACK URL</Label>
                    <div className="flex gap-2">
                      <Input
                        value={callbackUrl}
                        readOnly
                        className="h-8 text-xs font-mono bg-muted"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-8"
                        onClick={() => copyToClipboard(callbackUrl)}
                      >
                        <Copy className="h-3 w-3" />
                      </Button>
                    </div>
                    <p className="text-[10px] text-muted-foreground mt-0.5">
                      Auto-generated. Register this in Daraja portal for M-Pesa callbacks.
                    </p>
                  </div>
                </div>

                {/* Security Notice */}
                <div className="p-2 bg-amber-50 dark:bg-amber-950 rounded-lg border border-amber-200 dark:border-amber-800">
                  <div className="flex gap-2">
                    <Shield className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-xs font-semibold text-amber-800 dark:text-amber-200">SECURITY NOTICE</p>
                      <p className="text-[10px] text-amber-700 dark:text-amber-300">
                        Credentials are encrypted at rest and never exposed to the frontend. 
                        Only authorized administrators can modify these settings.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex gap-2 justify-end">
                  {hasExistingConfig && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleTestConnection}
                      disabled={isLoading}
                      className="text-xs"
                    >
                      {isLoading ? <Loader2 className="h-3 w-3 mr-1 animate-spin" /> : null}
                      TEST CONNECTION
                    </Button>
                  )}
                  <Button
                    size="sm"
                    onClick={handleSave}
                    disabled={isSaving}
                    className="text-xs bg-emerald-600 hover:bg-emerald-700"
                  >
                    {isSaving ? <Loader2 className="h-3 w-3 mr-1 animate-spin" /> : null}
                    {hasExistingConfig ? 'UPDATE SETTINGS' : 'SAVE SETTINGS'}
                  </Button>
                </div>
              </>
            )}
          </CardContent>
        </CollapsibleContent>
      </Card>
    </Collapsible>
  );
};

export default MpesaConfiguration;
