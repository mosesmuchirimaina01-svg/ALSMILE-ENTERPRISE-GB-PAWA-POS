import React, { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { TrendingUp, TrendingDown, DollarSign, MinusCircle } from "lucide-react";

export const ProfitImpact: React.FC = () => {
  const { selectedCompany } = useAuth();
  const [period, setPeriod] = useState("30");
  const [data, setData] = useState({
    salesRevenue: 0, costOfGoods: 0, grossProfit: 0,
    totalPayroll: 0, totalBonuses: 0, netProfitAfterPayroll: 0,
  });

  useEffect(() => {
    if (!selectedCompany?.id) return;
    const load = async () => {
      const since = new Date();
      since.setDate(since.getDate() - parseInt(period));
      const sinceStr = since.toISOString();

      const [salesRes, payrollRes] = await Promise.all([
        supabase.from("sales").select("total_amount, items:sale_items(quantity, unit_price, product_id, products(cost_price))")
          .eq("company_id", selectedCompany.id).gte("created_at", sinceStr),
        supabase.from("payroll_records").select("basic_salary, commission_earned, bonus, net_salary, payment_status")
          .eq("company_id", selectedCompany.id).gte("created_at", sinceStr),
      ]);

      const sales = salesRes.data || [];
      const payrolls = payrollRes.data || [];

      let revenue = 0, cogs = 0;
      sales.forEach((s: any) => {
        revenue += Number(s.total_amount || 0);
        (s.items || []).forEach((i: any) => {
          cogs += Number(i.quantity || 0) * Number(i.products?.cost_price || 0);
        });
      });

      const grossProfit = revenue - cogs;
      const totalPayroll = payrolls.reduce((s, p) => s + Number(p.basic_salary) + Number(p.commission_earned), 0);
      const totalBonuses = payrolls.reduce((s, p) => s + Number(p.bonus), 0);
      const netAfter = grossProfit - totalPayroll - totalBonuses;

      setData({ salesRevenue: revenue, costOfGoods: cogs, grossProfit, totalPayroll, totalBonuses, netProfitAfterPayroll: netAfter });
    };
    load();
  }, [selectedCompany?.id, period]);

  const fmt = (n: number) => `KES ${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const rows = [
    { label: "Sales Revenue", value: data.salesRevenue, icon: DollarSign, positive: true },
    { label: "Cost of Goods Sold", value: data.costOfGoods, icon: MinusCircle, positive: false },
    { label: "Gross Profit", value: data.grossProfit, icon: TrendingUp, positive: data.grossProfit >= 0, bold: true },
    { label: "Total Payroll Expense", value: data.totalPayroll, icon: MinusCircle, positive: false },
    { label: "Bonuses", value: data.totalBonuses, icon: MinusCircle, positive: false },
    { label: "Net Profit After Payroll", value: data.netProfitAfterPayroll, icon: data.netProfitAfterPayroll >= 0 ? TrendingUp : TrendingDown, positive: data.netProfitAfterPayroll >= 0, bold: true },
  ];

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold uppercase">Business Profit Impact</h3>
        <Select value={period} onValueChange={setPeriod}>
          <SelectTrigger className="w-[140px] h-8 text-xs"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="7">Last 7 Days</SelectItem>
            <SelectItem value="14">Last 14 Days</SelectItem>
            <SelectItem value="30">Last 30 Days</SelectItem>
            <SelectItem value="90">Last 90 Days</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-xs uppercase">Financial Summary</CardTitle></CardHeader>
        <CardContent className="space-y-1">
          {rows.map((r, i) => (
            <div key={i} className={`flex items-center justify-between py-2 ${r.bold ? "border-t border-b bg-muted/30 px-2 rounded" : "px-2"}`}>
              <div className="flex items-center gap-2">
                <r.icon className={`h-4 w-4 ${r.positive ? "text-green-500" : "text-red-500"}`} />
                <span className={`text-xs ${r.bold ? "font-bold" : ""}`}>{r.label}</span>
              </div>
              <span className={`font-mono text-sm ${r.bold ? "font-bold text-base" : ""} ${r.positive ? "text-green-600" : "text-red-600"}`}>
                {r.positive ? "" : "−"}{fmt(Math.abs(r.value))}
              </span>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
};
