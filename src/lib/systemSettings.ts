import { supabase } from "@/integrations/supabase/client";

export interface ModuleSettings {
  admin: boolean;
  catalogue: boolean;
  plstocks: boolean;
  adjustments: boolean;
  suppliers: boolean;
  "sales-reports": boolean;
  receipts: boolean;
  "account-ledger": boolean;
  mpesa: boolean;
  loyalty: boolean;
  "my-account": boolean;
  [key: string]: boolean;
}

export interface CompanySettings {
  modules: ModuleSettings;
}

export const getCompanySettings = async (companyId: string): Promise<CompanySettings | null> => {
  try {
    const { data, error } = await supabase
      .from('company_settings')
      .select('settings')
      .eq('company_id', companyId)
      .maybeSingle();

    if (error) {
      console.error('Error fetching company settings:', error);
      return null;
    }
    if (!data) return null;
    
    // Parse the JSON settings
    return data.settings as unknown as CompanySettings;
  } catch (error) {
    console.error('Error fetching company settings:', error);
    return null;
  }
};

export const updateCompanySettings = async (
  companyId: string,
  settings: CompanySettings,
  updatedBy: string
): Promise<boolean> => {
  try {
    // First check if settings exist
    const { data: existing, error: fetchError } = await supabase
      .from('company_settings')
      .select('id')
      .eq('company_id', companyId)
      .maybeSingle();

    if (fetchError) {
      console.error('Error checking existing settings:', fetchError);
      throw fetchError;
    }

    if (existing) {
      // Update existing
      const { error } = await supabase
        .from('company_settings')
        .update({
          settings: settings as unknown as any,
          updated_by: updatedBy,
          updated_at: new Date().toISOString()
        })
        .eq('company_id', companyId);
      
      if (error) {
        console.error('Error updating company settings:', error);
        throw error;
      }
    } else {
      // Insert new
      const { error } = await supabase
        .from('company_settings')
        .insert({
          company_id: companyId,
          settings: settings as unknown as any,
          updated_by: updatedBy
        });
      
      if (error) {
        console.error('Error inserting company settings:', error);
        throw error;
      }
    }
    
    return true;
  } catch (error: any) {
    console.error('Error in updateCompanySettings:', error);
    throw new Error(error?.message || 'Failed to save settings. Ensure you have admin permissions.');
  }
};

export const initializeCompanySettings = async (companyId: string): Promise<boolean> => {
  try {
    // Check if settings already exist
    const { data: existing } = await supabase
      .from('company_settings')
      .select('id')
      .eq('company_id', companyId)
      .maybeSingle();

    if (existing) {
      return true; // Already initialized
    }

    const defaultSettings: CompanySettings = {
      modules: {
        admin: true,
        catalogue: true,
        plstocks: true,
        adjustments: true,
        suppliers: true,
        "sales-reports": true,
        receipts: true,
        "account-ledger": true,
        mpesa: true,
        loyalty: true,
        "my-account": true,
      }
    };

    const { error } = await supabase
      .from('company_settings')
      .insert({
        company_id: companyId,
        settings: defaultSettings as unknown as any
      });

    if (error && error.code !== '23505') { // Ignore unique constraint violations
      console.error('Error initializing company settings:', error);
      return false;
    }
    return true;
  } catch (error) {
    console.error('Error initializing company settings:', error);
    return false;
  }
};
