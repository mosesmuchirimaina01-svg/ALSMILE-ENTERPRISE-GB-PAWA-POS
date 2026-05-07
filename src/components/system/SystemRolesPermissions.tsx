import React, { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Shield, Users, Building2, Search, ChevronDown, ChevronRight } from "lucide-react";

const PERMISSION_CATEGORIES: Record<string, string[]> = {
  Products: ["products.view", "products.create", "products.edit", "products.delete", "products.export"],
  Sales: ["sales.view", "sales.create", "sales.void", "sales.refund", "sales.export"],
  Inventory: ["inventory.view", "inventory.adjust", "inventory.transfer", "inventory.export"],
  Orders: ["orders.view", "orders.create", "orders.edit", "orders.approve", "orders.delete"],
  Suppliers: ["suppliers.view", "suppliers.create", "suppliers.edit", "suppliers.delete"],
  Reports: ["reports.sales", "reports.inventory", "reports.profit", "reports.export"],
  Users: ["users.view", "users.create", "users.edit", "users.delete", "users.permissions"],
  Settings: ["settings.view", "settings.edit", "settings.modules"],
};

const SYSTEM_ROLES = [
  { role: "admin", label: "Company Admin", color: "bg-purple-500" },
  { role: "manager", label: "Manager", color: "bg-blue-500" },
  { role: "supervisor", label: "Supervisor", color: "bg-green-500" },
  { role: "cashier", label: "Cashier", color: "bg-orange-500" },
];

interface UserWithRole {
  userId: string;
  profileId: string;
  username: string;
  fullName: string;
  role: string;
  companyId: string;
  companyName: string;
  isActive: boolean;
}

export const SystemRolesPermissions: React.FC = () => {
  const { toast } = useToast();
  const [users, setUsers] = useState<UserWithRole[]>([]);
  const [companies, setCompanies] = useState<{ id: string; name: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCompany, setSelectedCompany] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [expandedRole, setExpandedRole] = useState<string | null>(null);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const [{ data: profiles }, { data: companiesData }, { data: roles }] = await Promise.all([
        supabase.from("profiles").select("id, user_id, username, full_name, role, company_id, is_active"),
        supabase.from("companies").select("id, name"),
        supabase.from("user_roles").select("*"),
      ]);

      setCompanies(companiesData || []);

      const mapped: UserWithRole[] = (profiles || []).map((p) => {
        const company = (companiesData || []).find((c) => c.id === p.company_id);
        const userRole = (roles || []).find((r) => r.user_id === p.user_id);
        return {
          userId: p.user_id,
          profileId: p.id,
          username: p.username || "",
          fullName: p.full_name || "",
          role: userRole?.role || p.role || "cashier",
          companyId: p.company_id || "",
          companyName: company?.name || "Unassigned",
          isActive: p.is_active,
        };
      });
      setUsers(mapped);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const updateUserRole = async (user: UserWithRole, newRole: string) => {
    try {
      const typedRole = newRole as "admin" | "cashier" | "manager" | "super_admin" | "supervisor";
      
      const { data: existing } = await supabase
        .from("user_roles")
        .select("id")
        .eq("user_id", user.userId)
        .maybeSingle();

      if (existing) {
        await supabase.from("user_roles").update({ role: typedRole }).eq("id", existing.id);
      } else {
        await supabase.from("user_roles").insert([{ user_id: user.userId, role: typedRole }]);
      }

      await supabase.from("profiles").update({ role: typedRole }).eq("id", user.profileId);

      setUsers((prev) =>
        prev.map((u) => (u.userId === user.userId ? { ...u, role: newRole } : u))
      );

      toast({ title: "Role Updated", description: `${user.username} is now ${newRole}` });
    } catch (err) {
      toast({ title: "Error", description: "Failed to update role", variant: "destructive" });
    }
  };

  const filtered = users.filter((u) => {
    const matchCompany = selectedCompany === "all" || u.companyId === selectedCompany;
    const matchSearch =
      u.username.toLowerCase().includes(search.toLowerCase()) ||
      u.fullName.toLowerCase().includes(search.toLowerCase());
    return matchCompany && matchSearch;
  });

  // Group by role
  const groupedByRole = SYSTEM_ROLES.map((sr) => ({
    ...sr,
    users: filtered.filter((u) => u.role === sr.role),
  }));

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h2 className="text-lg font-bold flex items-center gap-2">
          <Shield className="h-5 w-5" /> Roles & Permissions
        </h2>
        <div className="flex gap-2">
          <Select value={selectedCompany} onValueChange={setSelectedCompany}>
            <SelectTrigger className="h-9 w-48 text-xs">
              <SelectValue placeholder="All Companies" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Companies</SelectItem>
              {companies.map((c) => (
                <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="relative w-48">
            <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search user..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8 h-9 text-sm"
            />
          </div>
        </div>
      </div>

      {/* Role summary cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {SYSTEM_ROLES.map((sr) => {
          const count = filtered.filter((u) => u.role === sr.role).length;
          return (
            <Card key={sr.role} className="cursor-pointer hover:shadow-md transition-shadow"
              onClick={() => setExpandedRole(expandedRole === sr.role ? null : sr.role)}>
              <CardContent className="p-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs text-muted-foreground uppercase">{sr.label}</p>
                    <p className="text-2xl font-bold">{count}</p>
                  </div>
                  <Badge className={`${sr.color} text-white text-[10px]`}>{sr.role}</Badge>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Permission matrix per role */}
      <Card>
        <CardHeader className="p-3 pb-2">
          <CardTitle className="text-sm">Default Role Permissions</CardTitle>
        </CardHeader>
        <CardContent className="p-3 pt-0">
          <div className="overflow-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b">
                  <th className="text-left p-2">Permission</th>
                  {SYSTEM_ROLES.map((sr) => (
                    <th key={sr.role} className="text-center p-2">{sr.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {Object.entries(PERMISSION_CATEGORIES).map(([category, permissions]) => (
                  <React.Fragment key={category}>
                    <tr className="bg-muted/50">
                      <td colSpan={5} className="p-2 font-semibold uppercase text-[10px] text-muted-foreground">
                        {category}
                      </td>
                    </tr>
                    {permissions.map((perm) => (
                      <tr key={perm} className="border-b">
                        <td className="p-2">{perm.split(".")[1]}</td>
                        {SYSTEM_ROLES.map((sr) => {
                          const hasAccess =
                            sr.role === "admin" ||
                            (sr.role === "manager" && !perm.includes("delete") && !perm.includes("permissions")) ||
                            (sr.role === "supervisor" && (perm.includes("view") || perm.includes("create") || perm.includes("edit"))) ||
                            (sr.role === "cashier" && (perm.includes("sales.") || perm === "products.view"));
                          return (
                            <td key={sr.role} className="text-center p-2">
                              <Checkbox checked={hasAccess} disabled className="mx-auto" />
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </React.Fragment>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Users by role */}
      {groupedByRole.map((group) => (
        <Card key={group.role}>
          <CardHeader
            className="p-3 cursor-pointer"
            onClick={() => setExpandedRole(expandedRole === group.role ? null : group.role)}
          >
            <CardTitle className="text-sm flex items-center justify-between">
              <span className="flex items-center gap-2">
                {expandedRole === group.role ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                <Users className="h-4 w-4" />
                {group.label} ({group.users.length})
              </span>
              <Badge className={`${group.color} text-white text-[10px]`}>{group.role}</Badge>
            </CardTitle>
          </CardHeader>
          {expandedRole === group.role && (
            <CardContent className="p-3 pt-0">
              {group.users.length === 0 ? (
                <p className="text-xs text-muted-foreground text-center py-4">No users with this role</p>
              ) : (
                <div className="overflow-auto max-h-48">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b">
                        <th className="text-left p-2">Username</th>
                        <th className="text-left p-2">Full Name</th>
                        <th className="text-left p-2">Company</th>
                        <th className="text-center p-2">Status</th>
                        <th className="text-center p-2">Change Role</th>
                      </tr>
                    </thead>
                    <tbody>
                      {group.users.map((u) => (
                        <tr key={u.userId} className="border-b hover:bg-muted/50">
                          <td className="p-2 font-medium">{u.username}</td>
                          <td className="p-2">{u.fullName}</td>
                          <td className="p-2">{u.companyName}</td>
                          <td className="p-2 text-center">
                            <Badge variant={u.isActive ? "default" : "secondary"} className="text-[10px]">
                              {u.isActive ? "Active" : "Inactive"}
                            </Badge>
                          </td>
                          <td className="p-2 text-center">
                            <Select value={u.role} onValueChange={(val) => updateUserRole(u, val)}>
                              <SelectTrigger className="h-7 w-28 text-[10px]">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {SYSTEM_ROLES.map((sr) => (
                                  <SelectItem key={sr.role} value={sr.role}>{sr.label}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          )}
        </Card>
      ))}
    </div>
  );
};
