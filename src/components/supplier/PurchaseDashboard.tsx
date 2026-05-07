import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Building2, ShoppingCart, CreditCard, AlertTriangle, TrendingUp } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

export const PurchaseDashboard: React.FC = () => {
  const { selectedCompany } = useAuth();
  const [stats, setStats] = useState({ suppliers: 0, purchasesMonth: 0, outstanding: 0, recentPOs: [] as any[], recentGRNs: [] as any[] });

  useEffect(() => {
    if (selectedCompany?.id) loadStats();
  }, [selectedCompany]);

  const loadStats = async () => {
    const companyId = selectedCompany!.id;
    const startOfMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString();

    const [suppliersRes, posRes, recentPOsRes] = await Promise.all([
      supabase.from('suppliers').select('id', { count: 'exact', head: true }).eq('company_id', companyId).eq('is_active', true),
      supabase.from('purchase_orders').select('total_amount').eq('company_id', companyId).gte('order_date', startOfMonth),
      supabase.from('purchase_orders').select('*, supplier:suppliers(name)').eq('company_id', companyId).order('order_date', { ascending: false }).limit(5),
    ]);

    const totalPurchases = (posRes.data || []).reduce((s, p) => s + (p.total_amount || 0), 0);

    // Outstanding from accounts_payable (GRN-based invoices)
    const { data: apData } = await supabase
      .from('accounts_payable')
      .select('original_amount, paid_amount, status')
      .eq('company_id', companyId)
      .neq('status', 'paid');
    const outstanding = (apData || []).reduce((s, ap) => s + (Number(ap.original_amount) - Number(ap.paid_amount || 0)), 0);

    setStats({
      suppliers: suppliersRes.count || 0,
      purchasesMonth: totalPurchases,
      outstanding,
      recentPOs: recentPOsRes.data || [],
      recentGRNs: [],
    });
  };

  return (
    <div className="space-y-3">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Card>
          <CardContent className="p-3 flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary/10"><Building2 className="h-5 w-5 text-primary" /></div>
            <div><p className="text-[10px] uppercase text-muted-foreground">Total Suppliers</p><p className="text-xl font-bold">{stats.suppliers}</p></div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3 flex items-center gap-3">
            <div className="p-2 rounded-lg bg-green-500/10"><ShoppingCart className="h-5 w-5 text-green-600" /></div>
            <div><p className="text-[10px] uppercase text-muted-foreground">Purchases This Month</p><p className="text-xl font-bold">{stats.purchasesMonth.toLocaleString()}</p></div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3 flex items-center gap-3">
            <div className="p-2 rounded-lg bg-destructive/10"><AlertTriangle className="h-5 w-5 text-destructive" /></div>
            <div><p className="text-[10px] uppercase text-muted-foreground">Outstanding Payments</p><p className="text-xl font-bold text-destructive">{stats.outstanding.toLocaleString()}</p></div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3 flex items-center gap-3">
            <div className="p-2 rounded-lg bg-blue-500/10"><TrendingUp className="h-5 w-5 text-blue-600" /></div>
            <div><p className="text-[10px] uppercase text-muted-foreground">Recent Orders</p><p className="text-xl font-bold">{stats.recentPOs.length}</p></div>
          </CardContent>
        </Card>
      </div>

      {/* Recent POs */}
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm uppercase">Recent Purchase Orders</CardTitle></CardHeader>
        <CardContent className="p-0">
          <ScrollArea className="max-h-[40vh]">
            <Table>
              <TableHeader className="sticky top-0 bg-background z-10">
                <TableRow>
                  <TableHead>PO #</TableHead><TableHead>SUPPLIER</TableHead><TableHead>DATE</TableHead>
                  <TableHead className="text-right">AMOUNT</TableHead><TableHead>STATUS</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {stats.recentPOs.length === 0 ? (
                  <TableRow><TableCell colSpan={5} className="text-center text-xs text-muted-foreground py-6">No recent orders</TableCell></TableRow>
                ) : stats.recentPOs.map((po: any) => (
                  <TableRow key={po.id}>
                    <TableCell className="text-xs font-mono">{po.order_number}</TableCell>
                    <TableCell className="text-xs">{po.supplier?.name || '-'}</TableCell>
                    <TableCell className="text-xs">{new Date(po.order_date).toLocaleDateString()}</TableCell>
                    <TableCell className="text-xs text-right font-medium">{(po.total_amount || 0).toLocaleString()}</TableCell>
                    <TableCell><Badge variant={po.status === 'received' ? 'default' : 'secondary'} className="text-[9px] uppercase">{po.status}</Badge></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </ScrollArea>
        </CardContent>
      </Card>
    </div>
  );
};
