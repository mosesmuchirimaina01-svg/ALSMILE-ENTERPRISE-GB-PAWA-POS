import React, { useState, useEffect, useRef } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { ShoppingCart, Eye, Plus, Check, X, Printer } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { CreateOrderDialog } from "@/components/admin/CreateOrderDialog";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

interface Order {
  id: string;
  order_number: string;
  supplier_name: string;
  order_date: string;
  expected_delivery: string;
  total_amount: number;
  status: string;
}

interface OrderItem {
  id: string;
  product_name: string;
  quantity: number;
  unit_price: number;
  total_price: number;
}

export const OrderManagement = () => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [showCreateOrder, setShowCreateOrder] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [orderItems, setOrderItems] = useState<OrderItem[]>([]);
  const [showViewDialog, setShowViewDialog] = useState(false);
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();
  const { selectedCompany } = useAuth();
  const printRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (selectedCompany?.id) {
      fetchOrders();
    }
  }, [selectedCompany]);

  const fetchOrders = async () => {
    if (!selectedCompany?.id) {
      setOrders([]);
      return;
    }

    try {
      const { data, error } = await supabase
        .from('purchase_orders')
        .select(`
          id,
          order_number,
          order_date,
          expected_delivery,
          total_amount,
          status,
          suppliers (name)
        `)
        .eq('company_id', selectedCompany.id)
        .order('created_at', { ascending: false });

      if (error) throw error;

      const transformedOrders = data?.map(order => ({
        id: order.id,
        order_number: order.order_number,
        supplier_name: order.suppliers?.name || 'N/A',
        order_date: order.order_date,
        expected_delivery: order.expected_delivery || '',
        total_amount: Number(order.total_amount),
        status: order.status
      })) || [];

      setOrders(transformedOrders);
    } catch (error) {
      console.error('Error fetching orders:', error);
      toast({
        title: "ERROR",
        description: "Failed to load orders",
        variant: "destructive",
      });
    }
  };

  const fetchOrderItems = async (orderId: string) => {
    try {
      const { data, error } = await supabase
        .from('order_items')
        .select(`
          id,
          quantity,
          unit_price,
          total_price,
          products(name)
        `)
        .eq('order_id', orderId);

      if (error) throw error;

      const items = data?.map(item => ({
        id: item.id,
        product_name: item.products?.name || 'Unknown',
        quantity: item.quantity,
        unit_price: Number(item.unit_price),
        total_price: Number(item.total_price)
      })) || [];

      setOrderItems(items);
    } catch (error) {
      console.error('Error fetching order items:', error);
    }
  };

  const getStatusBadge = (status: string) => {
    const variants = {
      pending: "secondary",
      approved: "default",
      ordered: "outline",
      received: "default",
      cancelled: "destructive",
      rejected: "destructive"
    } as const;
    
    return <Badge variant={variants[status as keyof typeof variants] || "secondary"} className="uppercase">{status}</Badge>;
  };

  const handleViewOrder = async (order: Order) => {
    setSelectedOrder(order);
    await fetchOrderItems(order.id);
    setShowViewDialog(true);
  };

  const handleApproveOrder = async (order: Order) => {
    setLoading(true);
    try {
      const { error } = await supabase
        .from('purchase_orders')
        .update({ status: 'approved' })
        .eq('id', order.id);

      if (error) throw error;

      toast({
        title: "SUCCESS",
        description: `Order ${order.order_number} has been approved`,
      });
      fetchOrders();
    } catch (error) {
      console.error('Error approving order:', error);
      toast({
        title: "ERROR",
        description: "Failed to approve order",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleRejectOrder = async (order: Order) => {
    setLoading(true);
    try {
      const { error } = await supabase
        .from('purchase_orders')
        .update({ status: 'rejected' })
        .eq('id', order.id);

      if (error) throw error;

      toast({
        title: "SUCCESS",
        description: `Order ${order.order_number} has been rejected`,
      });
      fetchOrders();
    } catch (error) {
      console.error('Error rejecting order:', error);
      toast({
        title: "ERROR",
        description: "Failed to reject order",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  // Print ONLY the order document, NOT the entire page
  const handlePrintOrder = (order: Order) => {
    const printWindow = window.open('', '', 'width=800,height=600');
    if (!printWindow) return;

    const printContent = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>PURCHASE ORDER - ${order.order_number}</title>
          <style>
            * { margin: 0; padding: 0; box-sizing: border-box; }
            body { 
              font-family: Arial, sans-serif; 
              padding: 20px;
              font-size: 12px;
            }
            .header { text-align: center; margin-bottom: 20px; border-bottom: 2px solid #000; padding-bottom: 10px; }
            .header h1 { font-size: 18px; margin-bottom: 5px; }
            .header p { font-size: 14px; color: #666; }
            .order-info { display: flex; justify-content: space-between; margin-bottom: 20px; }
            .order-info div { width: 48%; }
            .order-info label { font-weight: bold; display: block; margin-bottom: 2px; }
            .order-info span { display: block; margin-bottom: 8px; }
            table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
            th, td { border: 1px solid #000; padding: 8px; text-align: left; }
            th { background-color: #f0f0f0; font-weight: bold; }
            .total-row { font-weight: bold; background-color: #f0f0f0; }
            .footer { margin-top: 30px; text-align: center; font-size: 10px; color: #666; }
            @media print {
              body { print-color-adjust: exact; -webkit-print-color-adjust: exact; }
            }
          </style>
        </head>
        <body>
          <div class="header">
            <h1>PURCHASE ORDER</h1>
            <p>${selectedCompany?.name || 'GB PAWA POS'}</p>
          </div>
          
          <div class="order-info">
            <div>
              <label>ORDER NUMBER:</label>
              <span>${order.order_number}</span>
              <label>ORDER DATE:</label>
              <span>${new Date(order.order_date).toLocaleDateString()}</span>
              <label>EXPECTED DELIVERY:</label>
              <span>${order.expected_delivery ? new Date(order.expected_delivery).toLocaleDateString() : 'N/A'}</span>
            </div>
            <div>
              <label>SUPPLIER:</label>
              <span>${order.supplier_name}</span>
              <label>STATUS:</label>
              <span>${order.status.toUpperCase()}</span>
            </div>
          </div>

          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>PRODUCT</th>
                <th>QUANTITY</th>
                <th>UNIT PRICE</th>
                <th>TOTAL</th>
              </tr>
            </thead>
            <tbody>
              ${orderItems.map((item, index) => `
                <tr>
                  <td>${index + 1}</td>
                  <td>${item.product_name}</td>
                  <td>${item.quantity}</td>
                  <td>KES ${item.unit_price.toFixed(2)}</td>
                  <td>KES ${item.total_price.toFixed(2)}</td>
                </tr>
              `).join('')}
              <tr class="total-row">
                <td colspan="4" style="text-align: right;">TOTAL AMOUNT:</td>
                <td>KES ${order.total_amount.toFixed(2)}</td>
              </tr>
            </tbody>
          </table>

          <div style="margin-top: 40px;">
            <div style="display: flex; justify-content: space-between;">
              <div>
                <p>____________________________</p>
                <p>AUTHORIZED BY</p>
              </div>
              <div>
                <p>____________________________</p>
                <p>DATE</p>
              </div>
            </div>
          </div>

          <div class="footer">
            <p>PRINTED ON: ${new Date().toLocaleString()}</p>
            <p>GB PAWA POS SYSTEM</p>
          </div>
        </body>
      </html>
    `;

    printWindow.document.write(printContent);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
      printWindow.close();
    }, 250);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold flex items-center gap-2 uppercase">
          <ShoppingCart className="h-6 w-6" />
          ORDER MANAGEMENT
        </h2>
        <Button onClick={() => setShowCreateOrder(true)} className="uppercase font-semibold">
          <Plus className="h-4 w-4 mr-2" />
          CREATE ORDER
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium uppercase">TOTAL ORDERS</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{orders.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium uppercase">PENDING</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-orange-600">
              {orders.filter(o => o.status === 'pending').length}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium uppercase">APPROVED</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              {orders.filter(o => o.status === 'approved').length}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium uppercase">TOTAL VALUE</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              KES {orders.reduce((sum, o) => sum + o.total_amount, 0).toFixed(2)}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="uppercase font-semibold">PURCHASE ORDERS</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-auto max-h-96">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="uppercase font-semibold">ORDER #</TableHead>
                  <TableHead className="uppercase font-semibold">SUPPLIER</TableHead>
                  <TableHead className="uppercase font-semibold">ORDER DATE</TableHead>
                  <TableHead className="uppercase font-semibold">EXPECTED DELIVERY</TableHead>
                  <TableHead className="uppercase font-semibold">TOTAL AMOUNT</TableHead>
                  <TableHead className="uppercase font-semibold">STATUS</TableHead>
                  <TableHead className="uppercase font-semibold">ACTIONS</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {orders.map((order) => (
                  <TableRow key={order.id}>
                    <TableCell className="font-mono">{order.order_number}</TableCell>
                    <TableCell>{order.supplier_name}</TableCell>
                    <TableCell>{new Date(order.order_date).toLocaleDateString()}</TableCell>
                    <TableCell>{order.expected_delivery ? new Date(order.expected_delivery).toLocaleDateString() : 'N/A'}</TableCell>
                    <TableCell>KES {order.total_amount.toFixed(2)}</TableCell>
                    <TableCell>{getStatusBadge(order.status)}</TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        <Button size="sm" variant="outline" onClick={() => handleViewOrder(order)} title="VIEW">
                          <Eye className="h-4 w-4" />
                        </Button>
                        {order.status === 'pending' && (
                          <>
                            <Button size="sm" variant="default" onClick={() => handleApproveOrder(order)} disabled={loading} title="APPROVE" className="bg-green-600 hover:bg-green-700">
                              <Check className="h-4 w-4" />
                            </Button>
                            <Button size="sm" variant="destructive" onClick={() => handleRejectOrder(order)} disabled={loading} title="REJECT">
                              <X className="h-4 w-4" />
                            </Button>
                          </>
                        )}
                        <Button size="sm" variant="outline" onClick={() => { handleViewOrder(order).then(() => handlePrintOrder(order)); }} title="PRINT">
                          <Printer className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                {orders.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center text-muted-foreground py-8 uppercase">
                      NO ORDERS FOUND
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* View Order Dialog */}
      <Dialog open={showViewDialog} onOpenChange={setShowViewDialog}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="uppercase font-semibold">ORDER DETAILS - {selectedOrder?.order_number}</DialogTitle>
          </DialogHeader>
          {selectedOrder && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-medium text-muted-foreground uppercase">SUPPLIER</label>
                  <p className="text-sm font-medium">{selectedOrder.supplier_name}</p>
                </div>
                <div>
                  <label className="text-xs font-medium text-muted-foreground uppercase">STATUS</label>
                  <div>{getStatusBadge(selectedOrder.status)}</div>
                </div>
                <div>
                  <label className="text-xs font-medium text-muted-foreground uppercase">ORDER DATE</label>
                  <p className="text-sm">{new Date(selectedOrder.order_date).toLocaleDateString()}</p>
                </div>
                <div>
                  <label className="text-xs font-medium text-muted-foreground uppercase">EXPECTED DELIVERY</label>
                  <p className="text-sm">{selectedOrder.expected_delivery ? new Date(selectedOrder.expected_delivery).toLocaleDateString() : 'N/A'}</p>
                </div>
              </div>

              <div>
                <label className="text-xs font-medium text-muted-foreground uppercase">ORDER ITEMS</label>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="uppercase text-xs">PRODUCT</TableHead>
                      <TableHead className="uppercase text-xs">QUANTITY</TableHead>
                      <TableHead className="uppercase text-xs">UNIT PRICE</TableHead>
                      <TableHead className="uppercase text-xs">TOTAL</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {orderItems.map((item) => (
                      <TableRow key={item.id}>
                        <TableCell className="text-sm">{item.product_name}</TableCell>
                        <TableCell className="text-sm">{item.quantity}</TableCell>
                        <TableCell className="text-sm">KES {item.unit_price.toFixed(2)}</TableCell>
                        <TableCell className="text-sm font-medium">KES {item.total_price.toFixed(2)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              <div className="pt-2 border-t">
                <div className="flex justify-between text-lg font-bold">
                  <span className="uppercase">TOTAL AMOUNT</span>
                  <span>KES {selectedOrder.total_amount.toFixed(2)}</span>
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowViewDialog(false)} className="uppercase font-semibold">
              CLOSE
            </Button>
            <Button onClick={() => selectedOrder && handlePrintOrder(selectedOrder)} className="uppercase font-semibold">
              <Printer className="h-4 w-4 mr-2" />
              PRINT ORDER
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <CreateOrderDialog
        open={showCreateOrder}
        onOpenChange={setShowCreateOrder}
        onSuccess={() => {
          fetchOrders();
        }}
      />
    </div>
  );
};