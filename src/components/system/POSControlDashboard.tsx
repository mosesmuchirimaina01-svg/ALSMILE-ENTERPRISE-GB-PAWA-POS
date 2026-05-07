import React, { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { 
  Building2, 
  Users, 
  Activity, 
  TrendingUp, 
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Server
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

interface DashboardStats {
  totalCompanies: number;
  activeCompanies: number;
  inactiveCompanies: number;
  totalUsers: number;
  activeUsers: number;
  supaAdmins: number;
  systemHealth: 'healthy' | 'degraded' | 'critical';
  todayTransactions: number;
}

export const POSControlDashboard: React.FC = () => {
  const [stats, setStats] = useState<DashboardStats>({
    totalCompanies: 0,
    activeCompanies: 0,
    inactiveCompanies: 0,
    totalUsers: 0,
    activeUsers: 0,
    supaAdmins: 0,
    systemHealth: 'healthy',
    todayTransactions: 0,
  });
  const [loading, setLoading] = useState(true);
  const [companyMetrics, setCompanyMetrics] = useState<any[]>([]);

  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadDashboardData = async () => {
    try {
      setLoading(true);

      // Fetch companies
      const { data: companies, error: companiesError } = await supabase
        .from('companies')
        .select('*');

      // Fetch users/profiles
      const { data: profiles, error: profilesError } = await supabase
        .from('profiles')
        .select('*');

      // Fetch user roles to identify super admins
      const { data: userRoles, error: rolesError } = await supabase
        .from('user_roles')
        .select('*');

      // Fetch today's sales for transaction summary
      const today = new Date().toISOString().split('T')[0];
      const { data: todaySales, error: salesError } = await supabase
        .from('sales')
        .select('id, total_amount, company_id')
        .gte('created_at', today);

      const companiesData = companies || [];
      const profilesData = profiles || [];
      const rolesData = userRoles || [];
      const salesData = todaySales || [];

      // Calculate stats
      const activeCompanies = companiesData.filter(c => c.status === 'active' && c.is_active);
      const inactiveCompanies = companiesData.filter(c => c.status !== 'active' || !c.is_active);
      const activeUsers = profilesData.filter(p => p.is_active);
      const supaAdmins = rolesData.filter(r => r.role === 'super_admin');

      // Calculate per-company metrics
      const metrics = companiesData.map(company => {
        const companyUsers = profilesData.filter(p => p.company_id === company.id);
        const companySales = salesData.filter(s => s.company_id === company.id);
        const totalRevenue = companySales.reduce((sum, s) => sum + (s.total_amount || 0), 0);
        
        return {
          id: company.id,
          name: company.name,
          status: company.status,
          users: companyUsers.length,
          todayTransactions: companySales.length,
          todayRevenue: totalRevenue,
        };
      });

      setCompanyMetrics(metrics);
      setStats({
        totalCompanies: companiesData.length,
        activeCompanies: activeCompanies.length,
        inactiveCompanies: inactiveCompanies.length,
        totalUsers: profilesData.length,
        activeUsers: activeUsers.length,
        supaAdmins: supaAdmins.length,
        systemHealth: 'healthy',
        todayTransactions: salesData.length,
      });

    } catch (error) {
      console.error('Error loading dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const getHealthBadge = (health: string) => {
    switch (health) {
      case 'healthy':
        return <Badge className="bg-green-500 text-white"><CheckCircle2 className="h-3 w-3 mr-1" />Healthy</Badge>;
      case 'degraded':
        return <Badge className="bg-yellow-500 text-white"><AlertTriangle className="h-3 w-3 mr-1" />Degraded</Badge>;
      case 'critical':
        return <Badge variant="destructive"><XCircle className="h-3 w-3 mr-1" />Critical</Badge>;
      default:
        return <Badge>Unknown</Badge>;
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold flex items-center gap-2">
            🧭 POS Control Center Dashboard
          </h2>
          <p className="text-sm text-muted-foreground">
            System-wide overview • {new Date().toLocaleDateString()}
          </p>
        </div>
        {getHealthBadge(stats.systemHealth)}
      </div>

      {/* Main Stats Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {/* Companies */}
        <Card className="border-l-4 border-l-blue-500">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Total Companies</p>
                <p className="text-2xl font-bold">{stats.totalCompanies}</p>
              </div>
              <Building2 className="h-8 w-8 text-blue-500 opacity-50" />
            </div>
          </CardContent>
        </Card>

        {/* Active Companies */}
        <Card className="border-l-4 border-l-green-500">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Active Companies</p>
                <p className="text-2xl font-bold text-green-600">{stats.activeCompanies}</p>
              </div>
              <CheckCircle2 className="h-8 w-8 text-green-500 opacity-50" />
            </div>
          </CardContent>
        </Card>

        {/* Inactive/Suspended */}
        <Card className="border-l-4 border-l-red-500">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Inactive/Suspended</p>
                <p className="text-2xl font-bold text-red-600">{stats.inactiveCompanies}</p>
              </div>
              <XCircle className="h-8 w-8 text-red-500 opacity-50" />
            </div>
          </CardContent>
        </Card>

        {/* System Health */}
        <Card className="border-l-4 border-l-purple-500">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">System Health</p>
                <div className="mt-1">{getHealthBadge(stats.systemHealth)}</div>
              </div>
              <Server className="h-8 w-8 text-purple-500 opacity-50" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* User & Transaction Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Total Users</p>
                <p className="text-2xl font-bold">{stats.totalUsers}</p>
              </div>
              <Users className="h-8 w-8 text-muted-foreground opacity-50" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Active Users</p>
                <p className="text-2xl font-bold text-green-600">{stats.activeUsers}</p>
              </div>
              <Activity className="h-8 w-8 text-green-500 opacity-50" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Supa Admins</p>
                <p className="text-2xl font-bold text-purple-600">{stats.supaAdmins}</p>
              </div>
              <Users className="h-8 w-8 text-purple-500 opacity-50" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Today's Transactions</p>
                <p className="text-2xl font-bold">{stats.todayTransactions}</p>
              </div>
              <TrendingUp className="h-8 w-8 text-muted-foreground opacity-50" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Company Performance Table */}
      <Card>
        <CardHeader className="p-3">
          <CardTitle className="text-sm flex items-center gap-2">
            <TrendingUp className="h-4 w-4" />
            Company Transaction Summary (Today)
          </CardTitle>
        </CardHeader>
        <CardContent className="p-3">
          <div className="overflow-auto max-h-64">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b">
                  <th className="text-left p-2 font-medium">Company</th>
                  <th className="text-center p-2 font-medium">Status</th>
                  <th className="text-center p-2 font-medium">Users</th>
                  <th className="text-center p-2 font-medium">Transactions</th>
                  <th className="text-right p-2 font-medium">Revenue</th>
                </tr>
              </thead>
              <tbody>
                {companyMetrics.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="text-center p-4 text-muted-foreground">
                      No companies found
                    </td>
                  </tr>
                ) : (
                  companyMetrics.map((company) => (
                    <tr key={company.id} className="border-b hover:bg-muted/50">
                      <td className="p-2 font-medium">{company.name}</td>
                      <td className="p-2 text-center">
                        <Badge variant={company.status === 'active' ? 'default' : 'secondary'}>
                          {company.status}
                        </Badge>
                      </td>
                      <td className="p-2 text-center">{company.users}</td>
                      <td className="p-2 text-center">{company.todayTransactions}</td>
                      <td className="p-2 text-right font-mono">
                        KES {company.todayRevenue.toLocaleString()}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
