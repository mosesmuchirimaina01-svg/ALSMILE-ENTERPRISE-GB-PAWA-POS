import React, { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { logAudit } from "@/lib/auditLog";
import { Search, Save, Building2, LayoutGrid } from "lucide-react";

const ALL_MODULES = [
  { key: "admin", label: "Admin" },
  { key: "catalogue", label: "Catalogue" },
  { key: "plstocks", label: "PL Stocks" },
  { key: "adjustments", label: "Adjustments" },
  { key: "suppliers", label: "Customer & Supplier" },
  { key: "sales-reports", label: "Sales & Reports" },
  { key: "receipts", label: "Receipts" },
  { key: "account-ledger", label: "Account Ledger" },
  { key: "mpesa", label: "M-Pesa Center" },
  { key: "loyalty", label: "Loyalty Programme" },
  { key: "my-account", label: "My Account" },
];

interface CompanyModules {
  companyId: string;
  companyName: string;
  status: string;
  modules: Record<string, boolean>;
  settingsId?: string;
  dirty: boolean;
}

export const ModuleAccessControl: React.FC = () => {
  const { toast } = useToast();
  const [companies, setCompanies] = useState<CompanyModules[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const [{ data: companiesData }, { data: settingsData }] = await Promise.all([
        supabase.from("companies").select("id, name, status"),
        supabase.from("company_settings").select("*"),
      ]);

      const mapped = (companiesData || []).map((c) => {
        const setting = (settingsData || []).find((s) => s.company_id === c.id);
        const modules: Record<string, boolean> = {};
        ALL_MODULES.forEach((m) => {
          modules[m.key] = setting?.settings
            ? ((setting.settings as any)?.modules?.[m.key] ?? true)
            : true;
        });
        return {
          companyId: c.id,
          companyName: c.name,
          status: c.status,
          modules,
          settingsId: setting?.id,
          dirty: false,
        };
      });
      setCompanies(mapped);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const toggleModule = (companyId: string, moduleKey: string) => {
    setCompanies((prev) =>
      prev.map((c) =>
        c.companyId === companyId
          ? { ...c, modules: { ...c.modules, [moduleKey]: !c.modules[moduleKey] }, dirty: true }
          : c
      )
    );
  };

  const saveCompanyModules = async (company: CompanyModules) => {
    setSaving(company.companyId);
    try {
      const settingsPayload = { modules: company.modules };

      if (company.settingsId) {
        await supabase
          .from("company_settings")
          .update({ settings: settingsPayload })
          .eq("id", company.settingsId);
      } else {
        await supabase.from("company_settings").insert({
          company_id: company.companyId,
          settings: settingsPayload,
        });
      }

      await logAudit({
        action: "UPDATE",
        entityType: "company_settings",
        entityId: company.companyId,
        newValues: settingsPayload,
        companyId: company.companyId,
      });

      setCompanies((prev) =>
        prev.map((c) => (c.companyId === company.companyId ? { ...c, dirty: false } : c))
      );

      toast({ title: "Saved", description: `Module settings updated for ${company.companyName}` });
    } catch (err) {
      toast({ title: "Error", description: "Failed to save", variant: "destructive" });
    } finally {
      setSaving(null);
    }
  };

  const filtered = companies.filter((c) =>
    c.companyName.toLowerCase().includes(search.toLowerCase())
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold flex items-center gap-2">
          <LayoutGrid className="h-5 w-5" /> Module Access Control
        </h2>
        <div className="relative w-64">
          <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search company..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-8 h-9 text-sm"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <p className="text-center text-muted-foreground py-8">No companies found</p>
      ) : (
        filtered.map((company) => (
          <Card key={company.companyId}>
            <CardHeader className="p-3 pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Building2 className="h-4 w-4" />
                  {company.companyName}
                  <Badge variant={company.status === "active" ? "default" : "secondary"} className="text-[10px]">
                    {company.status}
                  </Badge>
                </CardTitle>
                <Button
                  size="sm"
                  className="h-7 text-xs"
                  disabled={!company.dirty || saving === company.companyId}
                  onClick={() => saveCompanyModules(company)}
                >
                  <Save className="h-3 w-3 mr-1" />
                  {saving === company.companyId ? "Saving..." : "Save"}
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-3 pt-0">
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                {ALL_MODULES.map((mod) => (
                  <div
                    key={mod.key}
                    className="flex items-center justify-between p-2 rounded border bg-muted/30"
                  >
                    <span className="text-xs font-medium">{mod.label}</span>
                    <Switch
                      checked={company.modules[mod.key]}
                      onCheckedChange={() => toggleModule(company.companyId, mod.key)}
                    />
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        ))
      )}
    </div>
  );
};
