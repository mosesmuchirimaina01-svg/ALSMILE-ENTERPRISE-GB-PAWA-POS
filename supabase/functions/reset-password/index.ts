import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface ResetPasswordRequest {
  user_id: string;
  new_password?: string;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);
    
    const requestData: ResetPasswordRequest = await req.json();
    
    console.log('Resetting password for user:', requestData.user_id);

    if (!requestData.user_id) {
      throw new Error('user_id is required');
    }

    // Generate a new password if not provided
    const generatePassword = () => {
      const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
      let password = '@';
      for (let i = 0; i < 8; i++) {
        password += chars.charAt(Math.floor(Math.random() * chars.length));
      }
      return password + new Date().getFullYear();
    };

    const newPassword = requestData.new_password || generatePassword();

    // Update user password using admin API
    const { data: userData, error: updateError } = await supabase.auth.admin.updateUserById(
      requestData.user_id,
      { password: newPassword }
    );

    if (updateError) {
      console.error('Error resetting password:', updateError);
      throw new Error(`Failed to reset password: ${updateError.message}`);
    }

    console.log('Password reset successfully for user:', requestData.user_id);

    return new Response(
      JSON.stringify({
        success: true,
        new_password: newPassword,
        message: 'Password reset successfully'
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    );
    
  } catch (error: unknown) {
    console.error('Error in reset-password function:', error);
    
    return new Response(
      JSON.stringify({
        success: false,
        error: error instanceof Error ? error.message : 'Failed to reset password'
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 400,
      }
    );
  }
});
