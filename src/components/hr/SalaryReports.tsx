import React, { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Download } from "lucide-react";

export const SalaryReports: React.FC = () => {
  const { selectedCompany } = useAuth();
  const [reportType, setReportType] = useState("salary-payment");
  const [period, setPeriod] = useState("30");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const getDateRange = () => {
    if (period === "custom" && customFrom && customTo) return { from: customFrom, to: customTo };
    const now = new Date();
    const from = new Date(now);
    from.setDate(from.getDate() - parseInt(period));
    return { from: from.toISOString().split("T")[0], to: now.toISOString().split("T")[0] };
  };

  const loadReport = async () => {
    if (!selectedCompany?.id) return;
    setLoading(true);
    const { from, to } = getDateRange();

    if (reportType === "salary-payment" || reportType === "payroll-expense") {
      const { data: records } = await supabase.from("payroll_records")
        .select("*, employees(full_name, employee_code)")
        .eq("company_id", selectedCompany.id)
        .gte("created_at", `${from}T00:00:00`)
        .lte("created_at", `${to}T23:59:59`)
        .order("created_at", { ascending: false });
      setData(records || []);
    } else if (reportType === "commission") {
      const { data: records } = await supabase.from("payroll_records")
        .select("*, employees(full_name, employee_code)")
        .eq("company_id", selectedCompany.id)
        .gt("commission_earned", 0)
        .gte("created_at", `${from}T00:00:00`)
        .lte("created_at", `${to}T23:59:59`);
      setData(records || []);
    }
    setLoading(false);
  };

  useEffect(() => { loadReport(); }, [selectedCompany?.id, reportType, period, customFrom, customTo]);

  const exportCSV = () => {
    if (data.length === 0) return;
    const headers = ["Employee", "Basic Salary", "Commission", "Bonus", "Deductions", "Net Salary", "Status", "Date"];
    const rows = data.map((r: any) => [
      r.employees?.full_name || "", r.basic_salary, r.commission_earned, r.bonus,
      Number(r.advance_deduction) + Number(r.other_deductions), r.net_salary,
      r.payment_status, r.created_at?.split("T")[0] || "",
    ]);
    const csv = [headers, ...rows].map(r => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = `${reportType}-report.csv`; a.click();
  };

  const totalNet = data.reduce((s, r) => s + Number(r.net_salary || 0), 0);

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 flex-wrap">
        <Select value={reportType} onValueChange={setReportType}>
          <SelectTrigger className="w-[180px] h-8 text-xs"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="salary-payment">Salary Payment</SelectItem>
            <SelectItem value="payroll-expense">Payroll Expense</SelectItem>
            <SelectItem value="commission">Commission Report</SelectItem>
          </SelectContent>
        </Select>
        <Select value={period} onValueChange={setPeriod}>
          <SelectTrigger className="w-[140px] h-8 text-xs"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="1">Today</SelectItem>
            <SelectItem value="7">Last 7 Days</SelectItem>
            <SelectItem value="14">Last 14 Days</SelectItem>
            <SelectItem value="30">Last 30 Days</SelectItem>
            <SelectItem value="custom">Custom Range</SelectItem>
          </SelectContent>
        </Select>
        {period === "custom" && (
          <>
            <Input type="date" value={customFrom} onChange={e => setCustomFrom(e.target.value)} className="w-[140px] h-8 text-xs" />
            <Input type="date" value={customTo} onChange={e => setCustomTo(e.target.value)} className="w-[140px] h-8 text-xs" />
          </>
        )}
        <Button size="sm" variant="outline" onClick={exportCSV} className="text-xs ml-auto">
          <Download className="h-3 w-3 mr-1" /> EXPORT CSV
        </Button>
      </div>

      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-xs uppercase">{reportType.replace("-", " ")} Report</CardTitle>
            <Badge variant="outline" className="font-mono">Total: KES {totalNet.toLocaleString()}</Badge>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>EMPLOYEE</TableHead>
                <TableHead className="text-right">BASIC</TableHead>
                <TableHead className="text-right">COMMISSION</TableHead>
                <TableHead className="text-right">BONUS</TableHead>
                <TableHead className="text-right">DEDUCTIONS</TableHead>
                <TableHead className="text-right">NET SALARY</TableHead>
                <TableHead>STATUS</TableHead>
                <TableHead>DATE</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow><TableCell colSpan={8} className="text-center py-8 text-muted-foreground">Loading...</TableCell></TableRow>
              ) : data.length === 0 ? (
                <TableRow><TableCell colSpan={8} className="text-center py-8 text-muted-foreground">No records for this period</TableCell></TableRow>
              ) : data.map((r: any) => (
                <TableRow key={r.id}>
                  <TableCell className="font-medium">{r.employees?.full_name || "-"}</TableCell>
                  <TableCell className="text-right font-mono">{Number(r.basic_salary).toLocaleString()}</TableCell>
                  <TableCell className="text-right font-mono">{Number(r.commission_earned).toLocaleString()}</TableCell>
                  <TableCell className="text-right font-mono">{Number(r.bonus).toLocaleString()}</TableCell>
                  <TableCell className="text-right font-mono">{(Number(r.advance_deduction) + Number(r.other_deductions)).toLocaleString()}</TableCell>
                  <TableCell className="text-right font-mono font-semibold">{Number(r.net_salary).toLocaleString()}</TableCell>
                  <TableCell><Badge variant={r.payment_status === "paid" ? "default" : "outline"} className="text-[10px] uppercase">{r.payment_status}</Badge></TableCell>
                  <TableCell className="text-[10px]">{r.created_at?.split("T")[0]}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
};
