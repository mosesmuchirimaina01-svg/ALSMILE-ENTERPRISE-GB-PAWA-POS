import { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';

interface SubscriptionStatus {
  isExpired: boolean;
  expiryDate: string | null;
  daysRemaining: number | null;
  loading: boolean;
}

export const useSubscriptionGuard = (): SubscriptionStatus => {
  const { selectedCompany, profile } = useAuth();
  const [status, setStatus] = useState<SubscriptionStatus>({
    isExpired: false,
    expiryDate: null,
    daysRemaining: null,
    loading: true,
  });

  useEffect(() => {
    if (!selectedCompany?.id) {
      setStatus(prev => ({ ...prev, loading: false }));
      return;
    }

    // Super admins bypass subscription checks
    if (profile?.role === 'super_admin') {
      setStatus({ isExpired: false, expiryDate: null, daysRemaining: null, loading: false });
      return;
    }

    const checkSubscription = async () => {
      const { data } = await supabase
        .from('companies')
        .select('expiry_date, status, grace_period_days')
        .eq('id', selectedCompany.id)
        .maybeSingle();

      if (!data) {
        setStatus({ isExpired: false, expiryDate: null, daysRemaining: null, loading: false });
        return;
      }

      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const expiry = new Date(data.expiry_date);
      expiry.setHours(0, 0, 0, 0);
      const graceDays = data.grace_period_days || 0;
      const graceExpiry = new Date(expiry);
      graceExpiry.setDate(graceExpiry.getDate() + graceDays);

      const diffMs = graceExpiry.getTime() - today.getTime();
      const daysRemaining = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

      const isExpired = daysRemaining < 0 || data.status === 'expired' || data.status === 'suspended';

      setStatus({
        isExpired,
        expiryDate: data.expiry_date,
        daysRemaining: Math.max(0, daysRemaining),
        loading: false,
      });
    };

    checkSubscription();
  }, [selectedCompany?.id, profile?.role]);

  return status;
};
