import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
  try {
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    const { data, error } = await admin
      .from('profiles')
      .select('id, user_id, username, full_name, is_active, created_at')
      .eq('role', 'super_admin')
      .order('created_at', { ascending: false });
    if (error) throw error;

    // Enrich with email/last sign-in
    const enriched = await Promise.all((data || []).map(async (p) => {
      const { data: u } = await admin.auth.admin.getUserById(p.user_id);
      return {
        ...p,
        email: u?.user?.email || null,
        last_sign_in_at: u?.user?.last_sign_in_at || null,
      };
    }));

    return new Response(JSON.stringify({ success: true, users: enriched }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200,
    });
  } catch (e) {
    return new Response(JSON.stringify({ success: false, error: e instanceof Error ? e.message : 'error' }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500,
    });
  }
});
