import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Banknote, Smartphone, Building2, SplitSquareHorizontal, Gift, Percent, Send } from 'lucide-react';
import { LoyaltyMember } from '@/hooks/useLoyalty';
import { money, moneySub, moneyAdd, moneyPercent, formatMoney } from '@/lib/money';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

interface PaymentCalculatorProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  total: number;
  onPayment: (method: 'cash' | 'mpesa' | 'bank' | 'loyalty', amountReceived: number, extras?: { discount?: number; loyaltyPointsUsed?: number; loyaltyMemberId?: string }) => void;
  defaultMethod?: 'cash' | 'mpesa' | 'bank';
  loyaltyMember?: LoyaltyMember | null;
  loyaltySettings?: { redemption_rate: number; min_redemption: number; max_redemption_per_transaction?: number; allow_partial_redemption?: boolean } | null;
}

export const PaymentCalculator: React.FC<PaymentCalculatorProps> = ({
  open,
  onOpenChange,
  total,
  onPayment,
  defaultMethod = 'cash',
  loyaltyMember,
  loyaltySettings,
}) => {
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'mpesa' | 'bank' | 'loyalty'>(defaultMethod);
  const [amountReceived, setAmountReceived] = useState('');
  const [mpesaOption, setMpesaOption] = useState<'stk' | 'await'>('stk');
  const [bankReference, setBankReference] = useState('');
  const [splitMode, setSplitMode] = useState(false);
  const [splitCash, setSplitCash] = useState('');
  const [splitMpesa, setSplitMpesa] = useState('');
  const [splitBank, setSplitBank] = useState('');
  const [discountPercent, setDiscountPercent] = useState('');
  const [discountAmount, setDiscountAmount] = useState('');
  const [showDiscount, setShowDiscount] = useState(false);
  const [loyaltyPointsToUse, setLoyaltyPointsToUse] = useState('');
  const [stkDialogOpen, setStkDialogOpen] = useState(false);
  const [stkPhone, setStkPhone] = useState('');
  const [stkSending, setStkSending] = useState(false);
  const { toast } = useToast();

  const handleSendStk = async () => {
    const phone = stkPhone.trim().replace(/\s/g, '');
    if (!/^(?:\+?254|0)?[17]\d{8}$/.test(phone)) {
      toast({ title: 'INVALID PHONE', description: 'Enter a valid Safaricom number', variant: 'destructive' });
      return;
    }
    setStkSending(true);
    try {
      const ref = `POS-${Date.now()}`;
      const { data, error } = await supabase.functions.invoke('mpesa-stk-push', {
        body: {
          phone_number: phone,
          amount: Math.round(effectiveTotal),
          reference_number: ref,
          reference_type: 'sale',
          description: 'POS Sale',
        },
      });
      if (error) throw error;
      if (!data?.success) throw new Error(data?.error || 'STK Push failed');
      toast({ title: 'STK PUSH SENT', description: `Prompt sent to ${phone}` });
      setStkDialogOpen(false);
      setStkPhone('');
    } catch (e: any) {
      toast({ title: 'STK PUSH FAILED', description: e?.message || 'Try again', variant: 'destructive' });
    } finally {
      setStkSending(false);
    }
  };

  React.useEffect(() => {
    setPaymentMethod(defaultMethod);
  }, [defaultMethod]);

  const discount = money(parseFloat(discountAmount) || (parseFloat(discountPercent) ? moneyPercent(total, parseFloat(discountPercent)) : 0));
  const effectiveTotal = money(Math.max(0, moneySub(total, discount)));

  const loyaltyPointsValue = loyaltySettings && loyaltyMember
    ? (parseInt(loyaltyPointsToUse) || 0) / loyaltySettings.redemption_rate
    : 0;

  const getSplitTotal = () => {
    return money((parseFloat(splitCash) || 0) + (parseFloat(splitMpesa) || 0) + (parseFloat(splitBank) || 0));
  };

  const payableAfterLoyalty = paymentMethod === 'loyalty'
    ? Math.max(0, effectiveTotal - loyaltyPointsValue)
    : effectiveTotal;

  const balance = money(splitMode
    ? moneySub(getSplitTotal(), effectiveTotal)
    : moneySub(parseFloat(amountReceived) || 0, payableAfterLoyalty));

  const isValidLoyaltyPayment = () => {
    if (!loyaltyMember || !loyaltySettings) return false;
    const pts = parseInt(loyaltyPointsToUse) || 0;
    if (pts < loyaltySettings.min_redemption) return false;
    if (pts > loyaltyMember.points_balance) return false;
    if (payableAfterLoyalty > 0) {
      return parseFloat(amountReceived) >= payableAfterLoyalty;
    }
    return true;
  };

  const isValidPayment = splitMode
    ? getSplitTotal() >= effectiveTotal
    : paymentMethod === 'loyalty'
      ? isValidLoyaltyPayment()
      : parseFloat(amountReceived) >= effectiveTotal;

  const handlePayment = () => {
    if (isValidPayment) {
      const finalAmount = splitMode ? getSplitTotal() : paymentMethod === 'loyalty'
        ? (parseFloat(amountReceived) || 0) + loyaltyPointsValue
        : parseFloat(amountReceived);
      const finalMethod = splitMode ? 'cash' : paymentMethod;
      onPayment(finalMethod, finalAmount, {
        discount: discount > 0 ? discount : undefined,
        loyaltyPointsUsed: paymentMethod === 'loyalty' ? (parseInt(loyaltyPointsToUse) || 0) : undefined,
        loyaltyMemberId: loyaltyMember?.id,
      });
      onOpenChange(false);
      setAmountReceived('');
      setSplitCash('');
      setSplitMpesa('');
      setSplitBank('');
      setSplitMode(false);
      setDiscountPercent('');
      setDiscountAmount('');
      setShowDiscount(false);
      setLoyaltyPointsToUse('');
    }
  };

  return (
    <>
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-sm uppercase font-semibold">PROCESS PAYMENT</DialogTitle>
        </DialogHeader>

        <div className="space-y-3">
          <div className="text-center p-3 bg-primary/10 rounded-lg">
            <div className="text-xs text-muted-foreground uppercase">TOTAL AMOUNT</div>
            <div className="text-2xl font-bold text-primary">KES {formatMoney(total)}</div>
            {discount > 0 && (
              <div className="text-xs text-green-600 mt-1">
                DISCOUNT: -KES {formatMoney(discount)} | PAYABLE: KES {formatMoney(effectiveTotal)}
              </div>
            )}
          </div>

          {/* Discount Toggle */}
          <div className="flex items-center justify-between p-2 bg-muted rounded">
            <span className="text-xs uppercase font-semibold flex items-center gap-1">
              <Percent className="h-3 w-3" /> DISCOUNT
            </span>
            <Button
              variant={showDiscount ? 'default' : 'outline'}
              size="sm"
              onClick={() => setShowDiscount(!showDiscount)}
              className="h-7 text-xs uppercase"
            >
              {showDiscount ? 'ON' : 'OFF'}
            </Button>
          </div>

          {showDiscount && (
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label className="text-xs uppercase">DISCOUNT %</Label>
                <Input
                  type="number"
                  value={discountPercent}
                  onChange={(e) => { setDiscountPercent(e.target.value); setDiscountAmount(''); }}
                  placeholder="0"
                  className="h-8 text-xs font-mono"
                  min="0"
                  max="100"
                />
              </div>
              <div>
                <Label className="text-xs uppercase">DISCOUNT KES</Label>
                <Input
                  type="number"
                  value={discountAmount}
                  onChange={(e) => { setDiscountAmount(e.target.value); setDiscountPercent(''); }}
                  placeholder="0.00"
                  className="h-8 text-xs font-mono"
                  min="0"
                />
              </div>
            </div>
          )}

          {/* Loyalty Member Badge */}
          {loyaltyMember && (
            <div className="p-2 bg-accent/50 rounded flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Gift className="h-4 w-4 text-primary" />
                <div>
                  <p className="text-xs font-bold">{loyaltyMember.customer_name}</p>
                  <p className="text-xs text-muted-foreground">{loyaltyMember.points_balance} pts available</p>
                </div>
              </div>
              <Badge variant="outline" className="text-xs">{loyaltyMember.tier.toUpperCase()}</Badge>
            </div>
          )}

          {/* Split Toggle */}
          <div className="flex items-center justify-between p-2 bg-muted rounded">
            <span className="text-xs uppercase font-semibold">SPLIT PAYMENT</span>
            <Button
              variant={splitMode ? 'default' : 'outline'}
              size="sm"
              onClick={() => setSplitMode(!splitMode)}
              className="h-7 text-xs uppercase"
            >
              <SplitSquareHorizontal className="h-3 w-3 mr-1" />
              {splitMode ? 'ENABLED' : 'DISABLED'}
            </Button>
          </div>

          {!splitMode ? (
            <>
              {/* Payment Methods */}
              <div className={`grid ${loyaltyMember ? 'grid-cols-4' : 'grid-cols-3'} gap-2`}>
                <Button
                  variant={paymentMethod === 'cash' ? 'default' : 'outline'}
                  onClick={() => setPaymentMethod('cash')}
                  className="h-12 flex flex-col gap-1"
                >
                  <Banknote className="h-4 w-4" />
                  <span className="text-xs">CASH</span>
                </Button>
                <Button
                  variant={paymentMethod === 'mpesa' ? 'default' : 'outline'}
                  onClick={() => setPaymentMethod('mpesa')}
                  className="h-12 flex flex-col gap-1"
                >
                  <Smartphone className="h-4 w-4" />
                  <span className="text-xs">M-PESA</span>
                </Button>
                <Button
                  variant={paymentMethod === 'bank' ? 'default' : 'outline'}
                  onClick={() => setPaymentMethod('bank')}
                  className="h-12 flex flex-col gap-1"
                >
                  <Building2 className="h-4 w-4" />
                  <span className="text-xs">BANK</span>
                </Button>
                {loyaltyMember && (
                  <Button
                    variant={paymentMethod === 'loyalty' ? 'default' : 'outline'}
                    onClick={() => setPaymentMethod('loyalty')}
                    className="h-12 flex flex-col gap-1"
                  >
                    <Gift className="h-4 w-4" />
                    <span className="text-xs">LOYALTY</span>
                  </Button>
                )}
              </div>

              {/* Loyalty Payment */}
              {paymentMethod === 'loyalty' && loyaltyMember && loyaltySettings && (
                <Card className="border-primary/30">
                  <CardContent className="p-3 space-y-2">
                    <Label className="text-xs uppercase">POINTS TO REDEEM (MIN {loyaltySettings.min_redemption})</Label>
                    <Input
                      type="number"
                      value={loyaltyPointsToUse}
                      onChange={(e) => setLoyaltyPointsToUse(e.target.value)}
                      placeholder={`Max: ${loyaltyMember.points_balance}`}
                      className="h-8 text-xs font-mono"
                      max={loyaltyMember.points_balance}
                      min={loyaltySettings.min_redemption}
                    />
                    <div className="text-xs text-muted-foreground">
                      = KES {formatMoney(loyaltyPointsValue)} | Remaining: KES {formatMoney(payableAfterLoyalty)}
                    </div>
                    {payableAfterLoyalty > 0 && (
                      <div>
                        <Label className="text-xs uppercase">PAY REMAINING (CASH)</Label>
                        <Input
                          type="number"
                          value={amountReceived}
                          onChange={(e) => setAmountReceived(e.target.value)}
                          placeholder="Enter amount"
                          className="h-8 text-xs font-mono"
                        />
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}

              {/* M-Pesa Options */}
              {paymentMethod === 'mpesa' && (
                <Card className="border-green-200 dark:border-green-800">
                  <CardContent className="p-3 space-y-2">
                    <Label className="text-xs uppercase">M-PESA OPTION</Label>
                    <div className="grid grid-cols-2 gap-2">
                      <Button variant={mpesaOption === 'stk' ? 'default' : 'outline'} onClick={() => { setMpesaOption('stk'); setStkDialogOpen(true); }} className="h-8 text-xs">STK PUSH</Button>
                      <Button variant={mpesaOption === 'await' ? 'default' : 'outline'} onClick={() => setMpesaOption('await')} className="h-8 text-xs">AWAIT DASHBOARD</Button>
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Bank Reference */}
              {paymentMethod === 'bank' && (
                <Card className="border-blue-200 dark:border-blue-800">
                  <CardContent className="p-3 space-y-2">
                    <Label className="text-xs uppercase">REFERENCE NUMBER *</Label>
                    <Input value={bankReference} onChange={(e) => setBankReference(e.target.value)} placeholder="Enter bank reference" className="h-8 text-xs" />
                  </CardContent>
                </Card>
              )}

              {/* Amount Received (for non-loyalty or when loyalty doesn't cover full amount) */}
              {paymentMethod !== 'loyalty' && (
                <div>
                  <Label className="text-xs uppercase">AMOUNT RECEIVED</Label>
                  <Input
                    type="number"
                    step="0.01"
                    value={amountReceived}
                    onChange={(e) => setAmountReceived(e.target.value)}
                    placeholder="Enter amount"
                    className="h-9 text-lg font-mono"
                    autoFocus
                  />
                </div>
              )}
            </>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <Label className="text-xs uppercase flex items-center gap-1"><Banknote className="h-3 w-3" /> CASH</Label>
                  <Input type="number" value={splitCash} onChange={(e) => setSplitCash(e.target.value)} placeholder="0.00" className="h-8 text-xs font-mono" />
                </div>
                <div>
                  <Label className="text-xs uppercase flex items-center gap-1"><Smartphone className="h-3 w-3" /> M-PESA</Label>
                  <Input type="number" value={splitMpesa} onChange={(e) => setSplitMpesa(e.target.value)} placeholder="0.00" className="h-8 text-xs font-mono" />
                </div>
                <div>
                  <Label className="text-xs uppercase flex items-center gap-1"><Building2 className="h-3 w-3" /> BANK</Label>
                  <Input type="number" value={splitBank} onChange={(e) => setSplitBank(e.target.value)} placeholder="0.00" className="h-8 text-xs font-mono" />
                </div>
              </div>
              <div className="text-center p-2 bg-muted rounded">
                <span className="text-xs text-muted-foreground">SPLIT TOTAL: </span>
                <span className="font-bold">KES {formatMoney(getSplitTotal())}</span>
              </div>
            </div>
          )}

          {/* Balance Display */}
          {(amountReceived || splitMode || (paymentMethod === 'loyalty' && loyaltyPointsToUse)) && (
            <div className={`p-3 rounded-lg ${balance >= 0 ? 'bg-green-100 dark:bg-green-900/30' : 'bg-red-100 dark:bg-red-900/30'}`}>
              <div className="flex justify-between items-center">
                <span className="text-xs uppercase font-semibold">{balance >= 0 ? 'CHANGE' : 'SHORT'}</span>
                <div className={`text-xl font-bold ${balance >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                  KES {formatMoney(Math.abs(balance))}
                </div>
              </div>
            </div>
          )}

          <div className="flex gap-2 pt-2">
            <Button onClick={handlePayment} disabled={!isValidPayment} className="flex-1 h-10 uppercase font-semibold">
              COMPLETE PAYMENT
            </Button>
            <Button variant="outline" onClick={() => onOpenChange(false)} className="uppercase">CANCEL</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>

    <Dialog open={stkDialogOpen} onOpenChange={setStkDialogOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-sm uppercase">SEND STK PUSH</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="text-center p-2 bg-primary/10 rounded">
              <div className="text-xs uppercase text-muted-foreground">AMOUNT</div>
              <div className="text-lg font-bold text-primary">KES {formatMoney(effectiveTotal)}</div>
            </div>
            <div>
              <Label className="text-xs uppercase">CUSTOMER PHONE NUMBER</Label>
              <Input
                type="tel"
                value={stkPhone}
                onChange={(e) => setStkPhone(e.target.value)}
                placeholder="07XXXXXXXX"
                className="h-10 text-base font-mono"
                autoFocus
              />
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setStkDialogOpen(false)} disabled={stkSending} className="flex-1 uppercase">CANCEL</Button>
              <Button onClick={handleSendStk} disabled={stkSending || !stkPhone} className="flex-1 uppercase">
                <Send className="h-3 w-3 mr-1" />
                {stkSending ? 'SENDING...' : 'SEND'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
};
