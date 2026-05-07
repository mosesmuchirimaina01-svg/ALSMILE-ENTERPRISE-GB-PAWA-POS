import React, { useState, useEffect, useCallback } from "react";
import { Helmet } from "react-helmet-async";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Scan, Trash2, Calculator, Pause, Search, DollarSign, LogOut, RefreshCw, ChevronLeft } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { PaymentCalculator } from "@/components/PaymentCalculator";
import { ExpenseDialog } from "@/components/ExpenseDialog";
import { DataTable } from "@/components/ui/data-table";
import { useKeyboardShortcuts } from "@/hooks/useKeyboardShortcuts";
import { CompanyHeader } from "@/components/shared/CompanyHeader";
import { SaleCompleteDialog } from "@/components/cashier/SaleCompleteDialog";
import { EODSubmissionForm } from "@/components/cashier/EODSubmissionForm";
import { ReceiptPrint } from "@/components/cashier/ReceiptPrint";
import { ItemSearchGrid } from "@/components/cashier/ItemSearchGrid";
import { CashierTopBar } from "@/components/cashier/CashierTopBar";
import { ReprintReceipt } from "@/components/cashier/ReprintReceipt";
import { UnholdBills } from "@/components/cashier/UnholdBills";
import { BillHoldSystem } from "@/components/cashier/BillHoldSystem";
import { UncomplicatedSales } from "@/components/cashier/UncomplicatedSales";
import { CustomerAmountBill } from "@/components/cashier/CustomerAmountBill";
import { MpesaSmsNotification } from "@/components/cashier/MpesaSmsNotification";
import { UserAccountSettings } from "@/components/backoffice/UserAccountSettings";
import { LoyaltyPromptDialog } from "@/components/cashier/LoyaltyPromptDialog";
import { useLoyalty, LoyaltyMember } from "@/hooks/useLoyalty";
import { useBarcodeScanner } from "@/hooks/useBarcodeScanner";
import { useAudioFeedback } from "@/hooks/useAudioFeedback";
import { useSubscriptionGuard } from "@/hooks/useSubscriptionGuard";
import { SubscriptionExpiredScreen } from "@/components/shared/SubscriptionExpiredScreen";

type Row = {
  id: string;
  itemName: string;
  itemId?: string;
  code?: string;
  price: number;
  qty: number;
  selected?: boolean;
  retailPrice?: number;
  wholesalePrice?: number | null;
};

type Product = {
  id: string;
  code: string;
  name: string;
  price: number;
  wholesale_price?: number | null;
  stock_quantity: number;
  is_active: boolean;
  blocked_from_selling: boolean;
};

type PricingMode = 'retail' | 'wholesale';

const newRow = (): Row => ({ id: crypto.randomUUID(), itemName: "", price: 0, qty: 1, selected: false });

const NewCashierDashboard: React.FC = () => {
  const { user, profile, signOut, selectedCompany } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [rows, setRows] = useState<Row[]>([newRow()]);
  const [products, setProducts] = useState<Product[]>([]);
  const [barcodeInput, setBarcodeInput] = useState("");
  const [showPaymentDialog, setShowPaymentDialog] = useState(false);
  const [showExpenseDialog, setShowExpenseDialog] = useState(false);
  const [lastTransaction, setLastTransaction] = useState<number>(0);
  const [todaysTransactionCount, setTodaysTransactionCount] = useState<number>(0);
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'mpesa' | 'bank'>('cash');
  const [heldBills, setHeldBills] = useState<any[]>([]);
  const [showSaleCompleteDialog, setShowSaleCompleteDialog] = useState(false);
  const [activeTab, setActiveTab] = useState<string>("sales");
  const [showInventorySearch, setShowInventorySearch] = useState(false);
  const [showReceipt, setShowReceipt] = useState(false);
  const [cashDrawerAmount, setCashDrawerAmount] = useState(0);
  const [showLoyaltyPrompt, setShowLoyaltyPrompt] = useState(false);
  const [currentLoyaltyMember, setCurrentLoyaltyMember] = useState<LoyaltyMember | null>(null);
  const loyalty = useLoyalty();
  const audio = useAudioFeedback();
  const subscription = useSubscriptionGuard();

  // Pricing mode (retail vs wholesale) — persisted per company
  const pricingStorageKey = profile?.company_id ? `cashier_pricing_mode_${profile.company_id}` : 'cashier_pricing_mode';
  const [pricingMode, setPricingMode] = useState<PricingMode>(() => {
    try {
      const stored = typeof window !== 'undefined' ? localStorage.getItem(pricingStorageKey) : null;
      return (stored === 'wholesale' ? 'wholesale' : 'retail');
    } catch { return 'retail'; }
  });

  useEffect(() => {
    try { localStorage.setItem(pricingStorageKey, pricingMode); } catch {}
  }, [pricingMode, pricingStorageKey]);

  const priceFor = useCallback((p: { price: number; wholesale_price?: number | null }, mode: PricingMode = pricingMode) => {
    if (mode === 'wholesale' && p.wholesale_price && Number(p.wholesale_price) > 0) {
      return Number(p.wholesale_price);
    }
    return Number(p.price);
  }, [pricingMode]);

  // Recalculate cart prices whenever the mode flips (live update)
  useEffect(() => {
    setRows(prev => prev.map(r => {
      if (!r.itemId) return r;
      const retail = r.retailPrice ?? r.price;
      const ws = r.wholesalePrice;
      const next = pricingMode === 'wholesale' && ws && ws > 0 ? Number(ws) : Number(retail);
      return { ...r, price: next };
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pricingMode]);

  // Global barcode scanner listener (catches scanner input even when no field is focused)
  useBarcodeScanner(
    useCallback((code: string) => {
      const found = products.find((p) => p.code.toLowerCase() === code.toLowerCase());
      if (found) {
        addProductToCart(found);
        audio.beepScan();
      } else {
        toast({ title: "PRODUCT NOT FOUND", description: `No product with code: ${code}`, variant: "destructive" });
        audio.beepError();
      }
    }, [products]),
    { enabled: activeTab === 'sales' }
  );
  const [lastSaleDetails, setLastSaleDetails] = useState<{
    totalAmount: number;
    amountReceived: number;
    paymentMethod: string;
    items: Row[];
    receiptNumber: string;
  } | null>(null);
  
  const total = rows.reduce((sum, r) => sum + r.price * r.qty, 0);

  // Keyboard shortcuts
  useKeyboardShortcuts({
    onF1: () => {
      if (total > 0 && loyalty.settings.enabled) {
        setShowLoyaltyPrompt(true);
      } else if (total > 0) {
        setShowPaymentDialog(true);
      }
    },
    onF2: () => total > 0 && holdBill(),
    onF3: () => setShowExpenseDialog(true),
    onM: () => {
      setPaymentMethod('mpesa');
      total > 0 && setShowPaymentDialog(true);
    },
    onB: () => {
      setPaymentMethod('bank');
      total > 0 && setShowPaymentDialog(true);
    },
    onC: () => {
      setPaymentMethod('cash');
      total > 0 && setShowPaymentDialog(true);
    },
    onEnd: () => {
      if (total > 0) {
        handlePayment(paymentMethod, total);
      }
    }
  });

  useEffect(() => {
    if (user && profile?.company_id) {
      setIsLoggedIn(true);
      sessionStorage.setItem('cashier_logged_in', 'true');
    }
  }, [user, profile]);

  useEffect(() => {
    if (isLoggedIn) {
      fetchProducts();
      fetchTodaysSummary();
      fetchHeldBills();
      setupRealtimeSubscription();
    }
  }, [profile, isLoggedIn]);

  const setupRealtimeSubscription = () => {
    if (!profile?.company_id) return;

    const channel = supabase
      .channel('sales-changes')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'sales', filter: `company_id=eq.${profile.company_id}` },
        () => { fetchTodaysSummary(); }
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  };

  const fetchProducts = async () => {
    if (!profile?.company_id) return;
    try {
      const { data, error } = await supabase
        .from('products')
        .select('*')
        .eq('is_active', true)
        .eq('company_id', profile.company_id)
        .order('name');
      if (error) throw error;
      setProducts(data || []);
    } catch (error) {
      console.error('Error fetching products:', error);
    }
  };

  const fetchTodaysSummary = async () => {
    if (!profile?.company_id) return;
    try {
      const today = new Date().toISOString().split('T')[0];
      const { data, error } = await supabase
        .from('sales')
        .select('id, total_amount, payment_method, created_at')
        .eq('cashier_id', profile.id)
        .eq('company_id', profile.company_id)
        .gte('created_at', `${today}T00:00:00`)
        .lte('created_at', `${today}T23:59:59`)
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      
      if (data && data.length > 0) {
        setLastTransaction(Number(data[0].total_amount));
      }
      setTodaysTransactionCount(data?.length || 0);
      
      const cashSales = data?.filter(s => s.payment_method === 'cash').reduce((sum, s) => sum + Number(s.total_amount), 0) || 0;
      setCashDrawerAmount(cashSales);
    } catch (error) {
      console.error('Error fetching today summary:', error);
    }
  };

  const fetchHeldBills = async () => {
    if (!profile?.company_id) return;
    try {
      const { data, error } = await supabase
        .from('held_bills')
        .select('*')
        .eq('company_id', profile.company_id)
        .eq('status', 'held')
        .order('held_at', { ascending: false });
      if (error) throw error;
      setHeldBills(data || []);
    } catch (error) {
      console.error('Error fetching held bills:', error);
    }
  };

  const openCashDrawer = () => {
    toast({ title: "CASH DRAWER", description: "Cash drawer opened" });
  };

  const updateRow = (id: string, patch: Partial<Row>) => {
    setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  const findProductByCode = (code: string) => {
    return products.find((p) => p.code.toLowerCase() === code.toLowerCase());
  };

  const handleBarcodeScanner = () => {
    if (!barcodeInput.trim()) return;

    const found = findProductByCode(barcodeInput);
    if (found) {
      addProductToCart(found);
      setBarcodeInput("");
    } else {
      toast({ title: "PRODUCT NOT FOUND", description: "No product found with that barcode", variant: "destructive" });
    }
  };

  const addProductToCart = (product: Product) => {
    if (product.blocked_from_selling) {
      toast({ title: "PRODUCT BLOCKED", description: "This product is blocked from selling", variant: "destructive" });
      return;
    }

    if (Number(product.stock_quantity) <= 0) {
      toast({ title: "OUT OF STOCK", description: `${product.name} is out of stock and cannot be sold.`, variant: "destructive" });
      return;
    }

    const retail = Number(product.price);
    const ws = product.wholesale_price ? Number(product.wholesale_price) : null;
    const effective = priceFor(product);

    if (pricingMode === 'wholesale' && (!ws || ws <= 0)) {
      toast({
        title: "NO WHOLESALE PRICE",
        description: `${product.name} has no wholesale price — using retail.`,
      });
    }

    const existingIndex = rows.findIndex(r => r.itemId === product.id);
    if (existingIndex >= 0) {
      updateRow(rows[existingIndex].id, { qty: rows[existingIndex].qty + 1 });
      return;
    }

    const patch = {
      itemName: product.name,
      itemId: product.id,
      code: product.code,
      price: effective,
      retailPrice: retail,
      wholesalePrice: ws,
    };

    const emptyRowIndex = rows.findIndex(r => !r.itemName);
    if (emptyRowIndex >= 0) {
      updateRow(rows[emptyRowIndex].id, patch);
    } else {
      setRows(prev => [...prev, {
        id: crypto.randomUUID(),
        ...patch,
        qty: 1,
        selected: false,
      }]);
    }
  };

  const deleteSelected = () => {
    setRows((rs) => {
      const remaining = rs.filter((r) => !r.selected);
      return remaining.length > 0 ? remaining : [newRow()];
    });
  };

  const handlePayment = async (paymentMethod: 'cash' | 'mpesa' | 'bank' | 'loyalty', amountReceived: number, extras?: { discount?: number; loyaltyPointsUsed?: number; loyaltyMemberId?: string }) => {
    if (!profile?.company_id) {
      toast({ title: "NO COMPANY", description: "Please connect to a company first", variant: "destructive" });
      return;
    }

    const validItems = rows.filter((r) => r.itemName && r.qty > 0 && r.price >= 0);
    if (validItems.length === 0) {
      toast({ title: "NO ITEMS", description: "Add items to the bill before payment", variant: "destructive" });
      return;
    }

    const discountAmount = extras?.discount || 0;
    const finalTotal = Math.max(0, total - discountAmount);

    try {
      const { data: sale, error: saleError } = await supabase
        .from('sales')
        .insert({
          cashier_id: profile.id,
          company_id: profile.company_id,
          shift_id: null,
          total_amount: finalTotal,
          payment_method: paymentMethod === 'loyalty' ? 'cash' : paymentMethod,
          tax_amount: 0,
          discount_amount: discountAmount
        })
        .select()
        .single();

      if (saleError) throw saleError;

      const saleItems = validItems.map(item => ({
        sale_id: sale.id,
        product_id: item.itemId || null,
        quantity: item.qty,
        unit_price: item.price,
        total_price: item.price * item.qty
      }));

      const { error: itemsError } = await supabase.from('sale_items').insert(saleItems);
      if (itemsError) throw itemsError;

      // Update stock
      await Promise.allSettled(validItems.map(async (item) => {
        if (!item.itemId) return;
        const { data: currentProduct } = await supabase
          .from('products')
          .select('stock_quantity')
          .eq('id', item.itemId)
          .maybeSingle();
        if (currentProduct) {
          const newStock = Math.max(0, Number(currentProduct.stock_quantity) - item.qty);
          await supabase.from('products').update({ stock_quantity: newStock }).eq('id', item.itemId);
        }
      }));

      // Handle loyalty points - redeem if used
      if (extras?.loyaltyPointsUsed && extras.loyaltyMemberId) {
        await loyalty.redeemPoints(extras.loyaltyMemberId, extras.loyaltyPointsUsed);
      }

      // Award loyalty points if member is attached
      if (currentLoyaltyMember && loyalty.settings.enabled && finalTotal >= loyalty.settings.min_purchase_for_points) {
        const earned = await loyalty.earnPoints(currentLoyaltyMember.id, finalTotal, sale.id);
        if (earned) {
          toast({ title: "LOYALTY POINTS", description: `${earned} points awarded to ${currentLoyaltyMember.customer_name}` });
        }
      }

      setLastSaleDetails({
        totalAmount: finalTotal,
        amountReceived,
        paymentMethod: paymentMethod === 'loyalty' ? 'cash' : paymentMethod,
        items: [...validItems],
        receiptNumber: sale.id.slice(0, 8).toUpperCase(),
      });

      setShowReceipt(true);
      setShowSaleCompleteDialog(true);
      setShowPaymentDialog(false);
      setCurrentLoyaltyMember(null);
      fetchTodaysSummary();

      // Audio feedback
      audio.beepPayment();
      audio.speakText("Payment received");
    } catch (error) {
      console.error('Error processing payment:', error);
      toast({ title: "PAYMENT FAILED", description: "Failed to process payment. Please try again.", variant: "destructive" });
    }
  };

  const holdBill = async (reason?: string) => {
    const validItems = rows.filter((r) => r.itemName && r.qty > 0 && r.price >= 0);
    if (validItems.length === 0) {
      toast({ title: "NO ITEMS", description: "Add items to the bill before holding", variant: "destructive" });
      return;
    }

    try {
      const { data: heldBill, error } = await supabase
        .from('held_bills')
        .insert({
          company_id: profile?.company_id,
          bill_number: `HOLD-${Date.now()}`,
          held_by: profile?.id,
          total_amount: total,
          items_count: validItems.length,
          hold_reason: reason || "Manual hold",
          status: 'held'
        })
        .select()
        .single();

      if (error) throw error;

      const items = validItems.map(item => ({
        held_bill_id: heldBill.id,
        product_id: item.itemId!,
        quantity: item.qty,
        unit_price: item.price,
        total_price: item.price * item.qty
      }));

      await supabase.from('held_bill_items').insert(items);

      setRows([newRow()]);
      fetchHeldBills();
      toast({ title: "BILL HELD", description: `Bill ${heldBill.bill_number} held successfully` });
    } catch (error) {
      console.error('Error holding bill:', error);
      toast({ title: "ERROR", description: "Failed to hold bill", variant: "destructive" });
    }
  };

  const loadHeldBill = async (bill: any) => {
    try {
      const { data: items, error } = await supabase
        .from('held_bill_items')
        .select('*, product:products(name, code)')
        .eq('held_bill_id', bill.id);

      if (error) throw error;

      const cartItems: Row[] = items?.map(item => ({
        id: crypto.randomUUID(),
        itemName: item.product?.name || 'Unknown',
        itemId: item.product_id,
        code: item.product?.code,
        price: Number(item.unit_price),
        qty: item.quantity,
        selected: false
      })) || [];

      setRows(cartItems.length > 0 ? cartItems : [newRow()]);

      await supabase
        .from('held_bills')
        .update({ status: 'unheld', unheld_at: new Date().toISOString() })
        .eq('id', bill.id);

      fetchHeldBills();
      toast({ title: "BILL LOADED", description: `Bill ${bill.bill_number} loaded for completion` });
    } catch (error) {
      console.error('Error loading held bill:', error);
    }
  };

  const handleNextCustomer = () => {
    setRows([newRow()]);
    setShowSaleCompleteDialog(false);
    setShowReceipt(false);
    setLastSaleDetails(null);
  };

  const handleCashierExit = async () => {
    sessionStorage.removeItem('cashier_logged_in');
    sessionStorage.removeItem('backoffice_logged_in');
    setRows([newRow()]);
    await signOut();
    navigate('/auth');
  };

  const handleEODComplete = async () => {
    setRows([newRow()]);
    setTodaysTransactionCount(0);
    setLastTransaction(0);
    setCashDrawerAmount(0);
    setHeldBills([]);
    setActiveTab('sales');
    toast({ title: "END OF DAY COMPLETE", description: "Day closed successfully. Z-Report generated." });
  };

  const syncData = async () => {
    await Promise.all([fetchProducts(), fetchTodaysSummary(), fetchHeldBills()]);
    toast({ title: "SYNC COMPLETE", description: "Data refreshed successfully" });
  };

  // Subscription expiry guard
  if (!subscription.loading && subscription.isExpired) {
    return <SubscriptionExpiredScreen />;
  }

  if (!user || !profile?.company_id) {
    return (
      <>
        <Helmet><title>Cashier Login - GB PAWA POS</title></Helmet>
        <div className="min-h-screen flex items-center justify-center bg-background">
          <div className="text-center space-y-4">
            <h2 className="text-2xl font-bold">ACCESS RESTRICTED</h2>
            <p className="text-muted-foreground">Please login and select a company first.</p>
            <Button onClick={() => navigate('/auth')}>GO TO LOGIN</Button>
          </div>
        </div>
      </>
    );
  }

  return (
    <div className="h-screen flex flex-col bg-background">
      <Helmet><title>CASHIER - GB PAWA POS</title></Helmet>

      {/* Top Bar */}
      <CashierTopBar cashDrawerAmount={cashDrawerAmount} />

      {/* Fixed Exit Button */}
      <div className="fixed top-4 right-4 z-50">
        <Button 
          variant="destructive" 
          size="sm"
          onClick={handleCashierExit}
          className="uppercase font-semibold text-xs shadow-lg"
        >
          <LogOut className="h-4 w-4 mr-1" />
          EXIT
        </Button>
      </div>

      {/* Header */}
      <header className="shrink-0 border-b bg-card">
        <div className="p-2 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Button size="sm" variant="ghost" onClick={() => navigate('/')} className="h-7 px-2">
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="text-xs text-muted-foreground">
              Transactions: {todaysTransactionCount} | Last: KES {lastTransaction.toFixed(2)}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {/* PRICING MODE SWITCH */}
            <div
              role="group"
              aria-label="Pricing mode"
              className={`flex items-center rounded-md border-2 overflow-hidden shadow-sm ${pricingMode === 'wholesale' ? 'border-amber-500 ring-2 ring-amber-400/40' : 'border-emerald-500'}`}
              title="Toggle Retail / Wholesale pricing"
            >
              <button
                type="button"
                onClick={() => setPricingMode('retail')}
                className={`px-3 h-7 text-[11px] font-bold uppercase transition-colors ${pricingMode === 'retail' ? 'bg-emerald-600 text-white' : 'bg-background text-muted-foreground hover:bg-muted'}`}
              >
                RETAIL
              </button>
              <button
                type="button"
                onClick={() => setPricingMode('wholesale')}
                className={`px-3 h-7 text-[11px] font-bold uppercase transition-colors ${pricingMode === 'wholesale' ? 'bg-amber-500 text-black' : 'bg-background text-muted-foreground hover:bg-muted'}`}
              >
                WHOLESALE
              </button>
            </div>
            <Button size="sm" variant="outline" onClick={syncData} className="h-7 text-xs">
              <RefreshCw className="h-3 w-3 mr-1" /> SYNC
            </Button>
          </div>
        </div>
      </header>

      {/* Main Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col overflow-hidden">
        <div className="shrink-0 bg-emerald-700 px-2 py-1">
          <TabsList className="w-full grid grid-cols-7 h-9 p-0.5 gap-0.5 bg-emerald-800/80">
            <TabsTrigger value="sales" className="text-xs font-bold uppercase data-[state=active]:bg-emerald-500 data-[state=active]:text-white text-white/80">
              SALES
            </TabsTrigger>
            <TabsTrigger value="uncomplicated" className="text-xs font-bold uppercase data-[state=active]:bg-emerald-500 data-[state=active]:text-white text-white/80">
              PENDING
            </TabsTrigger>
            <TabsTrigger value="amount-bill" className="text-xs font-bold uppercase data-[state=active]:bg-emerald-500 data-[state=active]:text-white text-white/80">
              BILL
            </TabsTrigger>
            <TabsTrigger value="reprint" className="text-xs font-bold uppercase data-[state=active]:bg-emerald-500 data-[state=active]:text-white text-white/80">
              REPRINT
            </TabsTrigger>
            <TabsTrigger value="unhold" className="text-xs font-bold uppercase data-[state=active]:bg-emerald-500 data-[state=active]:text-white text-white/80">
              UNHOLD
            </TabsTrigger>
            <TabsTrigger value="my-account" className="text-xs font-bold uppercase data-[state=active]:bg-emerald-500 data-[state=active]:text-white text-white/80">
              MY ACCT
            </TabsTrigger>
            <TabsTrigger value="eod" className="text-xs font-bold uppercase data-[state=active]:bg-red-600 data-[state=active]:text-white text-white/80">
              EOD
            </TabsTrigger>
          </TabsList>
        </div>

        {/* Sales Tab */}
        <TabsContent value="sales" className="flex-1 overflow-hidden m-0">
          <div className="h-full flex flex-col overflow-hidden">
              <div className="flex-1 p-2 overflow-hidden">
                <div className="grid grid-cols-12 gap-2 h-full">
                  {/* Left side - Product entry and cart */}
                  <div className="col-span-8 flex flex-col gap-2">
                    <Card className="shrink-0">
                      <CardContent className="p-2">
                        <div className="flex gap-2">
                          <Input
                            placeholder="Scan barcode here..."
                            value={barcodeInput}
                            onChange={(e) => setBarcodeInput(e.target.value)}
                            onKeyPress={(e) => e.key === 'Enter' && handleBarcodeScanner()}
                            className="flex-1 h-10"
                            autoFocus
                          />
                          <Button onClick={handleBarcodeScanner} size="icon" className="h-10 w-10">
                            <Scan className="h-4 w-4" />
                          </Button>
                          <Button 
                            onClick={() => setShowInventorySearch(true)} 
                            variant="outline"
                            className="h-10"
                            title="Search Inventory"
                          >
                            <Search className="h-4 w-4 mr-1" />
                            SEARCH
                          </Button>
                        </div>
                      </CardContent>
                    </Card>

                    {/* Cart table */}
                    <Card className="flex-1 overflow-hidden shadow-md">
                      <CardHeader className="py-2 px-3 bg-muted/30">
                        <CardTitle className="text-sm uppercase">SHOPPING CART</CardTitle>
                      </CardHeader>
                      <CardContent className="p-0 overflow-hidden shopping-cart-scroll">
                        <DataTable
                          data={rows}
                          columns={[
                            {
                              key: 'selected',
                              header: <input type="checkbox" onChange={(e) => setRows(rows.map(r => ({ ...r, selected: e.target.checked })))} />,
                              cell: (row) => <input type="checkbox" checked={row.selected || false} onChange={(e) => updateRow(row.id, { selected: e.target.checked })} />,
                              className: "w-8"
                            },
                            { key: 'itemName', header: 'ITEM', cell: (row) => row.itemName || '-' },
                            { key: 'code', header: 'CODE', cell: (row) => row.code || '-', className: "w-20" },
                            { key: 'price', header: 'PRICE', cell: (row) => `${row.price.toFixed(2)}`, className: "text-right w-24" },
                            {
                              key: 'qty',
                              header: 'QTY',
                              cell: (row) => (
                                <Input type="number" min="1" value={row.qty} onChange={(e) => updateRow(row.id, { qty: parseInt(e.target.value) || 1 })} className="w-14 h-6 text-center" />
                              ),
                              className: "w-16"
                            },
                            { key: 'total', header: 'TOTAL', cell: (row) => `${(row.price * row.qty).toFixed(2)}`, className: "text-right font-bold w-24" }
                          ]}
                          compact={true}
                          stickyHeader={true}
                          maxHeight="calc(100vh - 380px)"
                          emptyMessage="No items in cart"
                        />
                      </CardContent>
                    </Card>
                  </div>

                   {/* Right side - Summary, loyalty info, and held bills */}
                  <div className="col-span-4 flex flex-col gap-2">
                    <Card className="bg-primary/5 border-primary">
                      <CardContent className="p-3 text-center">
                        <div className="text-xs text-muted-foreground uppercase">TOTAL</div>
                        <div className="text-2xl font-bold text-primary">
                          KES {total.toFixed(2)}
                        </div>
                        {loyalty.settings.enabled && total >= loyalty.settings.min_purchase_for_points && (
                          <div className="text-xs text-green-600 mt-1">
                            +{Math.floor(total / loyalty.settings.points_per_ksh)} pts earned
                          </div>
                        )}
                      </CardContent>
                    </Card>

                    {/* Loyalty Member Info */}
                    {currentLoyaltyMember && (
                      <Card className="border-accent">
                        <CardContent className="p-3">
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-xs font-bold uppercase text-primary">Loyalty Member</span>
                            <Badge variant="outline" className="text-[10px]">{currentLoyaltyMember.tier.toUpperCase()}</Badge>
                          </div>
                          <p className="text-sm font-semibold">{currentLoyaltyMember.customer_name}</p>
                          <p className="text-xs text-muted-foreground">{currentLoyaltyMember.phone_number}</p>
                          <div className="flex justify-between items-center mt-2 p-1.5 bg-muted rounded">
                            <span className="text-xs">Points Available</span>
                            <span className="text-sm font-bold text-primary">{currentLoyaltyMember.points_balance.toLocaleString()}</span>
                          </div>
                        </CardContent>
                      </Card>
                    )}

                    <BillHoldSystem 
                      currentBill={{ items: rows.filter(r => r.itemName), total: total, customerName: "" }}
                      heldBills={heldBills}
                      onHoldBill={holdBill}
                      onUnholdBill={loadHeldBill}
                    />
                  </div>
                </div>
              </div>
          </div>
        </TabsContent>

        {/* Reprint Tab */}
        <TabsContent value="reprint" className="flex-1 overflow-auto m-0 p-2">
          <ReprintReceipt />
        </TabsContent>

        {/* Uncomplicated Sales Tab */}
        <TabsContent value="uncomplicated" className="flex-1 overflow-hidden m-0">
          <UncomplicatedSales />
        </TabsContent>

        {/* Customer Amount Bill Tab */}
        <TabsContent value="amount-bill" className="flex-1 overflow-hidden m-0">
          <CustomerAmountBill />
        </TabsContent>

        {/* Unhold Tab */}
        <TabsContent value="unhold" className="flex-1 overflow-auto m-0 p-2">
          <UnholdBills onUnholdBill={loadHeldBill} />
        </TabsContent>

        {/* My Account Tab */}
        <TabsContent value="my-account" className="flex-1 overflow-auto m-0 p-2">
          <UserAccountSettings />
        </TabsContent>

        {/* EOD Tab */}
        <TabsContent value="eod" className="flex-1 overflow-auto m-0 p-2">
          <EODSubmissionForm onSubmit={handleEODComplete} />
        </TabsContent>

        {/* Bottom Action Buttons */}
        <div className="shrink-0 bg-card border-t p-2 no-print">
          <div className="flex gap-2 flex-wrap">
            <Button variant="outline" onClick={openCashDrawer} className="h-9 text-xs font-bold px-3 uppercase">
              <DollarSign className="h-4 w-4 mr-1" /> DRAWER
            </Button>
            <Button variant="outline" onClick={() => setShowExpenseDialog(true)} className="h-9 text-xs font-bold px-3 uppercase border-red-300 text-red-600 hover:bg-red-50">
              EXPENSE
            </Button>
            <div className="flex-1" />
            <Button variant="outline" onClick={deleteSelected} className="h-9 text-xs font-bold px-3 uppercase">
              <Trash2 className="h-4 w-4 mr-1" /> DELETE
            </Button>
            <Button variant="outline" onClick={() => holdBill()} disabled={total <= 0} className="h-9 text-xs font-bold px-3 uppercase">
              <Pause className="h-4 w-4 mr-1" /> HOLD
            </Button>
            <Button 
              onClick={() => {
                if (loyalty.settings.enabled && total >= 100) {
                  setShowLoyaltyPrompt(true);
                } else {
                  setShowPaymentDialog(true);
                }
              }}
              disabled={total <= 0}
              className="h-9 text-sm font-bold px-6 uppercase bg-emerald-600 hover:bg-emerald-700"
            >
              <Calculator className="h-4 w-4 mr-1" />
              PAY - KES {total.toFixed(2)}
            </Button>
          </div>
        </div>
      </Tabs>

      {/* Dialogs */}
      <LoyaltyPromptDialog
        open={showLoyaltyPrompt}
        onOpenChange={setShowLoyaltyPrompt}
        totalAmount={total}
        onContinue={(member) => {
          setCurrentLoyaltyMember(member);
          setShowLoyaltyPrompt(false);
          setShowPaymentDialog(true);
        }}
      />
      <PaymentCalculator
        open={showPaymentDialog}
        onOpenChange={setShowPaymentDialog}
        total={total}
        onPayment={handlePayment}
        defaultMethod={paymentMethod}
        loyaltyMember={currentLoyaltyMember}
        loyaltySettings={loyalty.settings.enabled ? { redemption_rate: loyalty.settings.redemption_rate, min_redemption: loyalty.settings.min_redemption, max_redemption_per_transaction: loyalty.settings.max_redemption_per_transaction, allow_partial_redemption: loyalty.settings.allow_partial_redemption } : null}
      />
      <ExpenseDialog open={showExpenseDialog} onOpenChange={setShowExpenseDialog} onSuccess={() => {}} />
      <SaleCompleteDialog open={showSaleCompleteDialog} onOpenChange={setShowSaleCompleteDialog} totalAmount={lastSaleDetails?.totalAmount || 0} amountReceived={lastSaleDetails?.amountReceived || 0} paymentMethod={lastSaleDetails?.paymentMethod || 'cash'} onNextCustomer={handleNextCustomer} />
      <ItemSearchGrid open={showInventorySearch} onOpenChange={setShowInventorySearch} onSelectProduct={addProductToCart} pricingMode={pricingMode} />
      <ReceiptPrint open={showReceipt} onClose={() => setShowReceipt(false)} items={lastSaleDetails?.items || []} totalAmount={lastSaleDetails?.totalAmount || 0} amountReceived={lastSaleDetails?.amountReceived || 0} paymentMethod={lastSaleDetails?.paymentMethod || 'cash'} cashierName={profile?.full_name || 'Cashier'} companyName={selectedCompany?.name || 'GB PAWA POS'} receiptNumber={lastSaleDetails?.receiptNumber || ''} autoPrint={true} />
      <MpesaSmsNotification />
    </div>
  );
};

export default NewCashierDashboard;
