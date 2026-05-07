import React, { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Users, DollarSign, Clock, CreditCard, TrendingUp, AlertCircle } from "lucide-react";

export const PayrollDashboard: React.FC = () => {
  const { selectedCompany } = useAuth();
  const [stats, setStats] = useState({
    totalEmployees: 0,
    activeEmployees: 0,
    totalSalaryDue: 0,
    totalSalaryPaid: 0,
    pendingPayroll: 0,
    totalAdvances: 0,
    payrollThisMonth: 0,
  });

  useEffect(() => {
    if (!selectedCompany?.id) return;
    const load = async () => {
      const now = new Date();
      const monthStart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;

      const [empRes, payrollRes, advRes] = await Promise.all([
        supabase.from("employees").select("id, status, basic_salary").eq("company_id", selectedCompany.id),
        supabase.from("payroll_records").select("net_salary, payment_status, created_at").eq("company_id", selectedCompany.id),
        supabase.from("employee_advances").select("remaining_balance, status").eq("company_id", selectedCompany.id).eq("status", "active"),
      ]);

      const emps = empRes.data || [];
      const payrolls = payrollRes.data || [];
      const advs = advRes.data || [];

      const active = emps.filter(e => e.status === "active");
      const totalDue = active.reduce((s, e) => s + Number(e.basic_salary), 0);
      const paid = payrolls.filter(p => p.payment_status === "paid").reduce((s, p) => s + Number(p.net_salary), 0);
      const pending = payrolls.filter(p => p.payment_status !== "paid").reduce((s, p) => s + Number(p.net_salary), 0);
      const thisMonth = payrolls.filter(p => p.created_at >= monthStart).reduce((s, p) => s + Number(p.net_salary), 0);
      const totalAdv = advs.reduce((s, a) => s + Number(a.remaining_balance), 0);

      setStats({
        totalEmployees: emps.length,
        activeEmployees: active.length,
        totalSalaryDue: totalDue,
        totalSalaryPaid: paid,
        pendingPayroll: pending,
        totalAdvances: totalAdv,
        payrollThisMonth: thisMonth,
      });
    };
    load();
  }, [selectedCompany?.id]);

  const cards = [
    { title: "Total Employees", value: stats.totalEmployees, icon: Users, color: "text-blue-500" },
    { title: "Active Employees", value: stats.activeEmployees, icon: Users, color: "text-green-500" },
    { title: "Monthly Salary Due", value: `KES ${stats.totalSalaryDue.toLocaleString()}`, icon: DollarSign, color: "text-amber-500" },
    { title: "Total Paid", value: `KES ${stats.totalSalaryPaid.toLocaleString()}`, icon: TrendingUp, color: "text-emerald-500" },
    { title: "Pending Payroll", value: `KES ${stats.pendingPayroll.toLocaleString()}`, icon: Clock, color: "text-orange-500" },
    { title: "Outstanding Advances", value: `KES ${stats.totalAdvances.toLocaleString()}`, icon: CreditCard, color: "text-red-500" },
    { title: "Payroll This Month", value: `KES ${stats.payrollThisMonth.toLocaleString()}`, icon: AlertCircle, color: "text-purple-500" },
  ];

  return (
    <div className="space-y-4">
      <h3 className="text-sm font-semibold uppercase">HR & Payroll Dashboard</h3>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
        {cards.map((c, i) => (
          <Card key={i}>
            <CardContent className="p-3">
              <div className="flex items-center gap-2">
                <c.icon className={`h-5 w-5 ${c.color}`} />
                <div>
                  <p className="text-[10px] uppercase text-muted-foreground font-semibold">{c.title}</p>
                  <p className="text-lg font-bold font-mono">{c.value}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
};
