import React, { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { TrendingUp, Search, BarChart3, ArrowUp, ArrowDown } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

interface StockMovement {
  id: string;
  product_name: string;
  product_code: string;
  movement_type: string;
  quantity: number;
  reason: string;
  user_name: string;
  created_at: string;
}

interface Product {
  id: string;
  name: string;
  code: string;
  stock_quantity: number;
}

interface PerformanceData {
  totalIn: number;
  totalOut: number;
  netMovement: number;
  movements: StockMovement[];
}

export const StockMovements = () => {
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(true);
  const { selectedCompany } = useAuth();

  // Single Item Performance Viewer
  const [selectedProductId, setSelectedProductId] = useState("");
  const [dateFrom, setDateFrom] = useState(new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]);
  const [dateTo, setDateTo] = useState(new Date().toISOString().split('T')[0]);
  const [performanceData, setPerformanceData] = useState<PerformanceData | null>(null);
  const [performanceLoading, setPerformanceLoading] = useState(false);

  useEffect(() => {
    fetchStockMovements();
    fetchProducts();
  }, [selectedCompany]);

  const fetchProducts = async () => {
    if (!selectedCompany) return;

    try {
      const { data, error } = await supabase
        .from('products')
        .select('id, name, code, stock_quantity')
        .eq('company_id', selectedCompany.id)
        .eq('is_active', true)
        .order('name');

      if (error) throw error;
      setProducts(data || []);
    } catch (error) {
      console.error('Error fetching products:', error);
    }
  };

  const fetchStockMovements = async () => {
    if (!selectedCompany) {
      setMovements([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('stock_movements')
        .select(`
          id,
          movement_type,
          quantity,
          reason,
          created_at,
          products!inner(name, code),
          profiles!inner(full_name)
        `)
        .eq('company_id', selectedCompany.id)
        .order('created_at', { ascending: false })
        .limit(100);

      if (error) throw error;

      const transformedData: StockMovement[] = (data || []).map((item: any) => ({
        id: item.id,
        product_name: item.products?.name || 'Unknown',
        product_code: item.products?.code || 'N/A',
        movement_type: item.movement_type,
        quantity: item.quantity,
        reason: item.reason || '',
        user_name: item.profiles?.full_name || 'Unknown',
        created_at: item.created_at
      }));

      setMovements(transformedData);
    } catch (error) {
      console.error('Error fetching stock movements:', error);
      setMovements([]);
    } finally {
      setLoading(false);
    }
  };

  const fetchProductPerformance = async () => {
    if (!selectedProductId || !selectedCompany) return;

    setPerformanceLoading(true);
    try {
      const { data, error } = await supabase
        .from('stock_movements')
        .select(`
          id,
          movement_type,
          quantity,
          reason,
          created_at,
          products!inner(name, code),
          profiles!inner(full_name)
        `)
        .eq('company_id', selectedCompany.id)
        .eq('product_id', selectedProductId)
        .gte('created_at', `${dateFrom}T00:00:00`)
        .lte('created_at', `${dateTo}T23:59:59`)
        .order('created_at', { ascending: false });

      if (error) throw error;

      const transformedData: StockMovement[] = (data || []).map((item: any) => ({
        id: item.id,
        product_name: item.products?.name || 'Unknown',
        product_code: item.products?.code || 'N/A',
        movement_type: item.movement_type,
        quantity: item.quantity,
        reason: item.reason || '',
        user_name: item.profiles?.full_name || 'Unknown',
        created_at: item.created_at
      }));

      // Calculate totals
      let totalIn = 0;
      let totalOut = 0;

      transformedData.forEach(m => {
        if (m.movement_type === 'in' || m.movement_type === 'stock_in' || m.quantity > 0) {
          totalIn += Math.abs(m.quantity);
        } else {
          totalOut += Math.abs(m.quantity);
        }
      });

      setPerformanceData({
        totalIn,
        totalOut,
        netMovement: totalIn - totalOut,
        movements: transformedData
      });
    } catch (error) {
      console.error('Error fetching performance data:', error);
      setPerformanceData(null);
    } finally {
      setPerformanceLoading(false);
    }
  };

  const filteredMovements = movements.filter(movement =>
    movement.product_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    movement.product_code.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="h-full flex flex-col gap-3 p-2">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold flex items-center gap-2 uppercase">
          <TrendingUp className="h-4 w-4" />
          STOCK MOVEMENTS
        </h3>
        <div className="flex items-center gap-2">
          <Search className="h-3 w-3 text-muted-foreground" />
          <Input
            placeholder="SEARCH MOVEMENTS..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-48 text-xs h-8 uppercase"
          />
        </div>
      </div>

      {/* Single Item Performance Viewer */}
      <Card className="shrink-0">
        <CardHeader className="py-2 px-3">
          <CardTitle className="text-sm flex items-center gap-2 uppercase font-semibold">
            <BarChart3 className="h-4 w-4" />
            SINGLE ITEM PERFORMANCE
          </CardTitle>
        </CardHeader>
        <CardContent className="p-3 space-y-3">
          <div className="grid grid-cols-4 gap-2">
            <div>
              <Label className="text-xs uppercase font-semibold">SELECT PRODUCT</Label>
              <Select value={selectedProductId} onValueChange={setSelectedProductId}>
                <SelectTrigger className="text-xs h-8 uppercase">
                  <SelectValue placeholder="SELECT PRODUCT" />
                </SelectTrigger>
                <SelectContent>
                  {products.map(p => (
                    <SelectItem key={p.id} value={p.id} className="uppercase">
                      {p.code} - {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs uppercase font-semibold">FROM DATE</Label>
              <Input 
                type="date" 
                value={dateFrom} 
                onChange={(e) => setDateFrom(e.target.value)} 
                className="text-xs h-8"
              />
            </div>
            <div>
              <Label className="text-xs uppercase font-semibold">TO DATE</Label>
              <Input 
                type="date" 
                value={dateTo} 
                onChange={(e) => setDateTo(e.target.value)} 
                className="text-xs h-8"
              />
            </div>
            <div className="flex items-end">
              <Button 
                onClick={fetchProductPerformance} 
                disabled={!selectedProductId || performanceLoading}
                className="w-full h-8 text-xs uppercase font-semibold"
              >
                {performanceLoading ? "LOADING..." : "VIEW PERFORMANCE"}
              </Button>
            </div>
          </div>

          {/* Performance Results */}
          {performanceData && (
            <div className="grid grid-cols-3 gap-3 pt-2 border-t">
              <Card className="bg-green-50 border-green-200">
                <CardContent className="p-3 flex items-center justify-between">
                  <div>
                    <p className="text-[10px] text-green-600 uppercase font-semibold">QUANTITY IN</p>
                    <p className="text-xl font-bold text-green-700">{performanceData.totalIn}</p>
                  </div>
                  <ArrowUp className="h-6 w-6 text-green-500" />
                </CardContent>
              </Card>
              <Card className="bg-red-50 border-red-200">
                <CardContent className="p-3 flex items-center justify-between">
                  <div>
                    <p className="text-[10px] text-red-600 uppercase font-semibold">QUANTITY OUT</p>
                    <p className="text-xl font-bold text-red-700">{performanceData.totalOut}</p>
                  </div>
                  <ArrowDown className="h-6 w-6 text-red-500" />
                </CardContent>
              </Card>
              <Card className={`${performanceData.netMovement >= 0 ? 'bg-blue-50 border-blue-200' : 'bg-orange-50 border-orange-200'}`}>
                <CardContent className="p-3 flex items-center justify-between">
                  <div>
                    <p className={`text-[10px] uppercase font-semibold ${performanceData.netMovement >= 0 ? 'text-blue-600' : 'text-orange-600'}`}>
                      NET MOVEMENT
                    </p>
                    <p className={`text-xl font-bold ${performanceData.netMovement >= 0 ? 'text-blue-700' : 'text-orange-700'}`}>
                      {performanceData.netMovement >= 0 ? '+' : ''}{performanceData.netMovement}
                    </p>
                  </div>
                  <TrendingUp className={`h-6 w-6 ${performanceData.netMovement >= 0 ? 'text-blue-500' : 'text-orange-500'}`} />
                </CardContent>
              </Card>
            </div>
          )}
        </CardContent>
      </Card>

      {/* All Movements Table */}
      <Card className="flex-1 flex flex-col min-h-0">
        <CardHeader className="py-2 px-3 flex-shrink-0">
          <CardTitle className="text-sm uppercase font-semibold">ALL MOVEMENTS</CardTitle>
        </CardHeader>
        <CardContent className="flex-1 overflow-hidden p-0">
          {loading ? (
            <div className="text-center py-4 text-muted-foreground text-sm uppercase">
              LOADING STOCK MOVEMENTS...
            </div>
          ) : filteredMovements.length === 0 ? (
            <div className="text-center py-4 text-muted-foreground text-sm uppercase">
              NO STOCK MOVEMENTS FOUND. MOVEMENTS WILL APPEAR HERE ONCE STOCK ADJUSTMENTS ARE MADE.
            </div>
          ) : (
            <ScrollArea className="h-full">
              <Table>
                <TableHeader className="sticky top-0 bg-background z-10">
                  <TableRow>
                    <TableHead className="text-xs uppercase font-semibold">PRODUCT</TableHead>
                    <TableHead className="text-xs uppercase font-semibold">CODE</TableHead>
                    <TableHead className="text-xs uppercase font-semibold">TYPE</TableHead>
                    <TableHead className="text-xs uppercase font-semibold">QUANTITY</TableHead>
                    <TableHead className="text-xs uppercase font-semibold">REASON</TableHead>
                    <TableHead className="text-xs uppercase font-semibold">USER</TableHead>
                    <TableHead className="text-xs uppercase font-semibold">DATE</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredMovements.map((movement) => (
                    <TableRow key={movement.id}>
                      <TableCell className="text-xs font-medium">{movement.product_name}</TableCell>
                      <TableCell className="text-xs font-mono">{movement.product_code}</TableCell>
                      <TableCell className="text-xs">
                        <Badge variant={movement.movement_type === 'in' || movement.movement_type === 'stock_in' ? 'default' : 'destructive'} className="uppercase text-[10px]">
                          {movement.movement_type === 'in' || movement.movement_type === 'stock_in' ? 'IN' : 'OUT'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs font-bold">{Math.abs(movement.quantity)}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{movement.reason}</TableCell>
                      <TableCell className="text-xs">{movement.user_name}</TableCell>
                      <TableCell className="text-xs">{new Date(movement.created_at).toLocaleDateString()}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </ScrollArea>
          )}
        </CardContent>
      </Card>
    </div>
  );
};