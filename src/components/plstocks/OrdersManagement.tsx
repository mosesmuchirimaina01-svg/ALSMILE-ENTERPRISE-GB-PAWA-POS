import React, { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Search, ClipboardList, Eye, Printer, CheckCircle, Plus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { format } from "date-fns";
import { CreateNewOrder } from "./CreateNewOrder";

interface OrderRecord {
  id: string;
  order_number: string;
  supplier_name: string | null;
  order_date: string;
  total_amount: number;
  status: string;
  items_count: number;
  created_at: string;
}

interface OrderItem {
  id: string;
  product_name: string;
  product_code: string;
  quantity: number;
  unit_price: number;
  total_price: number;
}

export const OrdersManagement: React.FC = () => {
  const { toast } = useToast();
  const { selectedCompany } = useAuth();
  const [showCreateOrder, setShowCreateOrder] = useState(false);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [viewOrder, setViewOrder] = useState<OrderRecord | null>(null);
  const [orderItems, setOrderItems] = useState<OrderItem[]>([]);
  const [loadingItems, setLoadingItems] = useState(false);

  useEffect(() => {
    if (selectedCompany?.id) fetchOrders();
  }, [selectedCompany]);

  const fetchOrders = async () => {
    if (!selectedCompany?.id) return;
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('purchase_orders')
        .select(`id, order_number, order_date, total_amount, status, created_at, supplier:suppliers(name)`)
        .eq('company_id', selectedCompany.id)
        .order('created_at', { ascending: false })
        .limit(300);

      if (error) throw error;

      const { data: invoiceOrders, error: invErr } = await supabase
        .from('invoices')
        .select(`id, invoice_number, invoice_date, total_amount, status, created_at, supplier:suppliers(name)`)
        .eq('company_id', selectedCompany.id)
        .or('invoice_number.like.PO%,invoice_number.like.SO%')
        .order('created_at', { ascending: false });

      if (invErr) throw invErr;

      const poRecords: OrderRecord[] = (data || []).map((o: any) => ({
        id: o.id, order_number: o.order_number, supplier_name: o.supplier?.name || null,
        order_date: o.order_date, total_amount: o.total_amount || 0, status: o.status || 'pending',
        items_count: 0, created_at: o.created_at,
      }));

      const invoiceRecords: OrderRecord[] = (invoiceOrders || []).map((o: any) => ({
        id: o.id, order_number: o.invoice_number, supplier_name: o.supplier?.name || null,
        order_date: o.invoice_date, total_amount: o.total_amount || 0, status: o.status || 'pending',
        items_count: 0, created_at: o.created_at,
      }));

      const combined = [...poRecords, ...invoiceRecords].sort(
        (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
      const seen = new Set<string>();
      setOrders(combined.filter(o => {
        if (seen.has(o.order_number)) return false;
        seen.add(o.order_number);
        return true;
      }));
    } catch (error) {
      toast({ title: "ERROR", description: "Failed to fetch orders", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const handleViewOrder = async (order: OrderRecord) => {
    setViewOrder(order);
    setLoadingItems(true);
    try {
      const { data: invItems } = await supabase
        .from('invoice_items')
        .select(`id, quantity, unit_price, total_price, product:products(name, code)`)
        .eq('invoice_id', order.id);

      if (invItems && invItems.length > 0) {
        setOrderItems(invItems.map((i: any) => ({
          id: i.id, product_name: i.product?.name || 'N/A', product_code: i.product?.code || 'N/A',
          quantity: i.quantity, unit_price: i.unit_price, total_price: i.total_price,
        })));
      } else {
        const { data: oItems } = await supabase
          .from('order_items')
          .select(`id, quantity, unit_price, total_price, product:products(name, code)`)
          .eq('order_id', order.id);
        setOrderItems((oItems || []).map((i: any) => ({
          id: i.id, product_name: i.product?.name || 'N/A', product_code: i.product?.code || 'N/A',
          quantity: i.quantity, unit_price: i.unit_price, total_price: i.total_price,
        })));
      }
    } catch { setOrderItems([]); }
    finally { setLoadingItems(false); }
  };

  const handleApprove = async (order: OrderRecord) => {
    try {
      const { error: poErr } = await supabase.from('purchase_orders').update({ status: 'approved' }).eq('id', order.id);
      if (poErr) {
        await supabase.from('invoices').update({ status: 'processed' }).eq('id', order.id);
      }
      toast({ title: "SUCCESS", description: `Order ${order.order_number} approved` });
      fetchOrders();
    } catch (error: any) {
      toast({ title: "ERROR", description: error.message, variant: "destructive" });
    }
  };

  const handlePrint = (order: OrderRecord) => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;
    const companyData = selectedCompany as any;
    const html = `<!DOCTYPE html><html><head><title>${order.order_number}</title>
      <style>@page{margin:10mm}body{font-family:Arial,sans-serif;font-size:12px}.header{text-align:center;border-bottom:2px solid #000;padding-bottom:10px;margin-bottom:15px}.company-name{font-size:18px;font-weight:bold}table{width:100%;border-collapse:collapse;margin:10px 0}th,td{border:1px solid #ddd;padding:6px;font-size:11px}th{background:#f5f5f5}.text-right{text-align:right}</style>
      </head><body>
      <div class="header"><div class="company-name">${companyData?.name || 'COMPANY'}</div><div style="font-size:14px;font-weight:bold;margin-top:8px">${order.order_number?.startsWith('SO') ? 'SALES ORDER' : 'PURCHASE ORDER'}</div></div>
      <p><b>Order No:</b> ${order.order_number} | <b>Date:</b> ${format(new Date(order.order_date), 'dd MMM yyyy')} | <b>Supplier:</b> ${order.supplier_name || 'N/A'} | <b>Status:</b> ${order.status.toUpperCase()}</p>
      <p><b>Total:</b> KES ${order.total_amount.toLocaleString()}</p>
      <script>window.onload=function(){window.print();}</script></body></html>`;
    printWindow.document.write(html);
    printWindow.document.close();
  };

  const filtered = orders.filter(o => {
    const matchesSearch = o.order_number.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (o.supplier_name || '').toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = filterStatus === 'all' || o.status === filterStatus;
    return matchesSearch && matchesStatus;
  });

  // If creating a new order, show the workspace-style view
  if (showCreateOrder) {
    return (
      <CreateNewOrder 
        onOrderCreated={() => { fetchOrders(); setShowCreateOrder(false); }} 
        onBack={() => setShowCreateOrder(false)} 
      />
    );
  }

  return (
    <div className="h-full flex flex-col">
      <div className="h-full flex flex-col gap-3 p-2">
        <div className="flex items-center justify-between shrink-0">
          <h3 className="text-sm font-bold uppercase flex items-center gap-2">
            <ClipboardList className="h-4 w-4" /> ORDERS
          </h3>
          <div className="flex items-center gap-2">
            <Button size="sm" onClick={() => setShowCreateOrder(true)} className="h-8 text-xs uppercase">
              <Plus className="h-3 w-3 mr-1" /> CREATE NEW ORDER
            </Button>
            <Select value={filterStatus} onValueChange={setFilterStatus}>
              <SelectTrigger className="w-32 h-8 text-xs uppercase"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">ALL STATUS</SelectItem>
                <SelectItem value="pending">PENDING</SelectItem>
                <SelectItem value="approved">APPROVED</SelectItem>
                <SelectItem value="processed">PROCESSED</SelectItem>
              </SelectContent>
            </Select>
            <div className="relative">
              <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <Input placeholder="SEARCH..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="w-48 h-8 text-xs uppercase pl-7" />
            </div>
          </div>
        </div>

        <Card className="flex-1 flex flex-col overflow-hidden">
          <CardContent className="flex-1 overflow-hidden p-0">
            {loading ? (
              <div className="text-center py-8 text-xs uppercase">LOADING ORDERS...</div>
            ) : filtered.length === 0 ? (
              <div className="text-center py-8 text-xs text-muted-foreground uppercase">
                ⚠ No orders found. Create a new order to get started.
              </div>
            ) : (
              <ScrollArea className="h-full">
                <Table>
                  <TableHeader className="sticky top-0 bg-background z-10">
                    <TableRow>
                      <TableHead className="text-[10px] uppercase">ORDER NO.</TableHead>
                      <TableHead className="text-[10px] uppercase">SUPPLIER</TableHead>
                      <TableHead className="text-[10px] uppercase">DATE</TableHead>
                      <TableHead className="text-[10px] text-right uppercase">TOTAL</TableHead>
                      <TableHead className="text-[10px] uppercase">STATUS</TableHead>
                      <TableHead className="text-[10px] uppercase">ACTIONS</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filtered.map(o => (
                      <TableRow key={o.id}>
                        <TableCell className="text-[10px] font-mono font-medium">{o.order_number}</TableCell>
                        <TableCell className="text-[10px]">{o.supplier_name || '-'}</TableCell>
                        <TableCell className="text-[10px]">{format(new Date(o.order_date), 'dd/MM/yy')}</TableCell>
                        <TableCell className="text-[10px] text-right font-bold">KES {o.total_amount.toLocaleString()}</TableCell>
                        <TableCell>
                          <Badge variant={o.status === 'processed' || o.status === 'approved' ? 'default' : 'secondary'} className="text-[9px] uppercase">
                            {o.status}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="flex gap-1">
                            <Button variant="outline" size="sm" className="h-6 text-[10px]" onClick={() => handleViewOrder(o)}><Eye className="h-3 w-3" /></Button>
                            {o.status === 'pending' && (
                              <Button variant="outline" size="sm" className="h-6 text-[10px]" onClick={() => handleApprove(o)}><CheckCircle className="h-3 w-3" /></Button>
                            )}
                            <Button variant="outline" size="sm" className="h-6 text-[10px]" onClick={() => handlePrint(o)}><Printer className="h-3 w-3" /></Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </ScrollArea>
            )}
          </CardContent>
        </Card>
      </div>

      {/* View Order Dialog */}
      <Dialog open={!!viewOrder} onOpenChange={(open) => !open && setViewOrder(null)}>
        <DialogContent className="sm:max-w-[600px]">
          <DialogHeader>
            <DialogTitle className="uppercase text-sm">ORDER DETAILS - {viewOrder?.order_number}</DialogTitle>
          </DialogHeader>
          {loadingItems ? (
            <div className="text-center py-4 text-xs">LOADING...</div>
          ) : orderItems.length === 0 ? (
            <div className="text-center py-4 text-xs text-muted-foreground">NO ITEMS FOUND</div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-[10px]">CODE</TableHead>
                  <TableHead className="text-[10px]">PRODUCT</TableHead>
                  <TableHead className="text-[10px] text-right">QTY</TableHead>
                  <TableHead className="text-[10px] text-right">UNIT PRICE</TableHead>
                  <TableHead className="text-[10px] text-right">TOTAL</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {orderItems.map(i => (
                  <TableRow key={i.id}>
                    <TableCell className="text-[10px] font-mono">{i.product_code}</TableCell>
                    <TableCell className="text-[10px]">{i.product_name}</TableCell>
                    <TableCell className="text-[10px] text-right">{i.quantity}</TableCell>
                    <TableCell className="text-[10px] text-right">KES {i.unit_price.toLocaleString()}</TableCell>
                    <TableCell className="text-[10px] text-right font-bold">KES {i.total_price.toLocaleString()}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};
