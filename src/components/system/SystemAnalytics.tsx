import React, { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, LineChart, Line, Legend,
} from "recharts";
import {
  TrendingUp, Building2, Users, ShoppingCart, DollarSign, BarChart3,
} from "lucide-react";

const COLORS = ["hsl(var(--primary))", "hsl(var(--chart-2))", "hsl(var(--chart-3))", "hsl(var(--chart-4))", "hsl(var(--chart-5))"];

interface CompanySales {
  name: string;
  transactions: number;
  revenue: number;
  users: number;
  products: number;
}

export const SystemAnalytics: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState("7");
  const [companySales, setCompanySales] = useState<CompanySales[]>([]);
  const [dailyTrend, setDailyTrend] = useState<{ date: string; sales: number; revenue: number }[]>([]);
  const [totals, setTotals] = useState({ companies: 0, users: 0, products: 0, sales: 0, revenue: 0 });

  useEffect(() => {
    loadAnalytics();
  }, [period]);

  const loadAnalytics = async () => {
    try {
      setLoading(true);
      const daysAgo = new Date();
      daysAgo.setDate(daysAgo.getDate() - parseInt(period));
      const since = daysAgo.toISOString();

      const [
        { data: companies },
        { data: profiles },
        { data: products },
        { data: sales },
      ] = await Promise.all([
        supabase.from("companies").select("id, name, status"),
        supabase.from("profiles").select("id, company_id, is_active"),
        supabase.from("products").select("id, company_id"),
        supabase.from("sales").select("id, total_amount, company_id, created_at").gte("created_at", since),
      ]);

      const companiesData = companies || [];
      const profilesData = profiles || [];
      const productsData = products || [];
      const salesData = sales || [];

      // Per-company breakdown
      const perCompany: CompanySales[] = companiesData.map((c) => {
        const cSales = salesData.filter((s) => s.company_id === c.id);
        return {
          name: c.name.length > 15 ? c.name.slice(0, 15) + "…" : c.name,
          transactions: cSales.length,
          revenue: cSales.reduce((sum, s) => sum + (s.total_amount || 0), 0),
          users: profilesData.filter((p) => p.company_id === c.id).length,
          products: productsData.filter((p) => p.company_id === c.id).length,
        };
      }).sort((a, b) => b.revenue - a.revenue);

      // Daily trend
      const dayMap: Record<string, { sales: number; revenue: number }> = {};
      salesData.forEach((s) => {
        const day = s.created_at?.split("T")[0] || "";
        if (!dayMap[day]) dayMap[day] = { sales: 0, revenue: 0 };
        dayMap[day].sales++;
        dayMap[day].revenue += s.total_amount || 0;
      });
      const trend = Object.entries(dayMap)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([date, data]) => ({
          date: new Date(date).toLocaleDateString("en-GB", { day: "2-digit", month: "short" }),
          ...data,
        }));

      setCompanySales(perCompany);
      setDailyTrend(trend);
      setTotals({
        companies: companiesData.length,
        users: profilesData.length,
        products: productsData.length,
        sales: salesData.length,
        revenue: salesData.reduce((sum, s) => sum + (s.total_amount || 0), 0),
      });
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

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
          <BarChart3 className="h-5 w-5" /> System Analytics
        </h2>
        <Select value={period} onValueChange={setPeriod}>
          <SelectTrigger className="h-9 w-36 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="7">Last 7 Days</SelectItem>
            <SelectItem value="14">Last 14 Days</SelectItem>
            <SelectItem value="30">Last 30 Days</SelectItem>
            <SelectItem value="90">Last 90 Days</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {[
          { label: "Companies", value: totals.companies, icon: Building2, color: "text-blue-500" },
          { label: "Users", value: totals.users, icon: Users, color: "text-green-500" },
          { label: "Products", value: totals.products.toLocaleString(), icon: ShoppingCart, color: "text-purple-500" },
          { label: "Transactions", value: totals.sales.toLocaleString(), icon: TrendingUp, color: "text-orange-500" },
          { label: "Revenue", value: `KES ${totals.revenue.toLocaleString()}`, icon: DollarSign, color: "text-emerald-500" },
        ].map((stat) => (
          <Card key={stat.label}>
            <CardContent className="p-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[10px] text-muted-foreground uppercase">{stat.label}</p>
                  <p className="text-lg font-bold">{stat.value}</p>
                </div>
                <stat.icon className={`h-6 w-6 ${stat.color} opacity-50`} />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Sales trend */}
        <Card>
          <CardHeader className="p-3 pb-1">
            <CardTitle className="text-sm">Sales Trend</CardTitle>
          </CardHeader>
          <CardContent className="p-3 pt-0">
            {dailyTrend.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-8">No data for this period</p>
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <LineChart data={dailyTrend}>
                  <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
                  <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 10 }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 10 }} />
                  <Line type="monotone" dataKey="sales" stroke="hsl(var(--primary))" strokeWidth={2} name="Transactions" />
                </LineChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Revenue by company */}
        <Card>
          <CardHeader className="p-3 pb-1">
            <CardTitle className="text-sm">Revenue by Company</CardTitle>
          </CardHeader>
          <CardContent className="p-3 pt-0">
            {companySales.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-8">No data</p>
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={companySales.slice(0, 8)}>
                  <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
                  <XAxis dataKey="name" tick={{ fontSize: 9 }} angle={-20} textAnchor="end" height={50} />
                  <YAxis tick={{ fontSize: 10 }} />
                  <Tooltip formatter={(val: number) => `KES ${val.toLocaleString()}`} />
                  <Bar dataKey="revenue" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Company breakdown table */}
      <Card>
        <CardHeader className="p-3 pb-2">
          <CardTitle className="text-sm">Company Performance Breakdown</CardTitle>
        </CardHeader>
        <CardContent className="p-3 pt-0">
          <div className="overflow-auto max-h-64">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b">
                  <th className="text-left p-2">#</th>
                  <th className="text-left p-2">Company</th>
                  <th className="text-center p-2">Users</th>
                  <th className="text-center p-2">Products</th>
                  <th className="text-center p-2">Transactions</th>
                  <th className="text-right p-2">Revenue</th>
                </tr>
              </thead>
              <tbody>
                {companySales.map((c, i) => (
                  <tr key={c.name} className="border-b hover:bg-muted/50">
                    <td className="p-2 text-muted-foreground">{i + 1}</td>
                    <td className="p-2 font-medium">{c.name}</td>
                    <td className="p-2 text-center">{c.users}</td>
                    <td className="p-2 text-center">{c.products}</td>
                    <td className="p-2 text-center">{c.transactions}</td>
                    <td className="p-2 text-right font-mono">KES {c.revenue.toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
