import React, { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

interface EmpPerf {
  name: string;
  salesToday: number;
  salesWeek: number;
  salesMonth: number;
  ordersMonth: number;
  commissionEarned: number;
}

export const PerformanceMetrics: React.FC = () => {
  const { selectedCompany } = useAuth();
  const [metrics, setMetrics] = useState<EmpPerf[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!selectedCompany?.id) return;
    const load = async () => {
      setLoading(true);
      const now = new Date();
      const todayStr = now.toISOString().split("T")[0];
      const weekAgo = new Date(now); weekAgo.setDate(weekAgo.getDate() - 7);
      const monthAgo = new Date(now); monthAgo.setDate(monthAgo.getDate() - 30);

      // Get employees linked to profiles (cashiers)
      const { data: emps } = await supabase.from("employees")
        .select("id, full_name, linked_profile_id, commission_percentage")
        .eq("company_id", selectedCompany.id).eq("status", "active");

      if (!emps || emps.length === 0) { setMetrics([]); setLoading(false); return; }

      // Get sales for this company
      const { data: sales } = await supabase.from("sales")
        .select("cashier_id, total_amount, created_at")
        .eq("company_id", selectedCompany.id)
        .gte("created_at", monthAgo.toISOString());

      const salesData = sales || [];
      const result: EmpPerf[] = emps.map(emp => {
        const empSales = salesData.filter(s => s.cashier_id === emp.linked_profile_id);
        const today = empSales.filter(s => s.created_at.startsWith(todayStr));
        const week = empSales.filter(s => new Date(s.created_at) >= weekAgo);

        const salesToday = today.reduce((s, x) => s + Number(x.total_amount), 0);
        const salesWeek = week.reduce((s, x) => s + Number(x.total_amount), 0);
        const salesMonth = empSales.reduce((s, x) => s + Number(x.total_amount), 0);
        const comm = salesMonth * (Number(emp.commission_percentage || 0) / 100);

        return {
          name: emp.full_name,
          salesToday, salesWeek, salesMonth,
          ordersMonth: empSales.length,
          commissionEarned: Math.round(comm),
        };
      });

      setMetrics(result.sort((a, b) => b.salesMonth - a.salesMonth));
      setLoading(false);
    };
    load();
  }, [selectedCompany?.id]);

  const fmt = (n: number) => n.toLocaleString();

  return (
    <div className="space-y-3">
      <h3 className="text-sm font-semibold uppercase">Employee Performance Metrics</h3>
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>EMPLOYEE</TableHead>
                <TableHead className="text-right">SALES TODAY</TableHead>
                <TableHead className="text-right">SALES THIS WEEK</TableHead>
                <TableHead className="text-right">SALES THIS MONTH</TableHead>
                <TableHead className="text-right">ORDERS</TableHead>
                <TableHead className="text-right">COMMISSION</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow><TableCell colSpan={6} className="text-center py-8 text-muted-foreground">Loading...</TableCell></TableRow>
              ) : metrics.length === 0 ? (
                <TableRow><TableCell colSpan={6} className="text-center py-8 text-muted-foreground">No performance data. Link employees to user profiles to track POS sales.</TableCell></TableRow>
              ) : metrics.map((m, i) => (
                <TableRow key={i}>
                  <TableCell className="font-medium">{m.name}</TableCell>
                  <TableCell className="text-right font-mono">{fmt(m.salesToday)}</TableCell>
                  <TableCell className="text-right font-mono">{fmt(m.salesWeek)}</TableCell>
                  <TableCell className="text-right font-mono">{fmt(m.salesMonth)}</TableCell>
                  <TableCell className="text-right font-mono">{m.ordersMonth}</TableCell>
                  <TableCell className="text-right font-mono">{fmt(m.commissionEarned)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
};
