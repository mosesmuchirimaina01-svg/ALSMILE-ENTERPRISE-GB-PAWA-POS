import React, { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { CheckCircle, XCircle, Smartphone, User, Phone, Hash, DollarSign } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';

interface MpesaSmsPayment {
  id: string;
  transaction_code: string;
  amount: number;
  phone_number: string;
  customer_name: string | null;
  account_reference: string | null;
  match_status: string;
  matched_sale_id: string | null;
  payment_status: string;
}

interface MpesaSmsNotificationProps {
  onPaymentConfirmed?: (payment: MpesaSmsPayment) => void;
}

export const MpesaSmsNotification: React.FC<MpesaSmsNotificationProps> = ({ onPaymentConfirmed }) => {
  const { selectedCompany } = useAuth();
  const { toast } = useToast();
  const [incomingPayment, setIncomingPayment] = useState<MpesaSmsPayment | null>(null);
  const [showDialog, setShowDialog] = useState(false);

  useEffect(() => {
    if (!selectedCompany?.id) return;

    const channel = supabase
      .channel('cashier-mpesa-sms')
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'parsed_mpesa_payments',
        filter: `company_id=eq.${selectedCompany.id}`,
      }, (payload) => {
        const payment = payload.new as MpesaSmsPayment;
        setIncomingPayment(payment);
        setShowDialog(true);

        toast({
          title: '📱 M-PESA PAYMENT RECEIVED',
          description: `KES ${Number(payment.amount).toLocaleString()} from ${payment.customer_name || payment.phone_number}`,
        });
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [selectedCompany?.id]);

  const handleConfirm = async () => {
    if (!incomingPayment || !selectedCompany?.id) return;

    if (incomingPayment.matched_sale_id) {
      await supabase.from('sales').update({
        payment_status: 'paid',
        payment_method: 'mpesa',
      }).eq('id', incomingPayment.matched_sale_id);
    }

    await supabase.from('parsed_mpesa_payments').update({
      payment_status: 'confirmed',
    }).eq('id', incomingPayment.id);

    await supabase.from('mpesa_sms_audit_logs').insert({
      company_id: selectedCompany.id,
      event_type: 'payment_confirmed',
      parsed_payment_id: incomingPayment.id,
      event_data: { confirmed_by: 'cashier' },
    });

    toast({ title: '✅ PAYMENT CONFIRMED', description: `Transaction ${incomingPayment.transaction_code} confirmed.` });
    onPaymentConfirmed?.(incomingPayment);
    setShowDialog(false);
    setIncomingPayment(null);
  };

  const handleReject = async () => {
    if (!incomingPayment || !selectedCompany?.id) return;

    await supabase.from('parsed_mpesa_payments').update({
      payment_status: 'rejected',
    }).eq('id', incomingPayment.id);

    await supabase.from('mpesa_sms_audit_logs').insert({
      company_id: selectedCompany.id,
      event_type: 'payment_rejected',
      parsed_payment_id: incomingPayment.id,
      event_data: { rejected_by: 'cashier' },
    });

    setShowDialog(false);
    setIncomingPayment(null);
  };

  if (!incomingPayment) return null;

  return (
    <Dialog open={showDialog} onOpenChange={setShowDialog}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="text-sm uppercase font-bold flex items-center gap-2">
            <Smartphone className="h-4 w-4 text-green-600" />
            M-PESA PAYMENT RECEIVED
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-3">
          <div className="text-center p-4 bg-green-50 dark:bg-green-950 rounded-lg border border-green-200 dark:border-green-800">
            <p className="text-xs text-muted-foreground uppercase">AMOUNT</p>
            <p className="text-2xl font-bold text-green-600">KES {Number(incomingPayment.amount).toLocaleString()}</p>
          </div>

          <div className="space-y-2">
            {incomingPayment.account_reference && (
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1 text-muted-foreground"><Hash className="h-3 w-3" /> INVOICE</span>
                <span className="font-mono font-bold">{incomingPayment.account_reference}</span>
              </div>
            )}
            {incomingPayment.customer_name && (
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1 text-muted-foreground"><User className="h-3 w-3" /> CUSTOMER</span>
                <span className="font-bold">{incomingPayment.customer_name}</span>
              </div>
            )}
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-1 text-muted-foreground"><Phone className="h-3 w-3" /> PHONE</span>
              <span className="font-mono">{incomingPayment.phone_number}</span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-1 text-muted-foreground"><DollarSign className="h-3 w-3" /> CODE</span>
              <Badge variant="outline" className="font-mono text-[10px] text-green-600">{incomingPayment.transaction_code}</Badge>
            </div>
          </div>

          <div className="text-center">
            {incomingPayment.match_status === 'matched' ? (
              <Badge className="bg-green-600 text-xs">✓ INVOICE MATCHED</Badge>
            ) : (
              <Badge variant="destructive" className="text-xs">⚠ NO INVOICE MATCH</Badge>
            )}
          </div>
        </div>

        <DialogFooter className="flex gap-2">
          <Button variant="outline" onClick={handleReject} className="flex-1 text-xs uppercase">
            <XCircle className="h-4 w-4 mr-1" /> REJECT
          </Button>
          <Button onClick={handleConfirm} className="flex-1 text-xs uppercase bg-green-600 hover:bg-green-700">
            <CheckCircle className="h-4 w-4 mr-1" /> CONFIRM
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default MpesaSmsNotification;
