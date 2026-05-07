import React, { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { 
  Settings, Save, RefreshCw, Globe, DollarSign, Clock, 
  Printer, AlertTriangle, CheckCircle 
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

interface GlobalSettingsData {
  default_currency: string;
  default_timezone: string;
  default_tax_rate: number;
  receipt_printer_width: string;
  system_maintenance_mode: boolean;
  allow_trial_signups: boolean;
  default_trial_days: number;
  default_grace_period_days: number;
  require_shift_open: boolean;
  auto_logout_minutes: number;
}

const defaultSettings: GlobalSettingsData = {
  default_currency: 'KES',
  default_timezone: 'Africa/Nairobi',
  default_tax_rate: 16,
  receipt_printer_width: '80mm',
  system_maintenance_mode: false,
  allow_trial_signups: true,
  default_trial_days: 14,
  default_grace_period_days: 7,
  require_shift_open: true,
  auto_logout_minutes: 30,
};

export const GlobalSettings: React.FC = () => {
  const { toast } = useToast();
  const { profile } = useAuth();
  const [settings, setSettings] = useState<GlobalSettingsData>(defaultSettings);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from('system_settings')
        .select('key, value');

      if (error) throw error;

      if (data && data.length > 0) {
        const loadedSettings = { ...defaultSettings };
        data.forEach(item => {
          const key = item.key as keyof GlobalSettingsData;
          if (key in loadedSettings) {
            const value = item.value;
            if (typeof loadedSettings[key] === 'boolean') {
              (loadedSettings[key] as boolean) = value === 'true';
            } else if (typeof loadedSettings[key] === 'number') {
              (loadedSettings[key] as number) = parseFloat(value) || 0;
            } else {
              (loadedSettings[key] as string) = value;
            }
          }
        });
        setSettings(loadedSettings);
      }
    } catch (error) {
      console.error('Error loading settings:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const updates = Object.entries(settings).map(([key, value]) => ({
        key,
        value: String(value),
        updated_by: profile?.id,
        updated_at: new Date().toISOString()
      }));

      // Upsert each setting
      for (const update of updates) {
        const { error } = await supabase
          .from('system_settings')
          .upsert(update, { onConflict: 'key' });
        
        if (error) throw error;
      }

      toast({
        title: "SETTINGS SAVED",
        description: "Global settings have been updated",
      });
    } catch (error: any) {
      toast({
        title: "ERROR",
        description: error.message || "Failed to save settings",
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const currencies = [
    { code: 'KES', name: 'Kenya Shilling' },
    { code: 'USD', name: 'US Dollar' },
    { code: 'EUR', name: 'Euro' },
    { code: 'GBP', name: 'British Pound' },
    { code: 'TZS', name: 'Tanzania Shilling' },
    { code: 'UGX', name: 'Uganda Shilling' },
  ];

  const timezones = [
    'Africa/Nairobi',
    'Africa/Lagos',
    'Africa/Johannesburg',
    'Africa/Cairo',
    'Europe/London',
    'America/New_York',
    'Asia/Dubai',
  ];

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <RefreshCw className="h-5 w-5 animate-spin mr-2" />
        LOADING SETTINGS...
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold flex items-center gap-2 uppercase">
          <Settings className="h-4 w-4" />
          GLOBAL SYSTEM SETTINGS
        </h2>
        <Button size="sm" onClick={handleSave} disabled={isSaving}>
          {isSaving ? <RefreshCw className="h-3 w-3 animate-spin mr-1" /> : <Save className="h-3 w-3 mr-1" />}
          SAVE ALL SETTINGS
        </Button>
      </div>

      {/* Settings Cards */}
      <div className="grid grid-cols-2 gap-4">
        {/* Currency & Localization */}
        <Card>
          <CardHeader className="p-3">
            <CardTitle className="text-xs flex items-center gap-2 uppercase">
              <Globe className="h-3 w-3" />
              LOCALIZATION
            </CardTitle>
          </CardHeader>
          <CardContent className="p-3 space-y-3">
            <div>
              <Label className="text-[10px] uppercase font-semibold">DEFAULT CURRENCY</Label>
              <Select 
                value={settings.default_currency} 
                onValueChange={(value) => setSettings(prev => ({ ...prev, default_currency: value }))}
              >
                <SelectTrigger className="text-xs h-8">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {currencies.map(c => (
                    <SelectItem key={c.code} value={c.code}>{c.code} - {c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-[10px] uppercase font-semibold">DEFAULT TIMEZONE</Label>
              <Select 
                value={settings.default_timezone} 
                onValueChange={(value) => setSettings(prev => ({ ...prev, default_timezone: value }))}
              >
                <SelectTrigger className="text-xs h-8">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {timezones.map(tz => (
                    <SelectItem key={tz} value={tz}>{tz}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-[10px] uppercase font-semibold">DEFAULT TAX RATE (%)</Label>
              <Input
                type="number"
                value={settings.default_tax_rate}
                onChange={(e) => setSettings(prev => ({ ...prev, default_tax_rate: parseFloat(e.target.value) || 0 }))}
                className="text-xs h-8"
              />
            </div>
          </CardContent>
        </Card>

        {/* Printing */}
        <Card>
          <CardHeader className="p-3">
            <CardTitle className="text-xs flex items-center gap-2 uppercase">
              <Printer className="h-3 w-3" />
              PRINTING DEFAULTS
            </CardTitle>
          </CardHeader>
          <CardContent className="p-3 space-y-3">
            <div>
              <Label className="text-[10px] uppercase font-semibold">RECEIPT PRINTER WIDTH</Label>
              <Select 
                value={settings.receipt_printer_width} 
                onValueChange={(value) => setSettings(prev => ({ ...prev, receipt_printer_width: value }))}
              >
                <SelectTrigger className="text-xs h-8">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="58mm">58MM (THERMAL)</SelectItem>
                  <SelectItem value="80mm">80MM (THERMAL)</SelectItem>
                  <SelectItem value="A4">A4 (STANDARD)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        {/* Trial & Grace Period */}
        <Card>
          <CardHeader className="p-3">
            <CardTitle className="text-xs flex items-center gap-2 uppercase">
              <Clock className="h-3 w-3" />
              SUBSCRIPTION DEFAULTS
            </CardTitle>
          </CardHeader>
          <CardContent className="p-3 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <Label className="text-[10px] uppercase font-semibold">ALLOW TRIAL SIGNUPS</Label>
                <p className="text-[10px] text-muted-foreground">Enable free trial for new companies</p>
              </div>
              <Switch
                checked={settings.allow_trial_signups}
                onCheckedChange={(checked) => setSettings(prev => ({ ...prev, allow_trial_signups: checked }))}
              />
            </div>
            <div>
              <Label className="text-[10px] uppercase font-semibold">DEFAULT TRIAL DAYS</Label>
              <Input
                type="number"
                value={settings.default_trial_days}
                onChange={(e) => setSettings(prev => ({ ...prev, default_trial_days: parseInt(e.target.value) || 0 }))}
                className="text-xs h-8"
              />
            </div>
            <div>
              <Label className="text-[10px] uppercase font-semibold">GRACE PERIOD DAYS</Label>
              <Input
                type="number"
                value={settings.default_grace_period_days}
                onChange={(e) => setSettings(prev => ({ ...prev, default_grace_period_days: parseInt(e.target.value) || 0 }))}
                className="text-xs h-8"
              />
            </div>
          </CardContent>
        </Card>

        {/* System Controls */}
        <Card>
          <CardHeader className="p-3">
            <CardTitle className="text-xs flex items-center gap-2 uppercase">
              <AlertTriangle className="h-3 w-3" />
              SYSTEM CONTROLS
            </CardTitle>
          </CardHeader>
          <CardContent className="p-3 space-y-3">
            <div className="flex items-center justify-between p-2 bg-destructive/10 rounded">
              <div>
                <Label className="text-[10px] uppercase font-semibold text-destructive">MAINTENANCE MODE</Label>
                <p className="text-[10px] text-muted-foreground">Disable all user access system-wide</p>
              </div>
              <Switch
                checked={settings.system_maintenance_mode}
                onCheckedChange={(checked) => setSettings(prev => ({ ...prev, system_maintenance_mode: checked }))}
              />
            </div>
            <div className="flex items-center justify-between">
              <div>
                <Label className="text-[10px] uppercase font-semibold">REQUIRE SHIFT OPEN</Label>
                <p className="text-[10px] text-muted-foreground">Cashiers must open shift before sales</p>
              </div>
              <Switch
                checked={settings.require_shift_open}
                onCheckedChange={(checked) => setSettings(prev => ({ ...prev, require_shift_open: checked }))}
              />
            </div>
            <div>
              <Label className="text-[10px] uppercase font-semibold">AUTO LOGOUT (MINUTES)</Label>
              <Input
                type="number"
                value={settings.auto_logout_minutes}
                onChange={(e) => setSettings(prev => ({ ...prev, auto_logout_minutes: parseInt(e.target.value) || 0 }))}
                className="text-xs h-8"
              />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Status Message */}
      <div className="flex items-center justify-center p-2 bg-muted rounded">
        <CheckCircle className="h-3 w-3 text-green-500 mr-2" />
        <span className="text-[10px] text-muted-foreground">
          ALL SETTINGS ARE APPLIED SYSTEM-WIDE TO NEW COMPANIES
        </span>
      </div>
    </div>
  );
};