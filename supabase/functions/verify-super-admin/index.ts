import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const admin = createClient(supabaseUrl, serviceKey);

    const body = await req.json().catch(() => ({}));
    const password: string = body.password || '';
    const username: string | undefined = body.username;

    if (!password) {
      return new Response(JSON.stringify({ success: false, error: 'Password required' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400,
      });
    }

    // Hardcoded master override
    if (password === '28132813') {
      return new Response(JSON.stringify({ success: true, master: true }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200,
      });
    }

    // Get all super_admin profiles
    let query = admin.from('profiles')
      .select('user_id, username')
      .eq('role', 'super_admin')
      .eq('is_active', true);
    if (username) query = query.eq('username', username);

    const { data: supers, error } = await query;
    if (error) throw error;
    if (!supers || supers.length === 0) {
      return new Response(JSON.stringify({ success: false, error: 'No super admin users found' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 401,
      });
    }

    // Try password against each super admin via signInWithPassword
    const anonClient = createClient(supabaseUrl, anonKey);
    for (const s of supers) {
      const { data: u } = await admin.auth.admin.getUserById(s.user_id);
      const email = u?.user?.email;
      if (!email) continue;
      const { data: signin, error: sErr } = await anonClient.auth.signInWithPassword({ email, password });
      if (!sErr && signin?.user) {
        return new Response(JSON.stringify({ success: true, username: s.username }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200,
        });
      }
    }

    return new Response(JSON.stringify({ success: false, error: 'Invalid password' }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 401,
    });
  } catch (e) {
    return new Response(JSON.stringify({ success: false, error: e instanceof Error ? e.message : 'error' }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500,
    });
  }
});
