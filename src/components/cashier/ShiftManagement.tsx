import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Clock, DollarSign, Play, Square } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';

interface Shift {
  id: string;
  cashier_id: string;
  opening_cash: number;
  closing_cash: number | null;
  opened_at: string;
  closed_at: string | null;
  status: 'open' | 'closed';
}

interface ShiftManagementProps {
  onShiftOpen?: (shift: Shift) => void;
  onShiftClose?: (shift: Shift) => void;
}

export const ShiftManagement: React.FC<ShiftManagementProps> = ({
  onShiftOpen,
  onShiftClose,
}) => {
  const { profile } = useAuth();
  const { toast } = useToast();
  const [currentShift, setCurrentShift] = useState<Shift | null>(null);
  const [openingCash, setOpeningCash] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (profile?.id && profile?.company_id) {
      fetchCurrentShift();
    }
  }, [profile]);

  const fetchCurrentShift = async () => {
    if (!profile?.id || !profile?.company_id) return;

    try {
      const { data, error } = await supabase
        .from('shifts')
        .select('*')
        .eq('cashier_id', profile.id)
        .eq('company_id', profile.company_id)
        .eq('status', 'open')
        .order('opened_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (error) throw error;
      setCurrentShift(data);
    } catch (error) {
      console.error('Error fetching shift:', error);
    }
  };

  const openShift = async () => {
    if (!profile?.id || !profile?.company_id) return;
    if (!openingCash) {
      toast({
        title: "Opening Cash Required",
        description: "Please enter the opening cash amount",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('shifts')
        .insert({
          cashier_id: profile.id,
          company_id: profile.company_id,
          opening_cash: parseFloat(openingCash),
          status: 'open',
        })
        .select()
        .single();

      if (error) throw error;

      setCurrentShift(data);
      setOpeningCash('');
      toast({
        title: "Shift Opened",
        description: `Shift started with KES ${parseFloat(openingCash).toFixed(2)}`,
      });
      onShiftOpen?.(data);
    } catch (error) {
      console.error('Error opening shift:', error);
      toast({
        title: "Error",
        description: "Failed to open shift",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const closeShift = async (closingCash: number) => {
    if (!currentShift) return;

    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('shifts')
        .update({
          closing_cash: closingCash,
          closed_at: new Date().toISOString(),
          status: 'closed',
        })
        .eq('id', currentShift.id)
        .select()
        .single();

      if (error) throw error;

      setCurrentShift(null);
      toast({
        title: "Shift Closed",
        description: `Shift closed with KES ${closingCash.toFixed(2)}`,
      });
      onShiftClose?.(data);
    } catch (error) {
      console.error('Error closing shift:', error);
      toast({
        title: "Error",
        description: "Failed to close shift",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="shadow-sm">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm flex items-center gap-2">
          <Clock className="h-4 w-4" />
          Shift Status
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {currentShift ? (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Badge variant="default" className="bg-green-600">
                <Play className="h-3 w-3 mr-1" />
                Shift Open
              </Badge>
              <span className="text-xs text-muted-foreground">
                Since {new Date(currentShift.opened_at).toLocaleTimeString()}
              </span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Opening Cash:</span>
              <span className="font-medium">KES {Number(currentShift.opening_cash).toFixed(2)}</span>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Badge variant="secondary">
                <Square className="h-3 w-3 mr-1" />
                No Active Shift
              </Badge>
            </div>
            <div className="space-y-2">
              <Label htmlFor="openingCash" className="text-xs">Opening Cash</Label>
              <div className="flex gap-2">
                <Input
                  id="openingCash"
                  type="number"
                  placeholder="0.00"
                  value={openingCash}
                  onChange={(e) => setOpeningCash(e.target.value)}
                  className="h-8"
                />
                <Button 
                  size="sm" 
                  onClick={openShift} 
                  disabled={loading || !openingCash}
                  className="h-8"
                >
                  <Play className="h-3 w-3 mr-1" />
                  Open
                </Button>
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export const useShiftManagement = () => {
  const { profile } = useAuth();
  const [currentShift, setCurrentShift] = useState<Shift | null>(null);

  useEffect(() => {
    if (profile?.id && profile?.company_id) {
      fetchCurrentShift();
    }
  }, [profile]);

  const fetchCurrentShift = async () => {
    if (!profile?.id || !profile?.company_id) return;

    try {
      const { data, error } = await supabase
        .from('shifts')
        .select('*')
        .eq('cashier_id', profile.id)
        .eq('company_id', profile.company_id)
        .eq('status', 'open')
        .order('opened_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (error) throw error;
      setCurrentShift(data);
    } catch (error) {
      console.error('Error fetching shift:', error);
    }
  };

  return { currentShift, fetchCurrentShift };
};
