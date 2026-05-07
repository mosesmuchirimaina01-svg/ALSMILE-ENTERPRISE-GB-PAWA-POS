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
import { Plus } from "lucide-react";

interface Advance {
  id: string;
  employee_id: string;
  employees?: { full_name: string; employee_code: string };
  amount: number;
  date_issued: string;
  reason: string | null;
  repayment_plan: string | null;
  remaining_balance: number;
  status: string;
}

export const EmployeeAdvances: React.FC = () => {
  const { selectedCompany, profile } = useAuth();
  const { toast } = useToast();
  const [advances, setAdvances] = useState<Advance[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ employee_id: "", amount: "", reason: "", repayment_plan: "" });

  const fetchData = async () => {
    if (!selectedCompany?.id) return;
    setLoading(true);
    const [advRes, empRes] = await Promise.all([
      supabase.from("employee_advances").select("*, employees(full_name, employee_code)")
        .eq("company_id", selectedCompany.id).order("date_issued", { ascending: false }),
      supabase.from("employees").select("id, full_name, employee_code")
        .eq("company_id", selectedCompany.id).eq("status", "active"),
    ]);
    if (advRes.data) setAdvances(advRes.data as any);
    if (empRes.data) setEmployees(empRes.data);
    setLoading(false);
  };

  useEffect(() => { fetchData(); }, [selectedCompany?.id]);

  const handleSave = async () => {
    if (!selectedCompany?.id || !form.employee_id || !form.amount) {
      toast({ title: "Error", description: "Employee and amount required", variant: "destructive" });
      return;
    }
    const amt = parseFloat(form.amount) || 0;
    const { error } = await supabase.from("employee_advances").insert({
      company_id: selectedCompany.id,
      employee_id: form.employee_id,
      amount: amt,
      remaining_balance: amt,
      reason: form.reason || null,
      repayment_plan: form.repayment_plan || null,
      created_by: profile?.id,
    });
    if (error) toast({ title: "Error", description: error.message, variant: "destructive" });
    else {
      toast({ title: "Success", description: "Advance issued" });
      setShowForm(false); fetchData();
      setForm({ employee_id: "", amount: "", reason: "", repayment_plan: "" });
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold uppercase">Employee Advances / Loans</h3>
        <Button size="sm" onClick={() => setShowForm(true)} className="text-xs"><Plus className="h-3 w-3 mr-1" /> ISSUE ADVANCE</Button>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>EMPLOYEE</TableHead>
                <TableHead className="text-right">AMOUNT</TableHead>
                <TableHead>DATE ISSUED</TableHead>
                <TableHead>REASON</TableHead>
                <TableHead>REPAYMENT PLAN</TableHead>
                <TableHead className="text-right">REMAINING</TableHead>
                <TableHead>STATUS</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow><TableCell colSpan={7} className="text-center py-8 text-muted-foreground">Loading...</TableCell></TableRow>
              ) : advances.length === 0 ? (
                <TableRow><TableCell colSpan={7} className="text-center py-8 text-muted-foreground">No advances</TableCell></TableRow>
              ) : advances.map(a => (
                <TableRow key={a.id}>
                  <TableCell className="font-medium">{(a as any).employees?.full_name || "-"}</TableCell>
                  <TableCell className="text-right font-mono">{Number(a.amount).toLocaleString()}</TableCell>
                  <TableCell>{a.date_issued}</TableCell>
                  <TableCell>{a.reason || "-"}</TableCell>
                  <TableCell>{a.repayment_plan || "-"}</TableCell>
                  <TableCell className="text-right font-mono">{Number(a.remaining_balance).toLocaleString()}</TableCell>
                  <TableCell><Badge variant={a.status === "repaid" ? "default" : "outline"} className="text-[10px] uppercase">{a.status}</Badge></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>ISSUE ADVANCE</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div>
              <label className="text-[10px] font-semibold uppercase text-muted-foreground">Employee *</label>
              <Select value={form.employee_id} onValueChange={v => setForm({...form, employee_id: v})}>
                <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Select employee" /></SelectTrigger>
                <SelectContent>
                  {employees.map(e => <SelectItem key={e.id} value={e.id}>{e.employee_code} - {e.full_name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-[10px] font-semibold uppercase text-muted-foreground">Amount *</label>
              <Input type="number" value={form.amount} onChange={e => setForm({...form, amount: e.target.value})} className="h-8 text-xs" />
            </div>
            <div>
              <label className="text-[10px] font-semibold uppercase text-muted-foreground">Reason</label>
              <Input value={form.reason} onChange={e => setForm({...form, reason: e.target.value})} className="h-8 text-xs" />
            </div>
            <div>
              <label className="text-[10px] font-semibold uppercase text-muted-foreground">Repayment Plan</label>
              <Input value={form.repayment_plan} onChange={e => setForm({...form, repayment_plan: e.target.value})} className="h-8 text-xs" placeholder="e.g., 3 months @ 5,000/month" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setShowForm(false)}>Cancel</Button>
            <Button size="sm" onClick={handleSave}>Issue Advance</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
