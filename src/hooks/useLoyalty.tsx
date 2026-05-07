import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';

export interface LoyaltyMember {
  id: string;
  company_id: string;
  customer_name: string;
  phone_number: string;
  loyalty_number: string;
  points_balance: number;
  total_points_earned: number;
  total_points_redeemed: number;
  tier: string;
  is_active: boolean;
  created_at: string;
}

export interface LoyaltySettings {
  id?: string;
  enabled: boolean;
  points_per_ksh: number;
  redemption_rate: number;
  min_redemption: number;
  welcome_bonus: number;
  min_purchase_for_points: number;
  max_redemption_per_transaction: number;
  points_expiry_days: number;
  allow_partial_redemption: boolean;
}

const DEFAULT_SETTINGS: LoyaltySettings = {
  enabled: false,
  points_per_ksh: 100,
  redemption_rate: 100,
  min_redemption: 500,
  welcome_bonus: 50,
  min_purchase_for_points: 100,
  max_redemption_per_transaction: 0,
  points_expiry_days: 0,
  allow_partial_redemption: true,
};

export const useLoyalty = () => {
  const { selectedCompany, profile } = useAuth();
  const { toast } = useToast();
  const [settings, setSettings] = useState<LoyaltySettings>(DEFAULT_SETTINGS);
  const [members, setMembers] = useState<LoyaltyMember[]>([]);
  const [loading, setLoading] = useState(false);

  const companyId = selectedCompany?.id || profile?.company_id;

  const fetchSettings = useCallback(async () => {
    if (!companyId) return;
    const { data } = await supabase
      .from('loyalty_settings' as any)
      .select('*')
      .eq('company_id', companyId)
      .maybeSingle();
    if (data) setSettings(data as any);
  }, [companyId]);

  const fetchMembers = useCallback(async () => {
    if (!companyId) return;
    setLoading(true);
    const { data } = await supabase
      .from('loyalty_members' as any)
      .select('*')
      .eq('company_id', companyId)
      .eq('is_active', true)
      .order('created_at', { ascending: false });
    setMembers((data || []) as any[]);
    setLoading(false);
  }, [companyId]);

  useEffect(() => {
    fetchSettings();
    fetchMembers();
  }, [fetchSettings, fetchMembers]);

  const saveSettings = async (newSettings: LoyaltySettings) => {
    if (!companyId) return;
    const { data: existing } = await supabase
      .from('loyalty_settings' as any)
      .select('id')
      .eq('company_id', companyId)
      .maybeSingle();

    if (existing) {
      await supabase
        .from('loyalty_settings' as any)
        .update({
          enabled: newSettings.enabled,
          points_per_ksh: newSettings.points_per_ksh,
          redemption_rate: newSettings.redemption_rate,
          min_redemption: newSettings.min_redemption,
          welcome_bonus: newSettings.welcome_bonus,
          min_purchase_for_points: newSettings.min_purchase_for_points,
          max_redemption_per_transaction: newSettings.max_redemption_per_transaction,
          points_expiry_days: newSettings.points_expiry_days,
          allow_partial_redemption: newSettings.allow_partial_redemption,
        } as any)
        .eq('company_id', companyId);
    } else {
      await supabase
        .from('loyalty_settings' as any)
        .insert({
          company_id: companyId,
          ...newSettings,
        } as any);
    }
    setSettings(newSettings);
    toast({ title: 'Saved', description: 'Loyalty settings updated' });
  };

  const addMember = async (name: string, phone: string): Promise<LoyaltyMember | null> => {
    if (!companyId) return null;
    const loyaltyNumber = `LYL-${Date.now().toString(36).toUpperCase()}`;
    
    const { data, error } = await supabase
      .from('loyalty_members' as any)
      .insert({
        company_id: companyId,
        customer_name: name,
        phone_number: phone,
        loyalty_number: loyaltyNumber,
        points_balance: settings.welcome_bonus,
        total_points_earned: settings.welcome_bonus,
      } as any)
      .select()
      .single();

    if (error) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
      return null;
    }

    // Log welcome bonus
    if (settings.welcome_bonus > 0 && data) {
      await supabase.from('loyalty_transactions' as any).insert({
        company_id: companyId,
        member_id: (data as any).id,
        transaction_type: 'welcome_bonus',
        points: settings.welcome_bonus,
        description: 'Welcome bonus',
        created_by: profile?.id,
      } as any);
    }

    toast({ title: 'Member Added', description: `${name} enrolled with ${settings.welcome_bonus} bonus points` });
    await fetchMembers();
    return data as any;
  };

  const findMemberByLoyaltyNumber = async (loyaltyNumber: string): Promise<LoyaltyMember | null> => {
    if (!companyId) return null;
    const { data } = await supabase
      .from('loyalty_members' as any)
      .select('*')
      .eq('company_id', companyId)
      .eq('loyalty_number', loyaltyNumber)
      .eq('is_active', true)
      .maybeSingle();
    return (data as any) || null;
  };

  const findMemberByPhone = async (phone: string): Promise<LoyaltyMember | null> => {
    if (!companyId) return null;
    const { data } = await supabase
      .from('loyalty_members' as any)
      .select('*')
      .eq('company_id', companyId)
      .eq('phone_number', phone)
      .eq('is_active', true)
      .maybeSingle();
    return (data as any) || null;
  };

  const earnPoints = async (memberId: string, saleAmount: number, saleId?: string) => {
    if (!companyId || !settings.enabled) return;
    if (saleAmount < settings.min_purchase_for_points) return;

    const points = Math.floor(saleAmount / settings.points_per_ksh);
    if (points <= 0) return;

    await supabase.from('loyalty_transactions' as any).insert({
      company_id: companyId,
      member_id: memberId,
      transaction_type: 'earn',
      points,
      sale_id: saleId,
      description: `Earned from sale of KES ${saleAmount.toFixed(0)}`,
      created_by: profile?.id,
    } as any);

    await supabase
      .from('loyalty_members' as any)
      .update({
        points_balance: (members.find(m => m.id === memberId)?.points_balance || 0) + points,
        total_points_earned: (members.find(m => m.id === memberId)?.total_points_earned || 0) + points,
      } as any)
      .eq('id', memberId);

    return points;
  };

  const redeemPoints = async (memberId: string, points: number): Promise<number> => {
    if (!companyId) return 0;
    const member = members.find(m => m.id === memberId);
    if (!member || member.points_balance < points) return 0;
    if (points < settings.min_redemption) return 0;
    // Check max redemption per transaction
    if (settings.max_redemption_per_transaction > 0 && points > settings.max_redemption_per_transaction) return 0;

    const kshValue = points / settings.redemption_rate;

    await supabase.from('loyalty_transactions' as any).insert({
      company_id: companyId,
      member_id: memberId,
      transaction_type: 'redeem',
      points: -points,
      description: `Redeemed ${points} points for KES ${kshValue.toFixed(0)}`,
      created_by: profile?.id,
    } as any);

    await supabase
      .from('loyalty_members' as any)
      .update({
        points_balance: member.points_balance - points,
        total_points_redeemed: member.total_points_redeemed + points,
      } as any)
      .eq('id', memberId);

    await fetchMembers();
    return kshValue;
  };

  const getPointsValue = (points: number) => points / settings.redemption_rate;

  const fetchTransactions = async (memberId?: string) => {
    if (!companyId) return [];
    let query = supabase
      .from('loyalty_transactions' as any)
      .select('*')
      .eq('company_id', companyId)
      .order('created_at', { ascending: false })
      .limit(100);
    if (memberId) query = query.eq('member_id', memberId);
    const { data } = await query;
    return (data || []) as any[];
  };

  return {
    settings,
    members,
    loading,
    saveSettings,
    addMember,
    findMemberByLoyaltyNumber,
    findMemberByPhone,
    earnPoints,
    redeemPoints,
    getPointsValue,
    fetchMembers,
    fetchSettings,
    fetchTransactions,
  };
};
