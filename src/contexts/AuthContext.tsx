import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';

interface Profile {
  id: string;
  user_id: string;
  username: string;
  full_name: string;
  role: 'super_admin' | 'admin' | 'manager' | 'supervisor' | 'cashier' | 'owner' | 'accountant' | 'storekeeper' | 'hr_manager' | 'viewer';
  is_active: boolean;
  company_id?: string;
}

interface Company {
  id: string;
  name: string;
  database_name: string;
  database_url?: string;
  connection_string?: string;
  status: string;
}

interface AuthContextType {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  selectedCompany: Company | null;
  companies: Company[];
  signIn: (email: string, password: string, companyId: string) => Promise<{ error: any }>;
  signUp: (email: string, password: string, userData: { username: string; full_name: string; role?: string; company_id: string; phone_number?: string; id_number?: string; fingerprint?: string | null }) => Promise<{ error: any }>;
  signOut: () => Promise<void>;
  selectCompany: (company: Company) => Promise<void>;
  disconnectCompany: () => void;
  fetchCompanies: () => Promise<Company[]>;
  loading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [selectedCompany, setSelectedCompany] = useState<Company | null>(() => {
    // Initialize from localStorage immediately
    try {
      const stored = localStorage.getItem('selectedCompany');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed && parsed.id) {
          return parsed;
        }
      }
    } catch {
      // Ignore parse errors
    }
    return null;
  });
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loading, setLoading] = useState(true);

  const refreshEventsRef = useRef<number[]>([]);
  const autoRefreshStoppedRef = useRef(false);

  const fetchProfile = async (userId: string) => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle();

      if (error) {
        console.error('Error fetching profile:', error);
        return;
      }

      setProfile(data);

      // Auto-hydrate selected company from profile when local selection is missing/stale
      if (data?.company_id && (!selectedCompany || selectedCompany.id !== data.company_id)) {
        const { data: companyData, error: companyError } = await supabase
          .from('companies')
          .select('id, name, database_name, database_url, connection_string, status')
          .eq('id', data.company_id)
          .maybeSingle();

        if (!companyError && companyData) {
          setSelectedCompany(companyData);
          localStorage.setItem('selectedCompany', JSON.stringify(companyData));
        }
      }
    } catch (error) {
      console.error('Error fetching profile:', error);
    }
  };

  useEffect(() => {
    // Set up auth state listener
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        // If auto refresh is stuck in a loop (often caused by a wrong device clock),
        // Supabase can hammer the refresh endpoint until it hits rate limits.
        if (event === 'TOKEN_REFRESHED' && !autoRefreshStoppedRef.current) {
          const now = Date.now();
          const windowMs = 15_000;
          refreshEventsRef.current = refreshEventsRef.current.filter((t) => now - t < windowMs);
          refreshEventsRef.current.push(now);

          if (refreshEventsRef.current.length >= 5) {
            autoRefreshStoppedRef.current = true;
            console.warn(
              '[Auth] Too many TOKEN_REFRESHED events in a short time. Stopping auto-refresh to prevent disconnect/rate-limit loops. Please ensure device date/time is set to automatic.'
            );
            await supabase.auth.stopAutoRefresh();
          }
        }

        setSession(session);
        setUser(session?.user ?? null);

        if (session?.user) {
          // IMPORTANT: Token refreshes can happen frequently (and even loop if a device clock is wrong).
          // Avoid re-querying the DB on every TOKEN_REFRESHED event.
          const shouldRefreshProfile =
            event === 'SIGNED_IN' || event === 'USER_UPDATED' || event === 'INITIAL_SESSION';

          if (shouldRefreshProfile) {
            setTimeout(() => {
              fetchProfile(session.user.id);
            }, 0);
          }
        } else {
          setProfile(null);
        }

        setLoading(false);
      }
    );

    // Check for existing session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      
      if (session?.user) {
        fetchProfile(session.user.id);
      }
      
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  const fetchCompanies = async (): Promise<Company[]> => {
    const { data, error } = await supabase
      .from('companies')
      .select('id, name, database_name, database_url, connection_string, status')
      .eq('is_active', true)
      .eq('status', 'active');
    
    if (error) {
      console.error('Error fetching companies:', error);
      return [];
    }
    
    setCompanies(data || []);
    return data || [];
  };

  const selectCompany = async (company: Company) => {
    setSelectedCompany(company);
    localStorage.setItem('selectedCompany', JSON.stringify(company));

    const isSuperAdmin =
      user?.email?.endsWith('@superadmin.gbpawa.pos') || profile?.role === 'super_admin';

    // Update the user's profile with the selected company_id
    // EXCEPT for super_admin users who should remain company-agnostic.
    // Also: only do this once we actually know the user's role.
    if (user?.id && profile?.role && !isSuperAdmin) {
      await supabase
        .from('profiles')
        .update({ company_id: company.id })
        .eq('user_id', user.id);

      // Refresh profile to reflect the change
      await fetchProfile(user.id);
    }
  };

  const disconnectCompany = () => {
    setSelectedCompany(null);
    localStorage.removeItem('selectedCompany');
  };

  const signIn = async (email: string, password: string, companyId: string) => {
    // Pre-resolve the company BEFORE signing in so that the auth state change
    // handler (fetchProfile) doesn't re-hydrate a stale company from the old profile.
    let company = companies.find((c) => c.id === companyId);
    if (!company) {
      const { data } = await supabase
        .from('companies')
        .select('id, name, database_name, database_url, connection_string, status')
        .eq('id', companyId)
        .maybeSingle();
      if (data) company = data;
    }

    // Set the company in state + localStorage immediately so fetchProfile
    // sees the correct value and skips hydration.
    if (company) {
      setSelectedCompany(company);
      localStorage.setItem('selectedCompany', JSON.stringify(company));
    }

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (!error && company) {
      // Now update the profile's company_id (selectCompany handles this).
      await selectCompany(company);
    }

    return { error };
  };

  const signUp = async (email: string, password: string, userData: { username: string; full_name: string; role?: string; company_id: string; phone_number?: string; id_number?: string; fingerprint?: string | null }) => {
    const redirectUrl = `${window.location.origin}/`;
    
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: redirectUrl,
        data: userData
      }
    });
    return { error };
  };

  const signOut = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) {
      console.error('Error signing out:', error);
    } else {
      setUser(null);
      setSession(null);
      setProfile(null);
      // NOTE: Do NOT clear selectedCompany or its localStorage entry here.
      // Company connection should only be removed explicitly via the Connection tab.
    }
  };

  // Sync selected company with profile when user logs in (or when profile loads)
  // Skip for super_admin users who should remain company-agnostic
  useEffect(() => {
    const isSuperAdmin =
      user?.email?.endsWith('@superadmin.gbpawa.pos') || profile?.role === 'super_admin';

    if (user?.id && selectedCompany?.id && profile?.role && !isSuperAdmin) {
      // Update profile with the stored company_id only if it's different
      if (profile.company_id !== selectedCompany.id) {
        supabase
          .from('profiles')
          .update({ company_id: selectedCompany.id })
          .eq('user_id', user.id);
      }
    }
  }, [user?.id, user?.email, selectedCompany?.id, profile?.role, profile?.company_id]);
  
  // Fetch companies only once on mount
  useEffect(() => {
    fetchCompanies();
  }, []);

  const value = {
    user,
    session,
    profile,
    selectedCompany,
    companies,
    signIn,
    signUp,
    signOut,
    selectCompany,
    disconnectCompany,
    fetchCompanies,
    loading,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};
