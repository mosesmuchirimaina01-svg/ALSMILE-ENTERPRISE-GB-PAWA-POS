import { supabase } from "@/integrations/supabase/client";

export const logAudit = async (params: {
  action: string;
  entityType: string;
  entityId?: string;
  oldValues?: Record<string, any>;
  newValues?: Record<string, any>;
  companyId?: string;
}) => {
  try {
    const { data: userData } = await supabase.auth.getUser();
    if (!userData?.user) return;

    await supabase.from('audit_logs').insert({
      user_id: userData.user.id,
      action: params.action,
      entity_type: params.entityType,
      entity_id: params.entityId || null,
      old_values: params.oldValues || null,
      new_values: params.newValues || null,
      company_id: params.companyId || null,
      ip_address: null,
    });
  } catch (error) {
    console.error('Audit log error:', error);
  }
};
