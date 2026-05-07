import React, { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Plus, Clock } from "lucide-react";

export const AttendanceTracking: React.FC = () => {
  const { selectedCompany } = useAuth();
  const { toast } = useToast();
  const [records, setRecords] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ employee_id: "", date: new Date().toISOString().split("T")[0], time_in: "", time_out: "", overtime_hours: "0" });

  const fetchData = async () => {
    if (!selectedCompany?.id) return;
    setLoading(true);
    const [attRes, empRes] = await Promise.all([
      supabase.from("attendance_records").select("*, employees(full_name, employee_code)")
        .eq("company_id", selectedCompany.id).order("date", { ascending: false }).limit(100),
      supabase.from("employees").select("id, full_name, employee_code")
        .eq("company_id", selectedCompany.id).eq("status", "active"),
    ]);
    if (attRes.data) setRecords(attRes.data);
    if (empRes.data) setEmployees(empRes.data);
    setLoading(false);
  };

  useEffect(() => { fetchData(); }, [selectedCompany?.id]);

  const handleSave = async () => {
    if (!selectedCompany?.id || !form.employee_id || !form.date) {
      toast({ title: "Error", description: "Employee and date required", variant: "destructive" });
      return;
    }
    let hoursWorked = 0;
    if (form.time_in && form.time_out) {
      const tin = new Date(`${form.date}T${form.time_in}`);
      const tout = new Date(`${form.date}T${form.time_out}`);
      hoursWorked = Math.max(0, (tout.getTime() - tin.getTime()) / 3600000);
    }
    const { error } = await supabase.from("attendance_records").insert({
      company_id: selectedCompany.id,
      employee_id: form.employee_id,
      date: form.date,
      time_in: form.time_in ? `${form.date}T${form.time_in}:00` : null,
      time_out: form.time_out ? `${form.date}T${form.time_out}:00` : null,
      hours_worked: Math.round(hoursWorked * 100) / 100,
      overtime_hours: parseFloat(form.overtime_hours) || 0,
    });
    if (error) toast({ title: "Error", description: error.message, variant: "destructive" });
    else {
      toast({ title: "Recorded", description: "Attendance saved" });
      setShowForm(false); fetchData();
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold uppercase flex items-center gap-1"><Clock className="h-4 w-4" /> Attendance Tracking</h3>
        <Button size="sm" onClick={() => setShowForm(true)} className="text-xs"><Plus className="h-3 w-3 mr-1" /> RECORD</Button>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>EMPLOYEE</TableHead>
                <TableHead>DATE</TableHead>
                <TableHead>TIME IN</TableHead>
                <TableHead>TIME OUT</TableHead>
                <TableHead className="text-right">HOURS</TableHead>
                <TableHead className="text-right">OVERTIME</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow><TableCell colSpan={6} className="text-center py-8 text-muted-foreground">Loading...</TableCell></TableRow>
              ) : records.length === 0 ? (
                <TableRow><TableCell colSpan={6} className="text-center py-8 text-muted-foreground">No records</TableCell></TableRow>
              ) : records.map(r => (
                <TableRow key={r.id}>
                  <TableCell className="font-medium">{r.employees?.full_name || "-"}</TableCell>
                  <TableCell>{r.date}</TableCell>
                  <TableCell>{r.time_in ? new Date(r.time_in).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "-"}</TableCell>
                  <TableCell>{r.time_out ? new Date(r.time_out).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "-"}</TableCell>
                  <TableCell className="text-right font-mono">{Number(r.hours_worked).toFixed(1)}</TableCell>
                  <TableCell className="text-right font-mono">{Number(r.overtime_hours).toFixed(1)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>RECORD ATTENDANCE</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div>
              <label className="text-[10px] font-semibold uppercase text-muted-foreground">Employee *</label>
              <Select value={form.employee_id} onValueChange={v => setForm({...form, employee_id: v})}>
                <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Select" /></SelectTrigger>
                <SelectContent>{employees.map(e => <SelectItem key={e.id} value={e.id}>{e.full_name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-[10px] font-semibold uppercase text-muted-foreground">Date</label>
              <Input type="date" value={form.date} onChange={e => setForm({...form, date: e.target.value})} className="h-8 text-xs" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] font-semibold uppercase text-muted-foreground">Time In</label>
                <Input type="time" value={form.time_in} onChange={e => setForm({...form, time_in: e.target.value})} className="h-8 text-xs" />
              </div>
              <div>
                <label className="text-[10px] font-semibold uppercase text-muted-foreground">Time Out</label>
                <Input type="time" value={form.time_out} onChange={e => setForm({...form, time_out: e.target.value})} className="h-8 text-xs" />
              </div>
            </div>
            <div>
              <label className="text-[10px] font-semibold uppercase text-muted-foreground">Overtime Hours</label>
              <Input type="number" value={form.overtime_hours} onChange={e => setForm({...form, overtime_hours: e.target.value})} className="h-8 text-xs" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setShowForm(false)}>Cancel</Button>
            <Button size="sm" onClick={handleSave}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
