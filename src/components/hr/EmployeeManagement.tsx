import React, { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Plus, Search, Edit, Trash2, UserCheck, UserX } from "lucide-react";

interface Employee {
  id: string;
  employee_code: string;
  full_name: string;
  phone: string | null;
  national_id: string | null;
  job_title: string | null;
  department: string | null;
  salary_type: string;
  basic_salary: number;
  commission_percentage: number | null;
  date_employed: string | null;
  status: string;
  assigned_branch: string | null;
  notes: string | null;
}

const emptyForm = {
  full_name: "", phone: "", national_id: "", job_title: "", department: "",
  salary_type: "monthly", basic_salary: "0", commission_percentage: "0",
  date_employed: new Date().toISOString().split("T")[0], assigned_branch: "", notes: "",
};

export const EmployeeManagement: React.FC = () => {
  const { selectedCompany } = useAuth();
  const { toast } = useToast();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);

  const fetchEmployees = async () => {
    if (!selectedCompany?.id) return;
    setLoading(true);
    const { data, error } = await supabase
      .from("employees")
      .select("*")
      .eq("company_id", selectedCompany.id)
      .order("full_name");
    if (!error && data) setEmployees(data as Employee[]);
    setLoading(false);
  };

  useEffect(() => { fetchEmployees(); }, [selectedCompany?.id]);

  const handleSave = async () => {
    if (!selectedCompany?.id || !form.full_name.trim()) {
      toast({ title: "Error", description: "Full name is required", variant: "destructive" });
      return;
    }
    const payload = {
      company_id: selectedCompany.id,
      full_name: form.full_name,
      phone: form.phone || null,
      national_id: form.national_id || null,
      job_title: form.job_title || null,
      department: form.department || null,
      salary_type: form.salary_type,
      basic_salary: parseFloat(form.basic_salary) || 0,
      commission_percentage: parseFloat(form.commission_percentage) || 0,
      date_employed: form.date_employed || null,
      assigned_branch: form.assigned_branch || null,
      notes: form.notes || null,
    };

    let error;
    if (editId) {
      ({ error } = await supabase.from("employees").update(payload).eq("id", editId));
    } else {
      ({ error } = await supabase.from("employees").insert({ ...payload, employee_code: "" }));
    }
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      toast({ title: editId ? "Updated" : "Created", description: `Employee ${editId ? "updated" : "added"} successfully` });
      setShowForm(false); setEditId(null); setForm(emptyForm); fetchEmployees();
    }
  };

  const handleEdit = (emp: Employee) => {
    setEditId(emp.id);
    setForm({
      full_name: emp.full_name, phone: emp.phone || "", national_id: emp.national_id || "",
      job_title: emp.job_title || "", department: emp.department || "", salary_type: emp.salary_type,
      basic_salary: String(emp.basic_salary), commission_percentage: String(emp.commission_percentage || 0),
      date_employed: emp.date_employed || "", assigned_branch: emp.assigned_branch || "", notes: emp.notes || "",
    });
    setShowForm(true);
  };

  const toggleStatus = async (emp: Employee) => {
    const newStatus = emp.status === "active" ? "inactive" : "active";
    await supabase.from("employees").update({ status: newStatus }).eq("id", emp.id);
    fetchEmployees();
    toast({ title: "Status Updated", description: `${emp.full_name} is now ${newStatus}` });
  };

  const handleDelete = async (emp: Employee) => {
    if (!confirm(`Delete ${emp.full_name}? This cannot be undone.`)) return;
    const { error } = await supabase.from("employees").delete().eq("id", emp.id);
    if (error) toast({ title: "Error", description: error.message, variant: "destructive" });
    else { fetchEmployees(); toast({ title: "Deleted", description: `${emp.full_name} removed` }); }
  };

  const filtered = employees.filter(e =>
    e.full_name.toLowerCase().includes(search.toLowerCase()) ||
    e.employee_code.toLowerCase().includes(search.toLowerCase()) ||
    (e.department || "").toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search employees..." value={search} onChange={e => setSearch(e.target.value)} className="pl-8 h-9 text-xs" />
        </div>
        <Button size="sm" onClick={() => { setEditId(null); setForm(emptyForm); setShowForm(true); }} className="text-xs">
          <Plus className="h-3 w-3 mr-1" /> ADD EMPLOYEE
        </Button>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>CODE</TableHead>
                <TableHead>NAME</TableHead>
                <TableHead>POSITION</TableHead>
                <TableHead>DEPARTMENT</TableHead>
                <TableHead>SALARY TYPE</TableHead>
                <TableHead className="text-right">BASIC SALARY</TableHead>
                <TableHead>STATUS</TableHead>
                <TableHead>ACTIONS</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow><TableCell colSpan={8} className="text-center py-8 text-muted-foreground">Loading...</TableCell></TableRow>
              ) : filtered.length === 0 ? (
                <TableRow><TableCell colSpan={8} className="text-center py-8 text-muted-foreground">No employees found</TableCell></TableRow>
              ) : filtered.map(emp => (
                <TableRow key={emp.id}>
                  <TableCell className="font-mono text-[10px]">{emp.employee_code}</TableCell>
                  <TableCell className="font-medium">{emp.full_name}</TableCell>
                  <TableCell>{emp.job_title || "-"}</TableCell>
                  <TableCell>{emp.department || "-"}</TableCell>
                  <TableCell><Badge variant="outline" className="text-[10px] uppercase">{emp.salary_type}</Badge></TableCell>
                  <TableCell className="text-right font-mono">{Number(emp.basic_salary).toLocaleString()}</TableCell>
                  <TableCell>
                    <Badge variant={emp.status === "active" ? "default" : "secondary"} className="text-[10px]">
                      {emp.status.toUpperCase()}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex gap-1">
                      <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => handleEdit(emp)}><Edit className="h-3 w-3" /></Button>
                      <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => toggleStatus(emp)}>
                        {emp.status === "active" ? <UserX className="h-3 w-3" /> : <UserCheck className="h-3 w-3" />}
                      </Button>
                      <Button size="icon" variant="ghost" className="h-6 w-6 text-destructive" onClick={() => handleDelete(emp)}><Trash2 className="h-3 w-3" /></Button>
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
          <DialogHeader><DialogTitle>{editId ? "EDIT EMPLOYEE" : "ADD NEW EMPLOYEE"}</DialogTitle></DialogHeader>
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2">
              <label className="text-[10px] font-semibold uppercase text-muted-foreground">Full Name *</label>
              <Input value={form.full_name} onChange={e => setForm({...form, full_name: e.target.value})} className="h-8 text-xs" />
            </div>
            <div>
              <label className="text-[10px] font-semibold uppercase text-muted-foreground">Phone</label>
              <Input value={form.phone} onChange={e => setForm({...form, phone: e.target.value})} className="h-8 text-xs" />
            </div>
            <div>
              <label className="text-[10px] font-semibold uppercase text-muted-foreground">National ID</label>
              <Input value={form.national_id} onChange={e => setForm({...form, national_id: e.target.value})} className="h-8 text-xs" />
            </div>
            <div>
              <label className="text-[10px] font-semibold uppercase text-muted-foreground">Job Title</label>
              <Input value={form.job_title} onChange={e => setForm({...form, job_title: e.target.value})} className="h-8 text-xs" />
            </div>
            <div>
              <label className="text-[10px] font-semibold uppercase text-muted-foreground">Department</label>
              <Input value={form.department} onChange={e => setForm({...form, department: e.target.value})} className="h-8 text-xs" />
            </div>
            <div>
              <label className="text-[10px] font-semibold uppercase text-muted-foreground">Salary Type</label>
              <Select value={form.salary_type} onValueChange={v => setForm({...form, salary_type: v})}>
                <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="monthly">Monthly</SelectItem>
                  <SelectItem value="daily">Daily</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-[10px] font-semibold uppercase text-muted-foreground">Basic Salary</label>
              <Input type="number" value={form.basic_salary} onChange={e => setForm({...form, basic_salary: e.target.value})} className="h-8 text-xs" />
            </div>
            <div>
              <label className="text-[10px] font-semibold uppercase text-muted-foreground">Date Employed</label>
              <Input type="date" value={form.date_employed} onChange={e => setForm({...form, date_employed: e.target.value})} className="h-8 text-xs" />
            </div>
            <div>
              <label className="text-[10px] font-semibold uppercase text-muted-foreground">Branch</label>
              <Input value={form.assigned_branch} onChange={e => setForm({...form, assigned_branch: e.target.value})} className="h-8 text-xs" />
            </div>
            <div className="col-span-2">
              <label className="text-[10px] font-semibold uppercase text-muted-foreground">Notes</label>
              <Input value={form.notes} onChange={e => setForm({...form, notes: e.target.value})} className="h-8 text-xs" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setShowForm(false)}>Cancel</Button>
            <Button size="sm" onClick={handleSave}>{editId ? "Update" : "Add"} Employee</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
