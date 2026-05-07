import React, { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { History, Search, ArrowUp, ArrowDown, TrendingUp, Package, User, Calendar } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { format } from "date-fns";

interface Product {
  id: string;
  name: string;
  code: string;
  stock_quantity: number;
}

interface StockMovement {
  id: string;
  movement_type: string;
  quantity: number;
  reason: string;
  created_at: string;
  user_name: string;
}

interface HistoryStats {
  totalIn: number;
  totalOut: number;
  netMovement: number;
}

export const StockHistory: React.FC = () => {
  const { toast } = useToast();
  const { selectedCompany } = useAuth();
  
  const [products, setProducts] = useState<Product[]>([]);
  const [selectedProductId, setSelectedProductId] = useState("");
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [stats, setStats] = useState<HistoryStats | null>(null);
  const [dateFrom, setDateFrom] = useState(format(new Date(Date.now() - 30 * 24 * 60 * 60 * 1000), 'yyyy-MM-dd'));
  const [dateTo, setDateTo] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");

  useEffect(() => {
    fetchProducts();
  }, [selectedCompany]);

  const fetchProducts = async () => {
    if (!selectedCompany?.id) return;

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

  const handleProductSelect = (productId: string) => {
    setSelectedProductId(productId);
    const product = products.find(p => p.id === productId);
    setSelectedProduct(product || null);
    setMovements([]);
    setStats(null);
  };

  const fetchHistory = async () => {
    if (!selectedProductId || !selectedCompany?.id) {
      toast({ title: "ERROR", description: "Select a product first", variant: "destructive" });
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
        movement_type: item.movement_type,
        quantity: item.quantity,
        reason: item.reason || '',
        created_at: item.created_at,
        user_name: item.profiles?.full_name || 'Unknown'
      }));

      setMovements(transformedData);

      // Calculate stats
      let totalIn = 0;
      let totalOut = 0;

      transformedData.forEach(m => {
        if (m.movement_type === 'in' || m.movement_type === 'stock_in' || m.quantity > 0) {
          totalIn += Math.abs(m.quantity);
        } else {
          totalOut += Math.abs(m.quantity);
        }
      });

      setStats({
        totalIn,
        totalOut,
        netMovement: totalIn - totalOut
      });

    } catch (error) {
      console.error('Error fetching history:', error);
      toast({ title: "ERROR", description: "Failed to fetch stock history", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const filteredProducts = products.filter(p =>
    p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.code.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const getMovementBadge = (type: string, qty: number) => {
    const isIn = type === 'in' || type === 'stock_in' || qty > 0;
    return (
      <Badge variant={isIn ? 'default' : 'destructive'} className="gap-1 text-[9px]">
        {isIn ? <ArrowUp className="h-2 w-2" /> : <ArrowDown className="h-2 w-2" />}
        {isIn ? 'IN' : 'OUT'}
      </Badge>
    );
  };

  return (
    <div className="h-full flex flex-col gap-2 p-2 overflow-hidden">
      <div className="flex items-center gap-2 shrink-0">
        <History className="h-4 w-4" />
        <h2 className="text-sm font-bold uppercase">STOCK HISTORY - SINGLE ITEM VIEW</h2>
      </div>

      {/* Controls */}
      <Card className="shrink-0">
        <CardContent className="p-3">
          <div className="grid grid-cols-5 gap-3">
            <div className="col-span-2">
              <Label className="text-[10px] uppercase font-semibold">SELECT PRODUCT</Label>
              <Select value={selectedProductId} onValueChange={handleProductSelect}>
                <SelectTrigger className="h-8 text-xs uppercase">
                  <SelectValue placeholder="SELECT PRODUCT" />
                </SelectTrigger>
                <SelectContent>
                  <div className="p-2">
                    <Input
                      placeholder="SEARCH..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="h-7 text-[10px] mb-2"
                    />
                  </div>
                  {filteredProducts.map(p => (
                    <SelectItem key={p.id} value={p.id} className="uppercase text-xs">
                      {p.code} - {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-[10px] uppercase font-semibold">FROM DATE</Label>
              <Input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="h-8 text-xs"
              />
            </div>
            <div>
              <Label className="text-[10px] uppercase font-semibold">TO DATE</Label>
              <Input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="h-8 text-xs"
              />
            </div>
            <div className="flex items-end">
              <Button
                onClick={fetchHistory}
                disabled={!selectedProductId || loading}
                className="w-full h-8 text-xs uppercase font-semibold"
              >
                {loading ? "LOADING..." : "VIEW HISTORY"}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Stats Cards */}
      {stats && selectedProduct && (
        <div className="grid grid-cols-4 gap-2 shrink-0">
          <Card className="p-2">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[9px] text-muted-foreground uppercase">CURRENT STOCK</p>
                <p className="text-lg font-bold">{selectedProduct.stock_quantity}</p>
              </div>
              <Package className="h-5 w-5 text-primary" />
            </div>
          </Card>
          <Card className="p-2 bg-green-50 border-green-200">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[9px] text-green-600 uppercase">QUANTITY IN</p>
                <p className="text-lg font-bold text-green-700">{stats.totalIn}</p>
              </div>
              <ArrowUp className="h-5 w-5 text-green-500" />
            </div>
          </Card>
          <Card className="p-2 bg-red-50 border-red-200">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[9px] text-red-600 uppercase">QUANTITY OUT</p>
                <p className="text-lg font-bold text-red-700">{stats.totalOut}</p>
              </div>
              <ArrowDown className="h-5 w-5 text-red-500" />
            </div>
          </Card>
          <Card className={`p-2 ${stats.netMovement >= 0 ? 'bg-blue-50 border-blue-200' : 'bg-orange-50 border-orange-200'}`}>
            <div className="flex items-center justify-between">
              <div>
                <p className={`text-[9px] uppercase ${stats.netMovement >= 0 ? 'text-blue-600' : 'text-orange-600'}`}>
                  NET MOVEMENT
                </p>
                <p className={`text-lg font-bold ${stats.netMovement >= 0 ? 'text-blue-700' : 'text-orange-700'}`}>
                  {stats.netMovement >= 0 ? '+' : ''}{stats.netMovement}
                </p>
              </div>
              <TrendingUp className={`h-5 w-5 ${stats.netMovement >= 0 ? 'text-blue-500' : 'text-orange-500'}`} />
            </div>
          </Card>
        </div>
      )}

      {/* Selected Product Info */}
      {selectedProduct && (
        <div className="p-2 bg-muted rounded-lg shrink-0">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-xs font-bold">{selectedProduct.name}</span>
              <span className="text-xs text-muted-foreground ml-2 font-mono">{selectedProduct.code}</span>
            </div>
            <span className="text-xs text-muted-foreground">
              {dateFrom} to {dateTo}
            </span>
          </div>
        </div>
      )}

      {/* Movements Table */}
      <Card className="flex-1 flex flex-col min-h-0 overflow-hidden">
        <CardHeader className="py-2 px-3 shrink-0">
          <CardTitle className="text-xs uppercase font-semibold">MOVEMENT HISTORY</CardTitle>
        </CardHeader>
        <CardContent className="flex-1 overflow-hidden p-0">
          {!selectedProductId ? (
            <div className="flex items-center justify-center h-full text-muted-foreground">
              <div className="text-center">
                <Package className="h-12 w-12 mx-auto mb-2 opacity-30" />
                <p className="text-xs uppercase">SELECT A PRODUCT TO VIEW HISTORY</p>
              </div>
            </div>
          ) : movements.length === 0 && !loading ? (
            <div className="flex items-center justify-center h-full text-muted-foreground">
              <div className="text-center">
                <History className="h-12 w-12 mx-auto mb-2 opacity-30" />
                <p className="text-xs uppercase">NO MOVEMENTS FOUND FOR THIS PERIOD</p>
              </div>
            </div>
          ) : (
            <ScrollArea className="h-full">
              <Table>
                <TableHeader className="sticky top-0 bg-background z-10">
                  <TableRow>
                    <TableHead className="text-[10px] px-2 uppercase">DATE</TableHead>
                    <TableHead className="text-[10px] px-2 uppercase">TIME</TableHead>
                    <TableHead className="text-[10px] px-2 uppercase">TYPE</TableHead>
                    <TableHead className="text-[10px] px-2 text-right uppercase">QTY</TableHead>
                    <TableHead className="text-[10px] px-2 uppercase">REFERENCE</TableHead>
                    <TableHead className="text-[10px] px-2 uppercase">PERFORMED BY</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {movements.map((movement) => (
                    <TableRow key={movement.id}>
                      <TableCell className="text-[10px] px-2 py-1">
                        <div className="flex items-center gap-1">
                          <Calendar className="h-3 w-3 text-muted-foreground" />
                          {format(new Date(movement.created_at), 'dd/MM/yy')}
                        </div>
                      </TableCell>
                      <TableCell className="text-[10px] px-2 py-1">
                        {format(new Date(movement.created_at), 'HH:mm')}
                      </TableCell>
                      <TableCell className="text-[10px] px-2 py-1">
                        {getMovementBadge(movement.movement_type, movement.quantity)}
                      </TableCell>
                      <TableCell className="text-[10px] px-2 py-1 text-right font-bold">
                        {Math.abs(movement.quantity)}
                      </TableCell>
                      <TableCell className="text-[10px] px-2 py-1 text-muted-foreground max-w-[150px] truncate">
                        {movement.reason || '-'}
                      </TableCell>
                      <TableCell className="text-[10px] px-2 py-1">
                        <div className="flex items-center gap-1">
                          <User className="h-3 w-3 text-muted-foreground" />
                          {movement.user_name}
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
  );
};
