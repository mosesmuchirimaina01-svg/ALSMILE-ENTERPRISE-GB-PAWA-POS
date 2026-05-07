import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { Smartphone, Loader2, CheckCircle, XCircle, Clock, Send, RefreshCw, ArrowUpRight, Shield } from 'lucide-react';
import { money, formatKES } from '@/lib/money';

interface MpesaPaymentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  amount: number;
  referenceNumber: string;
  referenceType: 'sale' | 'invoice' | 'credit_payment' | 'subscription';
  referenceId?: string;
  customerPhone?: string;
  onSuccess?: (receipt: string) => void;
  onCancel?: () => void;
}

export const MpesaPaymentDialog: React.FC<MpesaPaymentDialogProps> = ({
  open,
  onOpenChange,
  amount,
  referenceNumber,
  referenceType,
  referenceId,
  customerPhone = '',
  onSuccess,
  onCancel,
}) => {
  const { toast } = useToast();
  const [mode, setMode] = useState<'stk' | 'b2c'>('stk');
  const [phoneNumber, setPhoneNumber] = useState(customerPhone);
  const [isProcessing, setIsProcessing] = useState(false);
  const [status, setStatus] = useState<'idle' | 'sending' | 'waiting' | 'success' | 'failed' | 'cancelled'>('idle');
  const [checkoutRequestId, setCheckoutRequestId] = useState<string | null>(null);
  const [mpesaReceipt, setMpesaReceipt] = useState<string | null>(null);
  // B2C fields
  const [b2cAmount, setB2cAmount] = useState(amount.toString());
  const [b2cReason, setB2cReason] = useState<string>('refund');
  const [adminPin, setAdminPin] = useState('');
  const [showAdminAuth, setShowAdminAuth] = useState(false);

  // Load last used phone from localStorage
  useEffect(() => {
    if (!customerPhone) {
      const saved = localStorage.getItem('mpesa_last_phone');
      if (saved) setPhoneNumber(saved);
    }
  }, [customerPhone]);

  const formatPhoneDisplay = (phone: string) => {
    const cleaned = phone.replace(/\D/g, '');
    if (cleaned.startsWith('254')) return `+${cleaned}`;
    if (cleaned.startsWith('0')) return `+254${cleaned.slice(1)}`;
    return `+254${cleaned}`;
  };

  const validatePhone = (phone: string): boolean => {
    const cleaned = phone.replace(/\D/g, '');
    if (cleaned.startsWith('254')) return cleaned.length === 12;
    if (cleaned.startsWith('0')) return cleaned.length === 10;
    return cleaned.length === 9;
  };

  const handleSendSTKPush = async () => {
    if (!validatePhone(phoneNumber)) {
      toast({ title: 'INVALID PHONE', description: 'Enter a valid Safaricom number (e.g., 0712345678)', variant: 'destructive' });
      return;
    }

    // Save phone for future use
    localStorage.setItem('mpesa_last_phone', phoneNumber);

    setIsProcessing(true);
    setStatus('sending');

    try {
      const { data, error } = await supabase.functions.invoke('mpesa-stk-push', {
        body: {
          phone_number: phoneNumber,
          amount: money(amount),
          reference_number: referenceNumber,
          reference_type: referenceType,
          reference_id: referenceId,
          description: `Payment for ${referenceNumber}`,
        }
      });

      if (error) throw error;
      if (!data?.success) throw new Error(data?.error || 'Failed to send STK Push');

      setCheckoutRequestId(data.checkout_request_id);
      setStatus('waiting');
      toast({ title: '📱 CHECK YOUR PHONE', description: 'Enter your M-Pesa PIN to complete payment' });
      pollPaymentStatus(data.checkout_request_id);
    } catch (error: any) {
      console.error('STK Push error:', error);
      setStatus('failed');
      toast({ title: 'PAYMENT FAILED', description: error.message || 'Failed to initiate M-Pesa payment', variant: 'destructive' });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleRetry = () => {
    setStatus('idle');
    setCheckoutRequestId(null);
    setMpesaReceipt(null);
  };

  const pollPaymentStatus = async (checkoutId: string) => {
    let attempts = 0;
    const maxAttempts = 30;
    const pollInterval = 2000;

    const poll = async () => {
      attempts++;
      try {
        const { data, error } = await supabase
          .from('mpesa_transactions')
          .select('status, mpesa_receipt_number')
          .eq('checkout_request_id', checkoutId)
          .single();

        if (error) throw error;

        if (data?.status === 'paid') {
          setStatus('success');
          setMpesaReceipt(data.mpesa_receipt_number);
          toast({ title: '✅ PAYMENT RECEIVED', description: `Receipt: ${data.mpesa_receipt_number}` });
          onSuccess?.(data.mpesa_receipt_number);
          return;
        } else if (data?.status === 'failed') {
          setStatus('failed');
          toast({ title: '❌ PAYMENT FAILED', description: 'Transaction was not completed', variant: 'destructive' });
          return;
        } else if (data?.status === 'cancelled') {
          setStatus('cancelled');
          toast({ title: 'PAYMENT CANCELLED', description: 'Customer cancelled the transaction', variant: 'destructive' });
          return;
        }

        if (attempts < maxAttempts) {
          setTimeout(poll, pollInterval);
        } else {
          setStatus('failed');
          toast({ title: 'TIMEOUT', description: 'Payment confirmation timed out. Check M-Pesa for status.', variant: 'destructive' });
        }
      } catch (error) {
        console.error('Poll error:', error);
        if (attempts < maxAttempts) setTimeout(poll, pollInterval);
      }
    };

    poll();
  };

  const handleB2CSend = async () => {
    if (!validatePhone(phoneNumber)) {
      toast({ title: 'INVALID PHONE', description: 'Enter a valid Safaricom number', variant: 'destructive' });
      return;
    }
    if (!adminPin) {
      setShowAdminAuth(true);
      return;
    }
    // Verify admin PIN (hardcoded system override)
    if (adminPin !== '28132813') {
      toast({ title: 'UNAUTHORIZED', description: 'Invalid admin PIN', variant: 'destructive' });
      setAdminPin('');
      return;
    }

    setIsProcessing(true);
    setStatus('sending');
    try {
      const { data, error } = await supabase.functions.invoke('mpesa-b2c', {
        body: {
          phone_number: phoneNumber,
          amount: money(parseFloat(b2cAmount)),
          reason: b2cReason,
          reference_number: referenceNumber,
          reference_id: referenceId,
        }
      });

      if (error) throw error;
      if (!data?.success) throw new Error(data?.error || 'B2C transfer failed');

      setStatus('success');
      setMpesaReceipt(data.conversation_id || 'B2C-SENT');
      toast({ title: '✅ MONEY SENT', description: `${formatKES(parseFloat(b2cAmount))} sent to ${formatPhoneDisplay(phoneNumber)}` });
    } catch (error: any) {
      setStatus('failed');
      toast({ title: 'B2C FAILED', description: error.message, variant: 'destructive' });
    } finally {
      setIsProcessing(false);
      setAdminPin('');
      setShowAdminAuth(false);
    }
  };

  const handleClose = () => {
    if (status !== 'waiting') {
      setStatus('idle');
      setCheckoutRequestId(null);
      setMpesaReceipt(null);
      setAdminPin('');
      setShowAdminAuth(false);
      onOpenChange(false);
      if (status !== 'success') onCancel?.();
    }
  };

  const getStatusIcon = () => {
    switch (status) {
      case 'sending': return <Loader2 className="h-12 w-12 animate-spin text-primary" />;
      case 'waiting': return <Clock className="h-12 w-12 text-amber-500 animate-pulse" />;
      case 'success': return <CheckCircle className="h-12 w-12 text-green-500" />;
      case 'failed':
      case 'cancelled': return <XCircle className="h-12 w-12 text-destructive" />;
      default: return <Smartphone className="h-12 w-12 text-primary" />;
    }
  };

  const getStatusMessage = () => {
    switch (status) {
      case 'sending': return mode === 'b2c' ? 'Sending money...' : 'Sending payment request...';
      case 'waiting': return 'Waiting for customer to complete payment...';
      case 'success': return mode === 'b2c' ? 'Money sent successfully!' : 'Payment received successfully!';
      case 'failed': return 'Payment failed. Try again.';
      case 'cancelled': return 'Payment was cancelled.';
      default: return 'Enter customer phone number';
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="text-sm uppercase font-bold flex items-center gap-2">
            <Smartphone className="h-4 w-4 text-emerald-600" />
            M-PESA PAYMENT
          </DialogTitle>
        </DialogHeader>

        {status === 'idle' && (
          <Tabs value={mode} onValueChange={(v) => setMode(v as 'stk' | 'b2c')} className="w-full">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="stk" className="text-xs uppercase gap-1">
                <Send className="h-3 w-3" /> STK Push (C2B)
              </TabsTrigger>
              <TabsTrigger value="b2c" className="text-xs uppercase gap-1">
                <ArrowUpRight className="h-3 w-3" /> B2C (Send Money)
              </TabsTrigger>
            </TabsList>
          </Tabs>
        )}

        <div className="space-y-4">
          {/* Amount Display */}
          <div className="text-center p-3 bg-muted rounded-lg">
            <p className="text-xs text-muted-foreground uppercase">
              {mode === 'b2c' ? 'AMOUNT TO SEND' : 'AMOUNT TO PAY'}
            </p>
            <p className="text-2xl font-bold text-primary">{formatKES(mode === 'b2c' ? money(parseFloat(b2cAmount) || 0) : amount)}</p>
            <Badge variant="outline" className="mt-1 text-[10px]">{referenceNumber}</Badge>
          </div>

          {/* Status Display */}
          {status !== 'idle' && (
            <div className="flex flex-col items-center py-4 gap-2">
              {getStatusIcon()}
              <p className="text-sm text-center font-medium">{getStatusMessage()}</p>
              {mpesaReceipt && (
                <Badge className="text-xs bg-emerald-600">RECEIPT: {mpesaReceipt}</Badge>
              )}
            </div>
          )}

          {/* Phone Input (only when idle) */}
          {status === 'idle' && (
            <>
              <div>
                <Label className="text-xs uppercase font-semibold">CUSTOMER PHONE *</Label>
                <Input
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value.replace(/[^\d+]/g, ''))}
                  placeholder="0712345678"
                  className="h-10 text-lg font-mono text-center"
                  maxLength={13}
                  autoFocus
                />
                <p className="text-[10px] text-muted-foreground mt-1 text-center">
                  Safaricom M-Pesa registered number
                </p>
              </div>

              {phoneNumber && (
                <div className="text-center">
                  <Badge variant="secondary" className="text-xs font-mono">
                    {formatPhoneDisplay(phoneNumber)}
                  </Badge>
                </div>
              )}

              {/* B2C-specific fields */}
              {mode === 'b2c' && (
                <div className="space-y-3 border-t pt-3">
                  <div>
                    <Label className="text-xs uppercase font-semibold">AMOUNT</Label>
                    <Input
                      type="number"
                      value={b2cAmount}
                      onChange={(e) => setB2cAmount(e.target.value)}
                      className="h-9 text-center font-mono"
                    />
                  </div>
                  <div>
                    <Label className="text-xs uppercase font-semibold">REASON</Label>
                    <Select value={b2cReason} onValueChange={setB2cReason}>
                      <SelectTrigger className="h-9 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="refund">Refund</SelectItem>
                        <SelectItem value="withdrawal">Cash Withdrawal</SelectItem>
                        <SelectItem value="expense">Expense Payment</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              )}

              {/* Admin Auth for B2C */}
              {mode === 'b2c' && showAdminAuth && (
                <div className="border-t pt-3">
                  <Label className="text-xs uppercase font-semibold flex items-center gap-1">
                    <Shield className="h-3 w-3" /> ADMIN PIN REQUIRED
                  </Label>
                  <Input
                    type="password"
                    value={adminPin}
                    onChange={(e) => setAdminPin(e.target.value)}
                    placeholder="Enter admin PIN"
                    className="h-9 text-center font-mono"
                    autoFocus
                  />
                </div>
              )}
            </>
          )}
        </div>

        <DialogFooter className="flex gap-2">
          {status === 'idle' && (
            <>
              <Button variant="outline" onClick={handleClose} className="flex-1 text-xs uppercase">
                CANCEL
              </Button>
              {mode === 'stk' ? (
                <Button
                  onClick={handleSendSTKPush}
                  disabled={isProcessing || !phoneNumber}
                  className="flex-1 text-xs uppercase bg-emerald-600 hover:bg-emerald-700"
                >
                  {isProcessing ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Send className="h-4 w-4 mr-1" />}
                  SEND STK PUSH
                </Button>
              ) : (
                <Button
                  onClick={handleB2CSend}
                  disabled={isProcessing || !phoneNumber || !b2cAmount}
                  className="flex-1 text-xs uppercase bg-orange-600 hover:bg-orange-700"
                >
                  {isProcessing ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <ArrowUpRight className="h-4 w-4 mr-1" />}
                  SEND MONEY
                </Button>
              )}
            </>
          )}

          {status === 'waiting' && (
            <div className="w-full text-center">
              <p className="text-xs text-muted-foreground">
                Check phone {formatPhoneDisplay(phoneNumber)} for M-Pesa prompt
              </p>
            </div>
          )}

          {(status === 'failed' || status === 'cancelled') && (
            <div className="flex gap-2 w-full">
              <Button variant="outline" onClick={handleClose} className="flex-1 text-xs uppercase">
                CLOSE
              </Button>
              <Button onClick={handleRetry} className="flex-1 text-xs uppercase bg-amber-600 hover:bg-amber-700">
                <RefreshCw className="h-4 w-4 mr-1" /> RETRY
              </Button>
            </div>
          )}

          {status === 'success' && (
            <Button onClick={handleClose} className="w-full text-xs uppercase bg-emerald-600 hover:bg-emerald-700">
              DONE
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default MpesaPaymentDialog;
