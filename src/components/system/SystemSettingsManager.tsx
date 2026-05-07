import React, { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { Settings, Save, Building2, RefreshCw } from "lucide-react";
import { getCompanySettings, updateCompanySettings, initializeCompanySettings, type CompanySettings } from "@/lib/systemSettings";
import { SuperAdminSetup } from "./SuperAdminSetup";

export const SystemSettingsManager: React.FC = () => {
  const { selectedCompany, profile } = useAuth();
  const { toast } = useToast();
  const [settings, setSettings] = useState<CompanySettings>({
    modules: {
      admin: true,
      catalogue: true,
      plstocks: true,
      adjustments: true,
      suppliers: true,
      "sales-reports": true,
      receipts: true,
      "account-ledger": true,
      mpesa: true,
      loyalty: true,
      "my-account": true,
    }
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadSettings();
  }, [selectedCompany]);

  const loadSettings = async () => {
    if (!selectedCompany?.id) {
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      let companySettings = await getCompanySettings(selectedCompany.id);
      
      if (!companySettings) {
        // Initialize with defaults
        await initializeCompanySettings(selectedCompany.id);
        companySettings = await getCompanySettings(selectedCompany.id);
      }

      if (companySettings) {
        setSettings(companySettings);
      }
    } catch (error) {
      console.error('Error loading settings:', error);
      toast({
        title: "Error",
        description: "Failed to load company settings",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const handleToggle = (module: string) => {
    setSettings(prev => ({
      ...prev,
      modules: {
        ...prev.modules,
        [module]: !prev.modules[module]
      }
    }));
  };

  const handleSave = async () => {
    if (!selectedCompany?.id) {
      toast({
        title: "Error",
        description: "No company selected",
        variant: "destructive"
      });
      return;
    }

    if (!profile?.id) {
      toast({
        title: "Error",
        description: "User profile not found. Please log in again.",
        variant: "destructive"
      });
      return;
    }

    // Check if user has admin or super_admin role
    if (profile.role !== 'admin' && profile.role !== 'super_admin') {
      toast({
        title: "Access Denied",
        description: "Only admin users can save system settings.",
        variant: "destructive"
      });
      return;
    }

    setSaving(true);
    try {
      console.log('Saving settings for company:', selectedCompany.id, 'by user:', profile.id);
      
      await updateCompanySettings(
        selectedCompany.id,
        settings,
        profile.id
      );

      toast({
        title: "Success",
        description: "Settings saved successfully"
      });
    } catch (error: any) {
      console.error('Error saving settings:', error);
      toast({
        title: "Error",
        description: error?.message || "Failed to save settings. Make sure you have admin permissions.",
        variant: "destructive"
      });
    } finally {
      setSaving(false);
    }
  };

  const moduleLabels: Record<string, string> = {
    admin: "Admin",
    catalogue: "Catalogue",
    plstocks: "PL Stocks",
    adjustments: "Adjustments",
    suppliers: "Customer & Supplier",
    "sales-reports": "Sales & Reports",
    receipts: "Receipts",
    "account-ledger": "Account Ledger",
    mpesa: "M-Pesa Center",
    loyalty: "Loyalty Programme",
    "my-account": "My Account",
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <RefreshCw className="h-5 w-5 animate-spin mr-2" />
        Loading settings...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <Settings className="h-6 w-6" />
        <div>
          <h2 className="text-2xl font-bold">System Settings</h2>
          <p className="text-sm text-muted-foreground">
            Configure system-wide settings and super admin access
          </p>
        </div>
      </div>

      {/* Super Admin Setup */}
      <SuperAdminSetup />

      {selectedCompany && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Building2 className="h-5 w-5" />
              Module Access Controls for {selectedCompany.name}
            </CardTitle>
            <CardDescription>
              Enable or disable access to different modules for users in this company
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {Object.keys(settings.modules).map((module) => (
                <div key={module} className="flex items-center justify-between space-x-2 p-4 border rounded-lg">
                  <Label htmlFor={module} className="flex-1 cursor-pointer">
                    <span className="font-medium">{moduleLabels[module] || module}</span>
                    <p className="text-xs text-muted-foreground mt-1">
                      {settings.modules[module] ? "Enabled" : "Disabled"}
                    </p>
                  </Label>
                  <Switch
                    id={module}
                    checked={settings.modules[module]}
                    onCheckedChange={() => handleToggle(module)}
                  />
                </div>
              ))}
            </div>

            <div className="flex justify-end pt-4 border-t">
              <Button onClick={handleSave} disabled={saving}>
                <Save className="h-4 w-4 mr-2" />
                {saving ? "Saving..." : "Save Settings"}
              </Button>
            </div>

            <div className="text-xs text-muted-foreground bg-amber-50 dark:bg-amber-950 p-3 rounded border border-amber-200 dark:border-amber-800">
              <strong>Note:</strong> These settings control which modules are visible to users within this company. 
              Only admin users can modify these settings.
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};
