import React, { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Plus, CheckCircle, DollarSign } from "lucide-react";

interface PayrollRecord {
  id: string;
  employee_id: string;
  employees?: { full_name: string; employee_code: string };
  pay_period_start: string;
  pay_period_end: string;
  basic_salary: number;
  commission_earned: number;
  bonus: number;
  advance_deduction: number;
  other_deductions: number;
  net_salary: number;
  payment_method: string;
  payment_date: string | null;
  payment_status: string;
  notes: string | null;
}

interface Employee {
  id: string;
  full_name: string;
  employee_code: string;
  basic_salary: number;
  commission_percentage: number | null;
}

export const PayrollProcessing: React.FC = () => {
  const { selectedCompany, profile } = useAuth();
  const { toast } = useToast();
  const [records, setRecords] = useState<PayrollRecord[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    employee_id: "", pay_period_start: "", pay_period_end: "",
    basic_salary: "0", commission_earned: "0", bonus: "0",
    advance_deduction: "0", other_deductions: "0", payment_method: "cash", notes: "",
  });

  const fetchData = async () => {
    if (!selectedCompany?.id) return;
    setLoading(true);
    const [payrollRes, empRes] = await Promise.all([
      supabase.from("payroll_records").select("*, employees(full_name, employee_code)")
        .eq("company_id", selectedCompany.id).order("created_at", { ascending: false }),
      supabase.from("employees").select("id, full_name, employee_code, basic_salary, commission_percentage")
        .eq("company_id", selectedCompany.id).eq("status", "active"),
    ]);
    if (payrollRes.data) setRecords(payrollRes.data as any);
    if (empRes.data) setEmployees(empRes.data as Employee[]);
    setLoading(false);
  };

  useEffect(() => { fetchData(); }, [selectedCompany?.id]);

  const calcNet = () => {
    const b = parseFloat(form.basic_salary) || 0;
    const c = parseFloat(form.commission_earned) || 0;
    const bo = parseFloat(form.bonus) || 0;
    const ad = parseFloat(form.advance_deduction) || 0;
    const od = parseFloat(form.other_deductions) || 0;
    return b + c + bo - ad - od;
  };

  const handleEmployeeSelect = (empId: string) => {
    const emp = employees.find(e => e.id === empId);
    setForm({ ...form, employee_id: empId, basic_salary: String(emp?.basic_salary || 0) });
  };

  const handleSave = async () => {
    if (!selectedCompany?.id || !form.employee_id || !form.pay_period_start || !form.pay_period_end) {
      toast({ title: "Error", description: "Employee and pay period required", variant: "destructive" });
      return;
    }
    const { error } = await supabase.from("payroll_records").insert({
      company_id: selectedCompany.id,
      employee_id: form.employee_id,
      pay_period_start: form.pay_period_start,
      pay_period_end: form.pay_period_end,
      basic_salary: parseFloat(form.basic_salary) || 0,
      commission_earned: parseFloat(form.commission_earned) || 0,
      bonus: parseFloat(form.bonus) || 0,
      advance_deduction: parseFloat(form.advance_deduction) || 0,
      other_deductions: parseFloat(form.other_deductions) || 0,
      net_salary: calcNet(),
      payment_method: form.payment_method,
      notes: form.notes || null,
    });
    if (error) toast({ title: "Error", description: error.message, variant: "destructive" });
    else {
      toast({ title: "Success", description: "Payroll record created" });
      setShowForm(false); fetchData();
      setForm({ employee_id: "", pay_period_start: "", pay_period_end: "", basic_salary: "0", commission_earned: "0", bonus: "0", advance_deduction: "0", other_deductions: "0", payment_method: "cash", notes: "" });
    }
  };

  const markPaid = async (id: string) => {
    await supabase.from("payroll_records").update({
      payment_status: "paid", payment_date: new Date().toISOString().split("T")[0], paid_by: profile?.id
    }).eq("id", id);
    fetchData();
    toast({ title: "Marked as Paid" });
  };

  const approvePayroll = async (id: string) => {
    await supabase.from("payroll_records").update({
      payment_status: "approved", approved_by: profile?.id, approved_at: new Date().toISOString()
    }).eq("id", id);
    fetchData();
    toast({ title: "Approved" });
  };

  const statusColor = (s: string) => s === "paid" ? "default" : s === "approved" ? "secondary" : "outline";

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold uppercase">Payroll Processing</h3>
        <Button size="sm" onClick={() => setShowForm(true)} className="text-xs">
          <Plus className="h-3 w-3 mr-1" /> ALLOCATE SALARY
        </Button>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>EMPLOYEE</TableHead>
                <TableHead>PERIOD</TableHead>
                <TableHead className="text-right">BASIC</TableHead>
                <TableHead className="text-right">COMMISSION</TableHead>
                <TableHead className="text-right">BONUS</TableHead>
                <TableHead className="text-right">DEDUCTIONS</TableHead>
                <TableHead className="text-right">NET SALARY</TableHead>
                <TableHead>METHOD</TableHead>
                <TableHead>STATUS</TableHead>
                <TableHead>ACTIONS</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow><TableCell colSpan={10} className="text-center py-8 text-muted-foreground">Loading...</TableCell></TableRow>
              ) : records.length === 0 ? (
                <TableRow><TableCell colSpan={10} className="text-center py-8 text-muted-foreground">No payroll records</TableCell></TableRow>
              ) : records.map(r => (
                <TableRow key={r.id}>
                  <TableCell className="font-medium">{(r as any).employees?.full_name || "-"}</TableCell>
                  <TableCell className="text-[10px]">{r.pay_period_start} → {r.pay_period_end}</TableCell>
                  <TableCell className="text-right font-mono">{Number(r.basic_salary).toLocaleString()}</TableCell>
                  <TableCell className="text-right font-mono">{Number(r.commission_earned).toLocaleString()}</TableCell>
                  <TableCell className="text-right font-mono">{Number(r.bonus).toLocaleString()}</TableCell>
                  <TableCell className="text-right font-mono">{(Number(r.advance_deduction) + Number(r.other_deductions)).toLocaleString()}</TableCell>
                  <TableCell className="text-right font-mono font-semibold">{Number(r.net_salary).toLocaleString()}</TableCell>
                  <TableCell><Badge variant="outline" className="text-[10px]">{r.payment_method}</Badge></TableCell>
                  <TableCell><Badge variant={statusColor(r.payment_status)} className="text-[10px] uppercase">{r.payment_status}</Badge></TableCell>
                  <TableCell>
                    <div className="flex gap-1">
                      {r.payment_status === "pending" && (
                        <Button size="sm" variant="outline" className="text-[10px] h-6" onClick={() => approvePayroll(r.id)}>
                          <CheckCircle className="h-3 w-3 mr-1" /> Approve
                        </Button>
                      )}
                      {r.payment_status === "approved" && (
                        <Button size="sm" variant="default" className="text-[10px] h-6" onClick={() => markPaid(r.id)}>
                          <DollarSign className="h-3 w-3 mr-1" /> Pay
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-auto">
          <DialogHeader><DialogTitle>ALLOCATE SALARY</DialogTitle></DialogHeader>
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2">
              <label className="text-[10px] font-semibold uppercase text-muted-foreground">Employee *</label>
              <Select value={form.employee_id} onValueChange={handleEmployeeSelect}>
                <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Select employee" /></SelectTrigger>
                <SelectContent>
                  {employees.map(e => <SelectItem key={e.id} value={e.id}>{e.employee_code} - {e.full_name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-[10px] font-semibold uppercase text-muted-foreground">Period Start *</label>
              <Input type="date" value={form.pay_period_start} onChange={e => setForm({...form, pay_period_start: e.target.value})} className="h-8 text-xs" />
            </div>
            <div>
              <label className="text-[10px] font-semibold uppercase text-muted-foreground">Period End *</label>
              <Input type="date" value={form.pay_period_end} onChange={e => setForm({...form, pay_period_end: e.target.value})} className="h-8 text-xs" />
            </div>
            <div>
              <label className="text-[10px] font-semibold uppercase text-muted-foreground">Basic Salary</label>
              <Input type="number" value={form.basic_salary} onChange={e => setForm({...form, basic_salary: e.target.value})} className="h-8 text-xs" />
            </div>
            <div>
              <label className="text-[10px] font-semibold uppercase text-muted-foreground">Commission Earned</label>
              <Input type="number" value={form.commission_earned} onChange={e => setForm({...form, commission_earned: e.target.value})} className="h-8 text-xs" />
            </div>
            <div>
              <label className="text-[10px] font-semibold uppercase text-muted-foreground">Bonus</label>
              <Input type="number" value={form.bonus} onChange={e => setForm({...form, bonus: e.target.value})} className="h-8 text-xs" />
            </div>
            <div>
              <label className="text-[10px] font-semibold uppercase text-muted-foreground">Advance Deduction</label>
              <Input type="number" value={form.advance_deduction} onChange={e => setForm({...form, advance_deduction: e.target.value})} className="h-8 text-xs" />
            </div>
            <div>
              <label className="text-[10px] font-semibold uppercase text-muted-foreground">Other Deductions</label>
              <Input type="number" value={form.other_deductions} onChange={e => setForm({...form, other_deductions: e.target.value})} className="h-8 text-xs" />
            </div>
            <div>
              <label className="text-[10px] font-semibold uppercase text-muted-foreground">Payment Method</label>
              <Select value={form.payment_method} onValueChange={v => setForm({...form, payment_method: v})}>
                <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="cash">Cash</SelectItem>
                  <SelectItem value="mpesa">M-Pesa</SelectItem>
                  <SelectItem value="bank_transfer">Bank Transfer</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="col-span-2 bg-muted/50 rounded p-2 text-center">
              <span className="text-[10px] uppercase text-muted-foreground">Net Salary: </span>
              <span className="font-bold text-lg font-mono">{calcNet().toLocaleString()}</span>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setShowForm(false)}>Cancel</Button>
            <Button size="sm" onClick={handleSave}>Create Payroll</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
