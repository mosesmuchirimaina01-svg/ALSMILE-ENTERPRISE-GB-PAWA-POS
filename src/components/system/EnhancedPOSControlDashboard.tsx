import React, { useState, useEffect, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Building2, Users, Activity, TrendingUp, AlertTriangle,
  CheckCircle2, XCircle, RefreshCw, DollarSign,
  ShoppingCart, Clock, Smartphone, Shield, Package,
  ArrowUpRight, ArrowDownRight, Wifi, WifiOff, Eye,
  Ban, Play, BarChart3, Zap, Globe, CreditCard, FileText
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { format, formatDistanceToNow, differenceInDays } from "date-fns";

interface DashboardStats {
  totalCompanies: number;
  activeCompanies: number;
  expiredCompanies: number;
  suspendedCompanies: number;
  expiringCompanies: number;
  totalUsers: number;
  activeUsers: number;
  totalTransactionsToday: number;
  totalRevenueToday: number;
  totalTransactionsMonth: number;
  totalRevenueMonth: number;
  totalProducts: number;
  totalMpesaToday: number;
  totalCreditOutstanding: number;
}

interface CompanyMetric {
  id: string;
  name: string;
  status: string;
  is_active: boolean;
  users: number;
  todayTransactions: number;
  todayRevenue: number;
  monthTransactions: number;
  monthRevenue: number;
  expiryDate: string;
  daysToExpiry: number;
  subscription_type: string;
}

interface SystemAlert {
  type: 'critical' | 'warning' | 'info';
  message: string;
  detail?: string;
  icon: any;
}

interface RecentActivity {
  id: string;
  action: string;
  entity_type: string;
  created_at: string;
  company_name?: string;
}

export const EnhancedPOSControlDashboard: React.FC = () => {
  const { toast } = useToast();
  const [stats, setStats] = useState<DashboardStats>({
    totalCompanies: 0, activeCompanies: 0, expiredCompanies: 0,
    suspendedCompanies: 0, expiringCompanies: 0,
    totalUsers: 0, activeUsers: 0,
    totalTransactionsToday: 0, totalRevenueToday: 0,
    totalTransactionsMonth: 0, totalRevenueMonth: 0,
    totalProducts: 0, totalMpesaToday: 0, totalCreditOutstanding: 0,
  });
  const [companyMetrics, setCompanyMetrics] = useState<CompanyMetric[]>([]);
  const [recentActivity, setRecentActivity] = useState<RecentActivity[]>([]);
  const [modemStatuses, setModemStatuses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [lastRefresh, setLastRefresh] = useState(new Date());
  const [companyTab, setCompanyTab] = useState("performance");

  useEffect(() => {
    loadDashboardData();
    const interval = setInterval(loadDashboardData, 45000);
    return () => clearInterval(interval);
  }, []);

  const loadDashboardData = async () => {
    try {
      setLoading(true);
      const today = new Date().toISOString().split('T')[0];
      const firstOfMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0];
      const thirtyDaysFromNow = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

      const [companiesRes, profilesRes, todaySalesRes, monthSalesRes, productsRes, mpesaRes, creditRes, auditRes, modemsRes] = await Promise.all([
        supabase.from('companies').select('*'),
        supabase.from('profiles').select('id, user_id, company_id, role, is_active, full_name'),
        supabase.from('sales').select('id, total_amount, company_id, payment_method').gte('created_at', today),
        supabase.from('sales').select('id, total_amount, company_id').gte('created_at', firstOfMonth),
        supabase.from('products').select('id, company_id', { count: 'exact', head: true }),
        supabase.from('parsed_mpesa_payments').select('id, amount, company_id').gte('created_at', today),
        supabase.from('credit_sales').select('id, balance, company_id').eq('status', 'pending'),
        supabase.from('audit_logs').select('id, action, entity_type, created_at, company_id').order('created_at', { ascending: false }).limit(20),
        supabase.from('mpesa_modem_settings').select('id, company_id, modem_label, modem_status, last_heartbeat, total_sms_processed, enable_modem'),
      ]);

      const companies = companiesRes.data || [];
      const profiles = profilesRes.data || [];
      const todaySales = todaySalesRes.data || [];
      const monthSales = monthSalesRes.data || [];
      const mpesaPayments = mpesaRes.data || [];
      const creditSales = creditRes.data || [];
      const auditLogs = auditRes.data || [];
      const modems = modemsRes.data || [];

      const activeCompanies = companies.filter(c => c.status === 'active' && c.is_active);
      const expiredCompanies = companies.filter(c => c.status === 'expired');
      const suspendedCompanies = companies.filter(c => c.status === 'suspended' || (!c.is_active && c.status !== 'expired'));
      const expiringCompanies = companies.filter(c => c.expiry_date <= thirtyDaysFromNow && c.status === 'active');
      const activeUsers = profiles.filter(p => p.is_active);

      const companyNameMap: Record<string, string> = {};
      companies.forEach(c => { companyNameMap[c.id] = c.name; });

      const metrics: CompanyMetric[] = companies.map(company => {
        const companyProfiles = profiles.filter(p => p.company_id === company.id);
        const companyTodaySales = todaySales.filter(s => s.company_id === company.id);
        const companyMonthSales = monthSales.filter(s => s.company_id === company.id);
        const daysToExpiry = differenceInDays(new Date(company.expiry_date), new Date());

        return {
          id: company.id,
          name: company.name,
          status: company.status,
          is_active: company.is_active,
          users: companyProfiles.length,
          todayTransactions: companyTodaySales.length,
          todayRevenue: companyTodaySales.reduce((sum, s) => sum + (Number(s.total_amount) || 0), 0),
          monthTransactions: companyMonthSales.length,
          monthRevenue: companyMonthSales.reduce((sum, s) => sum + (Number(s.total_amount) || 0), 0),
          expiryDate: company.expiry_date,
          daysToExpiry,
          subscription_type: company.subscription_type || 'basic',
        };
      }).sort((a, b) => b.todayRevenue - a.todayRevenue);

      const activityWithNames: RecentActivity[] = auditLogs.map(a => ({
        id: a.id,
        action: a.action,
        entity_type: a.entity_type,
        created_at: a.created_at,
        company_name: a.company_id ? companyNameMap[a.company_id] : undefined,
      }));

      setCompanyMetrics(metrics);
      setRecentActivity(activityWithNames);
      setModemStatuses(modems);

      setStats({
        totalCompanies: companies.length,
        activeCompanies: activeCompanies.length,
        expiredCompanies: expiredCompanies.length,
        suspendedCompanies: suspendedCompanies.length,
        expiringCompanies: expiringCompanies.length,
        totalUsers: profiles.length,
        activeUsers: activeUsers.length,
        totalTransactionsToday: todaySales.length,
        totalRevenueToday: todaySales.reduce((sum, s) => sum + (Number(s.total_amount) || 0), 0),
        totalTransactionsMonth: monthSales.length,
        totalRevenueMonth: monthSales.reduce((sum, s) => sum + (Number(s.total_amount) || 0), 0),
        totalProducts: productsRes.count || 0,
        totalMpesaToday: mpesaPayments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0),
        totalCreditOutstanding: creditSales.reduce((sum, c) => sum + (Number(c.balance) || 0), 0),
      });

      setLastRefresh(new Date());
    } catch (error) {
      console.error('Error loading dashboard:', error);
      toast({ title: "ERROR", description: "Failed to load dashboard data", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const systemAlerts = useMemo<SystemAlert[]>(() => {
    const alerts: SystemAlert[] = [];
    if (stats.suspendedCompanies > 0) alerts.push({ type: 'critical', message: `${stats.suspendedCompanies} company(ies) suspended`, detail: 'Requires immediate attention', icon: Ban });
    if (stats.expiringCompanies > 0) alerts.push({ type: 'warning', message: `${stats.expiringCompanies} company(ies) expiring within 30 days`, detail: 'Send renewal reminders', icon: Clock });
    if (stats.expiredCompanies > 0) alerts.push({ type: 'warning', message: `${stats.expiredCompanies} company(ies) expired`, detail: 'Access is blocked', icon: XCircle });
    const offlineModems = modemStatuses.filter(m => m.enable_modem && m.modem_status !== 'online');
    if (offlineModems.length > 0) alerts.push({ type: 'warning', message: `${offlineModems.length} M-Pesa modem(s) offline`, detail: 'Check hardware connections', icon: WifiOff });
    if (stats.totalCreditOutstanding > 50000) alerts.push({ type: 'info', message: `KES ${stats.totalCreditOutstanding.toLocaleString()} in outstanding credit`, detail: 'Across all companies', icon: CreditCard });
    if (alerts.length === 0) alerts.push({ type: 'info', message: 'All systems operating normally', icon: CheckCircle2 });
    return alerts;
  }, [stats, modemStatuses]);

  const systemHealthScore = useMemo(() => {
    let score = 100;
    if (stats.suspendedCompanies > 0) score -= 20;
    if (stats.expiredCompanies > 0) score -= 10;
    if (stats.expiringCompanies > 0) score -= 5;
    const offlineModems = modemStatuses.filter(m => m.enable_modem && m.modem_status !== 'online');
    if (offlineModems.length > 0) score -= 15;
    return Math.max(0, score);
  }, [stats, modemStatuses]);

  const healthLabel = systemHealthScore >= 90 ? 'EXCELLENT' : systemHealthScore >= 70 ? 'GOOD' : systemHealthScore >= 50 ? 'DEGRADED' : 'CRITICAL';
  const healthColor = systemHealthScore >= 90 ? 'text-green-600' : systemHealthScore >= 70 ? 'text-blue-600' : systemHealthScore >= 50 ? 'text-yellow-600' : 'text-destructive';

  const handleToggleCompany = async (companyId: string, currentActive: boolean) => {
    const newStatus = currentActive ? 'suspended' : 'active';
    await supabase.from('companies').update({ is_active: !currentActive, status: newStatus }).eq('id', companyId);
    toast({ title: currentActive ? '⛔ SUSPENDED' : '✅ ACTIVATED', description: `Company ${newStatus}` });
    loadDashboardData();
  };

  const fmt = (amount: number) => new Intl.NumberFormat('en-KE', { style: 'currency', currency: 'KES', minimumFractionDigits: 0 }).format(amount);

  return (
    <div className="space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-bold flex items-center gap-2 uppercase">
            <Zap className="h-4 w-4 text-primary" /> SYSTEM OVERVIEW
          </h2>
          <p className="text-[10px] text-muted-foreground uppercase">
            LAST REFRESHED: {format(lastRefresh, 'HH:mm:ss')} • AUTO-REFRESH EVERY 45s
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="text-right mr-2">
            <p className={`text-sm font-bold ${healthColor}`}>{systemHealthScore}%</p>
            <p className={`text-[9px] font-semibold ${healthColor}`}>{healthLabel}</p>
          </div>
          <Progress value={systemHealthScore} className="w-20 h-2" />
          <Button size="sm" variant="outline" onClick={loadDashboardData} disabled={loading} className="h-7 text-xs uppercase">
            <RefreshCw className={`h-3 w-3 mr-1 ${loading ? 'animate-spin' : ''}`} /> REFRESH
          </Button>
        </div>
      </div>

      {/* System Alerts */}
      {systemAlerts.some(a => a.type !== 'info' || a.message !== 'All systems operating normally') && (
        <div className="space-y-1">
          {systemAlerts.filter(a => a.type !== 'info' || a.message !== 'All systems operating normally').map((alert, i) => {
            const Icon = alert.icon;
            const bg = alert.type === 'critical' ? 'bg-destructive/10 border-destructive/30 text-destructive' : alert.type === 'warning' ? 'bg-yellow-500/10 border-yellow-500/30 text-yellow-700 dark:text-yellow-400' : 'bg-blue-500/10 border-blue-500/30 text-blue-700 dark:text-blue-400';
            return (
              <div key={i} className={`flex items-center gap-2 p-2 rounded-md border text-[10px] ${bg}`}>
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span className="font-semibold uppercase">{alert.message}</span>
                {alert.detail && <span className="text-muted-foreground">— {alert.detail}</span>}
              </div>
            );
          })}
        </div>
      )}

      {/* KPI Grid — Row 1: Companies */}
      <div className="grid grid-cols-6 gap-2">
        {[
          { label: 'COMPANIES', value: stats.totalCompanies, icon: Building2, color: 'text-primary' },
          { label: 'ACTIVE', value: stats.activeCompanies, icon: CheckCircle2, color: 'text-green-600' },
          { label: 'EXPIRED', value: stats.expiredCompanies, icon: XCircle, color: 'text-destructive' },
          { label: 'SUSPENDED', value: stats.suspendedCompanies, icon: Ban, color: 'text-yellow-600' },
          { label: 'EXPIRING 30D', value: stats.expiringCompanies, icon: Clock, color: 'text-orange-600' },
          { label: 'TOTAL USERS', value: stats.totalUsers, icon: Users, color: 'text-primary', sub: `${stats.activeUsers} active` },
        ].map((kpi, i) => {
          const Icon = kpi.icon;
          return (
            <Card key={i}>
              <CardContent className="p-2">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-[9px] text-muted-foreground uppercase font-medium">{kpi.label}</p>
                    <p className={`text-lg font-bold ${kpi.color}`}>{kpi.value}</p>
                    {kpi.sub && <p className="text-[9px] text-muted-foreground">{kpi.sub}</p>}
                  </div>
                  <Icon className={`h-5 w-5 ${kpi.color} opacity-40`} />
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* KPI Grid — Row 2: Revenue & Transactions */}
      <div className="grid grid-cols-5 gap-2">
        <Card className="col-span-1">
          <CardContent className="p-2">
            <p className="text-[9px] text-muted-foreground uppercase font-medium">TODAY'S SALES</p>
            <p className="text-lg font-bold">{stats.totalTransactionsToday}</p>
            <p className="text-[9px] text-muted-foreground">{stats.totalTransactionsMonth} this month</p>
          </CardContent>
        </Card>
        <Card className="col-span-1 bg-green-500/5 dark:bg-green-500/10">
          <CardContent className="p-2">
            <p className="text-[9px] text-muted-foreground uppercase font-medium">TODAY'S REVENUE</p>
            <p className="text-lg font-bold text-green-600">{fmt(stats.totalRevenueToday)}</p>
            <div className="flex items-center gap-1 text-[9px] text-green-600">
              <ArrowUpRight className="h-2.5 w-2.5" />
              <span>{fmt(stats.totalRevenueMonth)} MTD</span>
            </div>
          </CardContent>
        </Card>
        <Card className="col-span-1">
          <CardContent className="p-2">
            <p className="text-[9px] text-muted-foreground uppercase font-medium">M-PESA TODAY</p>
            <p className="text-lg font-bold text-green-600">{fmt(stats.totalMpesaToday)}</p>
            <div className="flex items-center gap-1 text-[9px] text-muted-foreground">
              <Smartphone className="h-2.5 w-2.5" /> via SMS
            </div>
          </CardContent>
        </Card>
        <Card className="col-span-1">
          <CardContent className="p-2">
            <p className="text-[9px] text-muted-foreground uppercase font-medium">CREDIT O/S</p>
            <p className="text-lg font-bold text-orange-600">{fmt(stats.totalCreditOutstanding)}</p>
            <p className="text-[9px] text-muted-foreground">All companies</p>
          </CardContent>
        </Card>
        <Card className="col-span-1">
          <CardContent className="p-2">
            <p className="text-[9px] text-muted-foreground uppercase font-medium">CATALOGUE</p>
            <p className="text-lg font-bold">{stats.totalProducts.toLocaleString()}</p>
            <p className="text-[9px] text-muted-foreground">Total products</p>
          </CardContent>
        </Card>
      </div>

      {/* Bottom Section: Company Table + Sidebar */}
      <div className="grid grid-cols-3 gap-3">
        {/* Company Performance Table — 2 cols */}
        <Card className="col-span-2">
          <CardHeader className="p-2 pb-0">
            <Tabs value={companyTab} onValueChange={setCompanyTab}>
              <TabsList className="h-7">
                <TabsTrigger value="performance" className="text-[9px] uppercase h-6">PERFORMANCE</TabsTrigger>
                <TabsTrigger value="health" className="text-[9px] uppercase h-6">HEALTH & EXPIRY</TabsTrigger>
                <TabsTrigger value="modems" className="text-[9px] uppercase h-6">M-PESA MODEMS</TabsTrigger>
              </TabsList>
            </Tabs>
          </CardHeader>
          <CardContent className="p-2">
            {companyTab === "performance" && (
              <ScrollArea className="h-[260px]">
                <Table>
                  <TableHeader className="sticky top-0 bg-background z-10">
                    <TableRow>
                      <TableHead className="text-[9px] uppercase w-8">#</TableHead>
                      <TableHead className="text-[9px] uppercase">COMPANY</TableHead>
                      <TableHead className="text-[9px] uppercase text-center">STATUS</TableHead>
                      <TableHead className="text-[9px] uppercase text-center">USERS</TableHead>
                      <TableHead className="text-[9px] uppercase text-right">TODAY TXN</TableHead>
                      <TableHead className="text-[9px] uppercase text-right">TODAY REV</TableHead>
                      <TableHead className="text-[9px] uppercase text-right">MONTH REV</TableHead>
                      <TableHead className="text-[9px] uppercase text-center">ACTION</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {companyMetrics.length === 0 ? (
                      <TableRow><TableCell colSpan={8} className="text-center text-xs text-muted-foreground py-8">NO COMPANIES</TableCell></TableRow>
                    ) : companyMetrics.map((c, idx) => (
                      <TableRow key={c.id} className="hover:bg-muted/50">
                        <TableCell className="text-[10px] font-medium">{idx + 1}</TableCell>
                        <TableCell className="text-[10px] font-semibold">{c.name}</TableCell>
                        <TableCell className="text-center">
                          <Badge variant={c.status === 'active' ? 'default' : 'secondary'} className="text-[8px] uppercase">{c.status}</Badge>
                        </TableCell>
                        <TableCell className="text-[10px] text-center">{c.users}</TableCell>
                        <TableCell className="text-[10px] text-right font-mono">{c.todayTransactions}</TableCell>
                        <TableCell className="text-[10px] text-right font-mono font-semibold">{fmt(c.todayRevenue)}</TableCell>
                        <TableCell className="text-[10px] text-right font-mono">{fmt(c.monthRevenue)}</TableCell>
                        <TableCell className="text-center">
                          <Button size="sm" variant={c.is_active ? "ghost" : "outline"} onClick={() => handleToggleCompany(c.id, c.is_active)} className="h-5 text-[8px] uppercase px-1.5">
                            {c.is_active ? <><Ban className="h-2.5 w-2.5 mr-0.5" />SUSPEND</> : <><Play className="h-2.5 w-2.5 mr-0.5" />ACTIVATE</>}
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </ScrollArea>
            )}

            {companyTab === "health" && (
              <ScrollArea className="h-[260px]">
                <Table>
                  <TableHeader className="sticky top-0 bg-background z-10">
                    <TableRow>
                      <TableHead className="text-[9px] uppercase">COMPANY</TableHead>
                      <TableHead className="text-[9px] uppercase text-center">PLAN</TableHead>
                      <TableHead className="text-[9px] uppercase text-center">EXPIRY</TableHead>
                      <TableHead className="text-[9px] uppercase text-center">DAYS LEFT</TableHead>
                      <TableHead className="text-[9px] uppercase text-center">HEALTH</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {[...companyMetrics].sort((a, b) => a.daysToExpiry - b.daysToExpiry).map(c => {
                      const urgency = c.daysToExpiry <= 0 ? 'destructive' : c.daysToExpiry <= 7 ? 'destructive' : c.daysToExpiry <= 30 ? 'secondary' : 'default';
                      return (
                        <TableRow key={c.id}>
                          <TableCell className="text-[10px] font-semibold">{c.name}</TableCell>
                          <TableCell className="text-center"><Badge variant="outline" className="text-[8px] uppercase">{c.subscription_type}</Badge></TableCell>
                          <TableCell className="text-[10px] text-center">{c.expiryDate}</TableCell>
                          <TableCell className="text-center">
                            <Badge variant={urgency as any} className="text-[8px]">
                              {c.daysToExpiry <= 0 ? 'EXPIRED' : `${c.daysToExpiry}d`}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-center">
                            <div className="flex items-center justify-center gap-1">
                              {c.status === 'active' && c.is_active ? (
                                <><CheckCircle2 className="h-3 w-3 text-green-600" /><span className="text-[9px] text-green-600">OK</span></>
                              ) : (
                                <><XCircle className="h-3 w-3 text-destructive" /><span className="text-[9px] text-destructive">{c.status.toUpperCase()}</span></>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </ScrollArea>
            )}

            {companyTab === "modems" && (
              <ScrollArea className="h-[260px]">
                {modemStatuses.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-40 text-muted-foreground">
                    <Smartphone className="h-8 w-8 mb-2 opacity-30" />
                    <p className="text-xs uppercase">No modems configured</p>
                  </div>
                ) : (
                  <Table>
                    <TableHeader className="sticky top-0 bg-background z-10">
                      <TableRow>
                        <TableHead className="text-[9px] uppercase">MODEM</TableHead>
                        <TableHead className="text-[9px] uppercase text-center">STATUS</TableHead>
                        <TableHead className="text-[9px] uppercase text-center">LAST SEEN</TableHead>
                        <TableHead className="text-[9px] uppercase text-center">SMS COUNT</TableHead>
                        <TableHead className="text-[9px] uppercase text-center">ENABLED</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {modemStatuses.map(m => {
                        const isOnline = m.modem_status === 'online' && m.last_heartbeat && (Date.now() - new Date(m.last_heartbeat).getTime()) < 120000;
                        return (
                          <TableRow key={m.id}>
                            <TableCell className="text-[10px] font-semibold">{m.modem_label || 'Modem'}</TableCell>
                            <TableCell className="text-center">
                              {isOnline ? (
                                <Badge className="bg-green-600 text-[8px] gap-0.5"><Wifi className="h-2 w-2" />ONLINE</Badge>
                              ) : m.modem_status === 'error' ? (
                                <Badge variant="destructive" className="text-[8px] gap-0.5"><AlertTriangle className="h-2 w-2" />ERROR</Badge>
                              ) : (
                                <Badge variant="secondary" className="text-[8px] gap-0.5"><WifiOff className="h-2 w-2" />OFFLINE</Badge>
                              )}
                            </TableCell>
                            <TableCell className="text-[10px] text-center text-muted-foreground">
                              {m.last_heartbeat ? formatDistanceToNow(new Date(m.last_heartbeat), { addSuffix: true }) : 'Never'}
                            </TableCell>
                            <TableCell className="text-[10px] text-center font-mono">{m.total_sms_processed || 0}</TableCell>
                            <TableCell className="text-center">
                              {m.enable_modem ? <CheckCircle2 className="h-3 w-3 text-green-600 mx-auto" /> : <XCircle className="h-3 w-3 text-muted-foreground mx-auto" />}
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                )}
              </ScrollArea>
            )}
          </CardContent>
        </Card>

        {/* Right Sidebar: Recent Activity */}
        <Card className="col-span-1">
          <CardHeader className="p-2 pb-1">
            <CardTitle className="text-[10px] uppercase font-bold flex items-center gap-1">
              <Activity className="h-3 w-3" /> RECENT ACTIVITY
            </CardTitle>
          </CardHeader>
          <CardContent className="p-2 pt-0">
            <ScrollArea className="h-[260px]">
              <div className="space-y-1.5">
                {recentActivity.length === 0 ? (
                  <p className="text-[10px] text-muted-foreground text-center py-8 uppercase">No recent activity</p>
                ) : recentActivity.map(a => (
                  <div key={a.id} className="flex items-start gap-2 p-1.5 rounded-md hover:bg-muted/50 border-b border-border/50 last:border-0">
                    <div className="mt-0.5">
                      <FileText className="h-3 w-3 text-muted-foreground" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[10px] font-medium uppercase truncate">
                        {a.action} — {a.entity_type}
                      </p>
                      <div className="flex items-center gap-1">
                        {a.company_name && <span className="text-[9px] text-primary font-medium">{a.company_name}</span>}
                        <span className="text-[9px] text-muted-foreground">
                          {formatDistanceToNow(new Date(a.created_at), { addSuffix: true })}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
