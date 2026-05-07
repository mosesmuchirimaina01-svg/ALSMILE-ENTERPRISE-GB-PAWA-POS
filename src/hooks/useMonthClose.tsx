import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

interface ClosedMonth {
  id: string;
  month_year: string;
  closed_by: string;
  closed_at: string;
  notes: string | null;
}

export const useMonthClose = () => {
  const { selectedCompany, profile } = useAuth();
  const { toast } = useToast();
  const [closedMonths, setClosedMonths] = useState<ClosedMonth[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchClosedMonths = useCallback(async () => {
    if (!selectedCompany?.id) return;
    const { data } = await supabase
      .from('closed_months' as any)
      .select('*')
      .eq('company_id', selectedCompany.id)
      .order('month_year', { ascending: false });
    setClosedMonths((data as any[]) || []);
    setLoading(false);
  }, [selectedCompany?.id]);

  useEffect(() => {
    fetchClosedMonths();
  }, [fetchClosedMonths]);

  const isMonthClosed = useCallback((date: Date | string): boolean => {
    const d = typeof date === 'string' ? new Date(date) : date;
    const monthYear = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    return closedMonths.some(m => m.month_year === monthYear);
  }, [closedMonths]);

  const closeMonth = async (monthYear: string, notes?: string): Promise<boolean> => {
    if (!selectedCompany?.id || !profile?.id) return false;

    const { error } = await supabase
      .from('closed_months' as any)
      .insert({
        company_id: selectedCompany.id,
        month_year: monthYear,
        closed_by: profile.id,
        notes: notes || null,
      } as any);

    if (error) {
      if (error.code === '23505') {
        toast({ title: 'Already Closed', description: `Month ${monthYear} is already closed.`, variant: 'destructive' });
      } else {
        toast({ title: 'Error', description: error.message, variant: 'destructive' });
      }
      return false;
    }

    toast({ title: 'Month Closed', description: `All transactions for ${monthYear} are now locked.` });
    await fetchClosedMonths();
    return true;
  };

  return { closedMonths, loading, isMonthClosed, closeMonth };
};
