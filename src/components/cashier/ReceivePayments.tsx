import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { DollarSign, Plus, CreditCard, Phone, Building } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { format } from 'date-fns';
import { money, formatMoney } from '@/lib/money';

interface CustomerPayment {
  id: string;
  customer_name: string;
  amount: number;
  payment_method: string;
  reference_number: string | null;
  notes: string | null;
  created_at: string;
}

export const ReceivePayments: React.FC = () => {
  const { profile } = useAuth();
  const { toast } = useToast();
  const [payments, setPayments] = useState<CustomerPayment[]>([]);
  const [loading, setLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Form state
  const [customerName, setCustomerName] = useState('');
  const [amount, setAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (profile?.company_id) {
      fetchPayments();
    }
  }, [profile]);

  const fetchPayments = async () => {
    if (!profile?.company_id) return;

    setLoading(true);
    try {
      const today = new Date().toISOString().split('T')[0];
      const { data, error } = await supabase
        .from('customer_payments')
        .select('*')
        .eq('company_id', profile.company_id)
        .gte('created_at', `${today}T00:00:00`)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setPayments(data || []);
    } catch (error) {
      console.error('Error fetching payments:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async () => {
    if (!profile?.id || !profile?.company_id) return;
    if (!customerName.trim() || !amount) {
      toast({
        title: "ERROR",
        description: "Customer name and amount are required",
        variant: "destructive",
      });
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await supabase
        .from('customer_payments')
        .insert({
          company_id: profile.company_id,
          customer_name: customerName.trim(),
          amount: money(parseFloat(amount)),
          payment_method: paymentMethod,
          reference_number: referenceNumber || null,
          received_by: profile.id,
          notes: notes || null,
        });

      if (error) throw error;

      toast({
        title: "PAYMENT RECEIVED",
        description: `Received KES ${formatMoney(parseFloat(amount))} from ${customerName}`,
      });

      // Reset form
      setCustomerName('');
      setAmount('');
      setPaymentMethod('cash');
      setReferenceNumber('');
      setNotes('');
      setIsDialogOpen(false);
      fetchPayments();
    } catch (error) {
      console.error('Error recording payment:', error);
      toast({
        title: "ERROR",
        description: "Failed to record payment",
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const getPaymentIcon = (method: string) => {
    switch (method) {
      case 'mpesa': return <Phone className="h-3 w-3" />;
      case 'bank': return <Building className="h-3 w-3" />;
      default: return <DollarSign className="h-3 w-3" />;
    }
  };

  const totalReceived = money(payments.reduce((sum, p) => sum + Number(p.amount), 0));

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold uppercase">RECEIVE PAYMENTS</h2>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button size="sm" className="h-8 text-xs uppercase">
              <Plus className="h-3 w-3 mr-1" />
              RECEIVE PAYMENT
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="uppercase">RECEIVE CUSTOMER PAYMENT</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label className="text-xs uppercase">CUSTOMER NAME</Label>
                <Input
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Enter customer name"
                  className="h-9"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-xs uppercase">AMOUNT (KES)</Label>
                <Input
                  type="number"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0.00"
                  className="h-9"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-xs uppercase">PAYMENT METHOD</Label>
                <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                  <SelectTrigger className="h-9">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="cash">CASH</SelectItem>
                    <SelectItem value="mpesa">M-PESA</SelectItem>
                    <SelectItem value="bank">BANK TRANSFER</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {paymentMethod !== 'cash' && (
                <div className="space-y-2">
                  <Label className="text-xs uppercase">REFERENCE NUMBER</Label>
                  <Input
                    value={referenceNumber}
                    onChange={(e) => setReferenceNumber(e.target.value)}
                    placeholder="Transaction reference"
                    className="h-9"
                  />
                </div>
              )}
              <div className="space-y-2">
                <Label className="text-xs uppercase">NOTES (OPTIONAL)</Label>
                <Textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Additional notes..."
                  className="min-h-16 text-xs"
                />
              </div>
              <div className="flex gap-2">
                <Button 
                  variant="outline" 
                  onClick={() => setIsDialogOpen(false)}
                  className="flex-1 uppercase"
                >
                  CANCEL
                </Button>
                <Button 
                  onClick={handleSubmit} 
                  disabled={submitting || !customerName || !amount}
                  className="flex-1 uppercase"
                >
                  {submitting ? 'SAVING...' : 'RECORD PAYMENT'}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Summary */}
      <Card>
        <CardContent className="p-3">
          <div className="flex items-center justify-between">
            <span className="text-xs uppercase text-muted-foreground">TOTAL RECEIVED TODAY</span>
            <span className="text-xl font-bold text-green-600">KES {formatMoney(totalReceived)}</span>
          </div>
        </CardContent>
      </Card>

      {/* Payments List */}
      <Card>
        <CardHeader className="py-2 px-3">
          <CardTitle className="text-sm uppercase">TODAY'S PAYMENTS</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-4 text-center text-xs">Loading...</div>
          ) : payments.length === 0 ? (
            <div className="p-4 text-center text-xs text-muted-foreground">
              No payments received today
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="text-xs">
                  <TableHead className="uppercase">TIME</TableHead>
                  <TableHead className="uppercase">CUSTOMER</TableHead>
                  <TableHead className="uppercase">METHOD</TableHead>
                  <TableHead className="uppercase">REFERENCE</TableHead>
                  <TableHead className="uppercase text-right">AMOUNT</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {payments.map((payment) => (
                  <TableRow key={payment.id} className="text-xs">
                    <TableCell>
                      {format(new Date(payment.created_at), 'HH:mm')}
                    </TableCell>
                    <TableCell className="font-medium">
                      {payment.customer_name}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="text-xs uppercase">
                        {getPaymentIcon(payment.payment_method)}
                        <span className="ml-1">{payment.payment_method}</span>
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {payment.reference_number || '-'}
                    </TableCell>
                    <TableCell className="text-right font-bold text-green-600">
                      KES {formatMoney(Number(payment.amount))}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
