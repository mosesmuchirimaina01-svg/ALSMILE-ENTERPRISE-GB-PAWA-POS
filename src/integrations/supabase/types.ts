export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "13.0.4"
  }
  public: {
    Tables: {
      accounts_payable: {
        Row: {
          balance: number | null
          company_id: string | null
          created_at: string | null
          due_date: string | null
          id: string
          invoice_date: string
          invoice_number: string
          notes: string | null
          original_amount: number
          paid_amount: number | null
          payment_terms: string | null
          status: string
          supplier_id: string | null
          updated_at: string | null
        }
        Insert: {
          balance?: number | null
          company_id?: string | null
          created_at?: string | null
          due_date?: string | null
          id?: string
          invoice_date: string
          invoice_number: string
          notes?: string | null
          original_amount: number
          paid_amount?: number | null
          payment_terms?: string | null
          status?: string
          supplier_id?: string | null
          updated_at?: string | null
        }
        Update: {
          balance?: number | null
          company_id?: string | null
          created_at?: string | null
          due_date?: string | null
          id?: string
          invoice_date?: string
          invoice_number?: string
          notes?: string | null
          original_amount?: number
          paid_amount?: number | null
          payment_terms?: string | null
          status?: string
          supplier_id?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "accounts_payable_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "accounts_payable_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      accounts_receivable: {
        Row: {
          aging_bucket: string | null
          balance: number | null
          company_id: string | null
          created_at: string | null
          customer_name: string
          customer_phone: string | null
          due_date: string | null
          id: string
          invoice_date: string
          invoice_number: string | null
          notes: string | null
          original_amount: number
          paid_amount: number | null
          sale_id: string | null
          status: string
          updated_at: string | null
        }
        Insert: {
          aging_bucket?: string | null
          balance?: number | null
          company_id?: string | null
          created_at?: string | null
          customer_name: string
          customer_phone?: string | null
          due_date?: string | null
          id?: string
          invoice_date: string
          invoice_number?: string | null
          notes?: string | null
          original_amount: number
          paid_amount?: number | null
          sale_id?: string | null
          status?: string
          updated_at?: string | null
        }
        Update: {
          aging_bucket?: string | null
          balance?: number | null
          company_id?: string | null
          created_at?: string | null
          customer_name?: string
          customer_phone?: string | null
          due_date?: string | null
          id?: string
          invoice_date?: string
          invoice_number?: string | null
          notes?: string | null
          original_amount?: number
          paid_amount?: number | null
          sale_id?: string | null
          status?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "accounts_receivable_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "accounts_receivable_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "sales"
            referencedColumns: ["id"]
          },
        ]
      }
      approval_workflows: {
        Row: {
          approver_roles: string[] | null
          company_id: string | null
          created_at: string
          id: string
          max_amount: number | null
          min_amount: number | null
          requires_approval: boolean | null
          updated_at: string
          workflow_type: string
        }
        Insert: {
          approver_roles?: string[] | null
          company_id?: string | null
          created_at?: string
          id?: string
          max_amount?: number | null
          min_amount?: number | null
          requires_approval?: boolean | null
          updated_at?: string
          workflow_type: string
        }
        Update: {
          approver_roles?: string[] | null
          company_id?: string | null
          created_at?: string
          id?: string
          max_amount?: number | null
          min_amount?: number | null
          requires_approval?: boolean | null
          updated_at?: string
          workflow_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "approval_workflows_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      attendance_records: {
        Row: {
          company_id: string
          created_at: string
          date: string
          employee_id: string
          hours_worked: number | null
          id: string
          notes: string | null
          overtime_hours: number | null
          time_in: string | null
          time_out: string | null
          updated_at: string
        }
        Insert: {
          company_id: string
          created_at?: string
          date?: string
          employee_id: string
          hours_worked?: number | null
          id?: string
          notes?: string | null
          overtime_hours?: number | null
          time_in?: string | null
          time_out?: string | null
          updated_at?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          date?: string
          employee_id?: string
          hours_worked?: number | null
          id?: string
          notes?: string | null
          overtime_hours?: number | null
          time_in?: string | null
          time_out?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "attendance_records_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_records_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_logs: {
        Row: {
          action: string
          company_id: string | null
          created_at: string
          entity_id: string | null
          entity_type: string
          id: string
          ip_address: string | null
          new_values: Json | null
          old_values: Json | null
          user_agent: string | null
          user_id: string
        }
        Insert: {
          action: string
          company_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type: string
          id?: string
          ip_address?: string | null
          new_values?: Json | null
          old_values?: Json | null
          user_agent?: string | null
          user_id: string
        }
        Update: {
          action?: string
          company_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string
          id?: string
          ip_address?: string | null
          new_values?: Json | null
          old_values?: Json | null
          user_agent?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "audit_logs_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      cash_register_ledger: {
        Row: {
          amount: number
          company_id: string | null
          id: string
          notes: string | null
          recorded_at: string | null
          recorded_by: string
          reference_id: string | null
          reference_type: string | null
          running_balance: number
          shift_id: string | null
          transaction_type: string
        }
        Insert: {
          amount: number
          company_id?: string | null
          id?: string
          notes?: string | null
          recorded_at?: string | null
          recorded_by: string
          reference_id?: string | null
          reference_type?: string | null
          running_balance: number
          shift_id?: string | null
          transaction_type: string
        }
        Update: {
          amount?: number
          company_id?: string | null
          id?: string
          notes?: string | null
          recorded_at?: string | null
          recorded_by?: string
          reference_id?: string | null
          reference_type?: string | null
          running_balance?: number
          shift_id?: string | null
          transaction_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "cash_register_ledger_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cash_register_ledger_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cash_register_ledger_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "shifts"
            referencedColumns: ["id"]
          },
        ]
      }
      categories: {
        Row: {
          company_id: string | null
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          name: string
        }
        Insert: {
          company_id?: string | null
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name: string
        }
        Update: {
          company_id?: string | null
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "categories_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      chart_of_accounts: {
        Row: {
          account_category: string
          account_code: string
          account_name: string
          account_type: string
          company_id: string | null
          created_at: string | null
          current_balance: number | null
          description: string | null
          id: string
          is_active: boolean | null
          normal_balance: string
          opening_balance: number | null
          parent_account_id: string | null
          updated_at: string | null
        }
        Insert: {
          account_category: string
          account_code: string
          account_name: string
          account_type: string
          company_id?: string | null
          created_at?: string | null
          current_balance?: number | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          normal_balance: string
          opening_balance?: number | null
          parent_account_id?: string | null
          updated_at?: string | null
        }
        Update: {
          account_category?: string
          account_code?: string
          account_name?: string
          account_type?: string
          company_id?: string | null
          created_at?: string | null
          current_balance?: number | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          normal_balance?: string
          opening_balance?: number | null
          parent_account_id?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "chart_of_accounts_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chart_of_accounts_parent_account_id_fkey"
            columns: ["parent_account_id"]
            isOneToOne: false
            referencedRelation: "chart_of_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      closed_months: {
        Row: {
          closed_at: string
          closed_by: string
          company_id: string
          id: string
          month_year: string
          notes: string | null
        }
        Insert: {
          closed_at?: string
          closed_by: string
          company_id: string
          id?: string
          month_year: string
          notes?: string | null
        }
        Update: {
          closed_at?: string
          closed_by?: string
          company_id?: string
          id?: string
          month_year?: string
          notes?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "closed_months_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      companies: {
        Row: {
          address: string | null
          admin_email: string | null
          admin_temp_password: string | null
          business_type: string | null
          company_id: string | null
          connection_string: string | null
          contact_person: string
          created_at: string
          currency: string | null
          customer_service_phone: string | null
          database_name: string
          database_url: string | null
          email: string
          expiry_date: string
          grace_period_days: number | null
          id: string
          is_active: boolean
          last_payment: string | null
          logo_url: string | null
          maintenance_mode: boolean | null
          name: string
          phone: string
          pin_number: string | null
          schema_name: string | null
          status: string
          subscription_start_date: string | null
          subscription_type: string
          tax_rate: number | null
          timezone: string | null
          trial_ends_at: string | null
          updated_at: string
        }
        Insert: {
          address?: string | null
          admin_email?: string | null
          admin_temp_password?: string | null
          business_type?: string | null
          company_id?: string | null
          connection_string?: string | null
          contact_person: string
          created_at?: string
          currency?: string | null
          customer_service_phone?: string | null
          database_name: string
          database_url?: string | null
          email: string
          expiry_date: string
          grace_period_days?: number | null
          id?: string
          is_active?: boolean
          last_payment?: string | null
          logo_url?: string | null
          maintenance_mode?: boolean | null
          name: string
          phone: string
          pin_number?: string | null
          schema_name?: string | null
          status?: string
          subscription_start_date?: string | null
          subscription_type?: string
          tax_rate?: number | null
          timezone?: string | null
          trial_ends_at?: string | null
          updated_at?: string
        }
        Update: {
          address?: string | null
          admin_email?: string | null
          admin_temp_password?: string | null
          business_type?: string | null
          company_id?: string | null
          connection_string?: string | null
          contact_person?: string
          created_at?: string
          currency?: string | null
          customer_service_phone?: string | null
          database_name?: string
          database_url?: string | null
          email?: string
          expiry_date?: string
          grace_period_days?: number | null
          id?: string
          is_active?: boolean
          last_payment?: string | null
          logo_url?: string | null
          maintenance_mode?: boolean | null
          name?: string
          phone?: string
          pin_number?: string | null
          schema_name?: string | null
          status?: string
          subscription_start_date?: string | null
          subscription_type?: string
          tax_rate?: number | null
          timezone?: string | null
          trial_ends_at?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      company_kra_integration: {
        Row: {
          api_password: string
          api_username: string
          branch_id: string
          client_id: string
          client_secret: string
          company_id: string
          created_at: string
          device_id: string
          encryption_key: string
          environment: string
          id: string
          kra_pin: string
          last_test_at: string | null
          last_test_result: string | null
          status: string
          updated_at: string
        }
        Insert: {
          api_password: string
          api_username: string
          branch_id: string
          client_id: string
          client_secret: string
          company_id: string
          created_at?: string
          device_id: string
          encryption_key: string
          environment?: string
          id?: string
          kra_pin: string
          last_test_at?: string | null
          last_test_result?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          api_password?: string
          api_username?: string
          branch_id?: string
          client_id?: string
          client_secret?: string
          company_id?: string
          created_at?: string
          device_id?: string
          encryption_key?: string
          environment?: string
          id?: string
          kra_pin?: string
          last_test_at?: string | null
          last_test_result?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "company_kra_integration_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: true
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      company_mpesa_settings: {
        Row: {
          business_shortcode: string
          callback_url: string | null
          company_id: string
          consumer_key_encrypted: string
          consumer_secret_encrypted: string
          created_at: string | null
          environment: string
          id: string
          is_enabled: boolean | null
          passkey_encrypted: string
          updated_at: string | null
        }
        Insert: {
          business_shortcode: string
          callback_url?: string | null
          company_id: string
          consumer_key_encrypted: string
          consumer_secret_encrypted: string
          created_at?: string | null
          environment?: string
          id?: string
          is_enabled?: boolean | null
          passkey_encrypted: string
          updated_at?: string | null
        }
        Update: {
          business_shortcode?: string
          callback_url?: string | null
          company_id?: string
          consumer_key_encrypted?: string
          consumer_secret_encrypted?: string
          created_at?: string | null
          environment?: string
          id?: string
          is_enabled?: boolean | null
          passkey_encrypted?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "company_mpesa_settings_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: true
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      company_settings: {
        Row: {
          company_id: string
          created_at: string
          id: string
          settings: Json
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          company_id: string
          created_at?: string
          id?: string
          settings?: Json
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          company_id?: string
          created_at?: string
          id?: string
          settings?: Json
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "company_settings_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: true
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "company_settings_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      credit_sales: {
        Row: {
          amount: number
          amount_paid: number
          balance: number
          company_id: string | null
          created_at: string
          created_by: string
          customer_name: string
          customer_phone: string | null
          due_date: string | null
          id: string
          sale_id: string | null
          status: string
          updated_at: string
        }
        Insert: {
          amount: number
          amount_paid?: number
          balance: number
          company_id?: string | null
          created_at?: string
          created_by: string
          customer_name: string
          customer_phone?: string | null
          due_date?: string | null
          id?: string
          sale_id?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          amount?: number
          amount_paid?: number
          balance?: number
          company_id?: string | null
          created_at?: string
          created_by?: string
          customer_name?: string
          customer_phone?: string | null
          due_date?: string | null
          id?: string
          sale_id?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "credit_sales_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "credit_sales_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "credit_sales_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "sales"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_payments: {
        Row: {
          amount: number
          company_id: string | null
          created_at: string
          customer_name: string
          id: string
          notes: string | null
          payment_method: string
          received_by: string
          reference_number: string | null
          shift_id: string | null
        }
        Insert: {
          amount: number
          company_id?: string | null
          created_at?: string
          customer_name: string
          id?: string
          notes?: string | null
          payment_method?: string
          received_by: string
          reference_number?: string | null
          shift_id?: string | null
        }
        Update: {
          amount?: number
          company_id?: string | null
          created_at?: string
          customer_name?: string
          id?: string
          notes?: string | null
          payment_method?: string
          received_by?: string
          reference_number?: string | null
          shift_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "customer_payments_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_payments_received_by_fkey"
            columns: ["received_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_payments_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "shifts"
            referencedColumns: ["id"]
          },
        ]
      }
      employee_advances: {
        Row: {
          amount: number
          company_id: string
          created_at: string
          created_by: string | null
          date_issued: string
          employee_id: string
          id: string
          reason: string | null
          remaining_balance: number
          repayment_plan: string | null
          status: string
          updated_at: string
        }
        Insert: {
          amount: number
          company_id: string
          created_at?: string
          created_by?: string | null
          date_issued?: string
          employee_id: string
          id?: string
          reason?: string | null
          remaining_balance: number
          repayment_plan?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          amount?: number
          company_id?: string
          created_at?: string
          created_by?: string | null
          date_issued?: string
          employee_id?: string
          id?: string
          reason?: string | null
          remaining_balance?: number
          repayment_plan?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "employee_advances_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employee_advances_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employee_advances_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
        ]
      }
      employees: {
        Row: {
          assigned_branch: string | null
          basic_salary: number
          commission_percentage: number | null
          company_id: string
          created_at: string
          date_employed: string | null
          department: string | null
          employee_code: string
          full_name: string
          id: string
          job_title: string | null
          linked_profile_id: string | null
          national_id: string | null
          notes: string | null
          phone: string | null
          salary_type: string
          status: string
          updated_at: string
        }
        Insert: {
          assigned_branch?: string | null
          basic_salary?: number
          commission_percentage?: number | null
          company_id: string
          created_at?: string
          date_employed?: string | null
          department?: string | null
          employee_code: string
          full_name: string
          id?: string
          job_title?: string | null
          linked_profile_id?: string | null
          national_id?: string | null
          notes?: string | null
          phone?: string | null
          salary_type?: string
          status?: string
          updated_at?: string
        }
        Update: {
          assigned_branch?: string | null
          basic_salary?: number
          commission_percentage?: number | null
          company_id?: string
          created_at?: string
          date_employed?: string | null
          department?: string | null
          employee_code?: string
          full_name?: string
          id?: string
          job_title?: string | null
          linked_profile_id?: string | null
          national_id?: string | null
          notes?: string | null
          phone?: string | null
          salary_type?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "employees_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employees_linked_profile_id_fkey"
            columns: ["linked_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      eod_submissions: {
        Row: {
          actual_cash: number
          approval_notes: string | null
          approved_at: string | null
          approved_by: string | null
          bank_sales: number
          cash_sales: number
          cashier_id: string
          company_id: string | null
          created_at: string
          credit_sales: number
          excess: number
          expected_cash: number
          id: string
          mpesa_sales: number
          shift_id: string | null
          shortage: number
          status: string
          submission_date: string
          total_expenses: number
          total_sales: number
          updated_at: string
          variance_reason: string | null
        }
        Insert: {
          actual_cash?: number
          approval_notes?: string | null
          approved_at?: string | null
          approved_by?: string | null
          bank_sales?: number
          cash_sales?: number
          cashier_id: string
          company_id?: string | null
          created_at?: string
          credit_sales?: number
          excess?: number
          expected_cash?: number
          id?: string
          mpesa_sales?: number
          shift_id?: string | null
          shortage?: number
          status?: string
          submission_date?: string
          total_expenses?: number
          total_sales?: number
          updated_at?: string
          variance_reason?: string | null
        }
        Update: {
          actual_cash?: number
          approval_notes?: string | null
          approved_at?: string | null
          approved_by?: string | null
          bank_sales?: number
          cash_sales?: number
          cashier_id?: string
          company_id?: string | null
          created_at?: string
          credit_sales?: number
          excess?: number
          expected_cash?: number
          id?: string
          mpesa_sales?: number
          shift_id?: string | null
          shortage?: number
          status?: string
          submission_date?: string
          total_expenses?: number
          total_sales?: number
          updated_at?: string
          variance_reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "eod_submissions_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "eod_submissions_cashier_id_fkey"
            columns: ["cashier_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "eod_submissions_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "eod_submissions_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "shifts"
            referencedColumns: ["id"]
          },
        ]
      }
      expenses: {
        Row: {
          amount: number
          authorized_by: string | null
          cashier_id: string
          company_id: string | null
          created_at: string
          description: string | null
          id: string
          reason: string
          shift_id: string | null
        }
        Insert: {
          amount: number
          authorized_by?: string | null
          cashier_id: string
          company_id?: string | null
          created_at?: string
          description?: string | null
          id?: string
          reason: string
          shift_id?: string | null
        }
        Update: {
          amount?: number
          authorized_by?: string | null
          cashier_id?: string
          company_id?: string | null
          created_at?: string
          description?: string | null
          id?: string
          reason?: string
          shift_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "expenses_authorized_by_fkey"
            columns: ["authorized_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_cashier_id_fkey"
            columns: ["cashier_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "shifts"
            referencedColumns: ["id"]
          },
        ]
      }
      financial_snapshots: {
        Row: {
          accounts_payable_total: number | null
          accounts_receivable_total: number | null
          cash_on_hand: number | null
          company_id: string | null
          created_at: string | null
          gross_profit: number | null
          id: string
          inventory_value: number | null
          net_profit: number | null
          snapshot_date: string
          snapshot_type: string
          total_assets: number | null
          total_cogs: number | null
          total_equity: number | null
          total_expenses: number | null
          total_liabilities: number | null
          total_revenue: number | null
        }
        Insert: {
          accounts_payable_total?: number | null
          accounts_receivable_total?: number | null
          cash_on_hand?: number | null
          company_id?: string | null
          created_at?: string | null
          gross_profit?: number | null
          id?: string
          inventory_value?: number | null
          net_profit?: number | null
          snapshot_date: string
          snapshot_type: string
          total_assets?: number | null
          total_cogs?: number | null
          total_equity?: number | null
          total_expenses?: number | null
          total_liabilities?: number | null
          total_revenue?: number | null
        }
        Update: {
          accounts_payable_total?: number | null
          accounts_receivable_total?: number | null
          cash_on_hand?: number | null
          company_id?: string | null
          created_at?: string | null
          gross_profit?: number | null
          id?: string
          inventory_value?: number | null
          net_profit?: number | null
          snapshot_date?: string
          snapshot_type?: string
          total_assets?: number | null
          total_cogs?: number | null
          total_equity?: number | null
          total_expenses?: number | null
          total_liabilities?: number | null
          total_revenue?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "financial_snapshots_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      fiscal_periods: {
        Row: {
          closed_at: string | null
          closed_by: string | null
          company_id: string | null
          created_at: string | null
          end_date: string
          id: string
          period_name: string
          period_type: string
          start_date: string
          status: string
        }
        Insert: {
          closed_at?: string | null
          closed_by?: string | null
          company_id?: string | null
          created_at?: string | null
          end_date: string
          id?: string
          period_name: string
          period_type: string
          start_date: string
          status?: string
        }
        Update: {
          closed_at?: string | null
          closed_by?: string | null
          company_id?: string | null
          created_at?: string | null
          end_date?: string
          id?: string
          period_name?: string
          period_type?: string
          start_date?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "fiscal_periods_closed_by_fkey"
            columns: ["closed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fiscal_periods_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      held_bill_items: {
        Row: {
          company_id: string | null
          created_at: string
          held_bill_id: string
          id: string
          product_id: string
          quantity: number
          total_price: number
          unit_price: number
        }
        Insert: {
          company_id?: string | null
          created_at?: string
          held_bill_id: string
          id?: string
          product_id: string
          quantity: number
          total_price: number
          unit_price: number
        }
        Update: {
          company_id?: string | null
          created_at?: string
          held_bill_id?: string
          id?: string
          product_id?: string
          quantity?: number
          total_price?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "held_bill_items_held_bill_id_fkey"
            columns: ["held_bill_id"]
            isOneToOne: false
            referencedRelation: "held_bills"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "held_bill_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "expiring_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "held_bill_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      held_bills: {
        Row: {
          bill_number: string
          company_id: string | null
          created_at: string
          customer_name: string | null
          held_at: string
          held_by: string
          hold_reason: string
          id: string
          items_count: number
          status: string
          total_amount: number
          unheld_at: string | null
        }
        Insert: {
          bill_number: string
          company_id?: string | null
          created_at?: string
          customer_name?: string | null
          held_at?: string
          held_by: string
          hold_reason: string
          id?: string
          items_count?: number
          status?: string
          total_amount?: number
          unheld_at?: string | null
        }
        Update: {
          bill_number?: string
          company_id?: string | null
          created_at?: string
          customer_name?: string | null
          held_at?: string
          held_by?: string
          hold_reason?: string
          id?: string
          items_count?: number
          status?: string
          total_amount?: number
          unheld_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "held_bills_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "held_bills_held_by_fkey"
            columns: ["held_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_valuation: {
        Row: {
          cogs_this_period: number | null
          company_id: string | null
          created_at: string | null
          id: string
          product_id: string | null
          quantity_on_hand: number
          total_value: number
          unit_cost: number
          valuation_date: string
          valuation_method: string
        }
        Insert: {
          cogs_this_period?: number | null
          company_id?: string | null
          created_at?: string | null
          id?: string
          product_id?: string | null
          quantity_on_hand: number
          total_value: number
          unit_cost: number
          valuation_date: string
          valuation_method: string
        }
        Update: {
          cogs_this_period?: number | null
          company_id?: string | null
          created_at?: string | null
          id?: string
          product_id?: string | null
          quantity_on_hand?: number
          total_value?: number
          unit_cost?: number
          valuation_date?: string
          valuation_method?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_valuation_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_valuation_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "expiring_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_valuation_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      invoice_items: {
        Row: {
          company_id: string | null
          created_at: string | null
          id: string
          invoice_id: string | null
          product_id: string | null
          quantity: number
          total_price: number
          unit_price: number
        }
        Insert: {
          company_id?: string | null
          created_at?: string | null
          id?: string
          invoice_id?: string | null
          product_id?: string | null
          quantity: number
          total_price: number
          unit_price: number
        }
        Update: {
          company_id?: string | null
          created_at?: string | null
          id?: string
          invoice_id?: string | null
          product_id?: string | null
          quantity?: number
          total_price?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "invoice_items_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoice_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "expiring_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoice_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      invoices: {
        Row: {
          company_id: string | null
          created_at: string | null
          created_by: string | null
          id: string
          invoice_date: string
          invoice_number: string
          status: string | null
          supplier_id: string | null
          total_amount: number | null
          updated_at: string | null
        }
        Insert: {
          company_id?: string | null
          created_at?: string | null
          created_by?: string | null
          id?: string
          invoice_date?: string
          invoice_number: string
          status?: string | null
          supplier_id?: string | null
          total_amount?: number | null
          updated_at?: string | null
        }
        Update: {
          company_id?: string | null
          created_at?: string | null
          created_by?: string | null
          id?: string
          invoice_date?: string
          invoice_number?: string
          status?: string | null
          supplier_id?: string | null
          total_amount?: number | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "invoices_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      journal_entries: {
        Row: {
          company_id: string | null
          created_at: string | null
          created_by: string
          description: string
          entry_date: string
          entry_number: string
          id: string
          is_balanced: boolean | null
          posted_at: string | null
          posted_by: string | null
          reference_id: string | null
          reference_type: string | null
          status: string
          total_credit: number
          total_debit: number
          updated_at: string | null
        }
        Insert: {
          company_id?: string | null
          created_at?: string | null
          created_by: string
          description: string
          entry_date: string
          entry_number: string
          id?: string
          is_balanced?: boolean | null
          posted_at?: string | null
          posted_by?: string | null
          reference_id?: string | null
          reference_type?: string | null
          status?: string
          total_credit: number
          total_debit: number
          updated_at?: string | null
        }
        Update: {
          company_id?: string | null
          created_at?: string | null
          created_by?: string
          description?: string
          entry_date?: string
          entry_number?: string
          id?: string
          is_balanced?: boolean | null
          posted_at?: string | null
          posted_by?: string | null
          reference_id?: string | null
          reference_type?: string | null
          status?: string
          total_credit?: number
          total_debit?: number
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "journal_entries_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "journal_entries_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "journal_entries_posted_by_fkey"
            columns: ["posted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      journal_entry_lines: {
        Row: {
          account_id: string
          company_id: string | null
          created_at: string | null
          credit_amount: number | null
          debit_amount: number | null
          description: string | null
          id: string
          journal_entry_id: string
          line_order: number
        }
        Insert: {
          account_id: string
          company_id?: string | null
          created_at?: string | null
          credit_amount?: number | null
          debit_amount?: number | null
          description?: string | null
          id?: string
          journal_entry_id: string
          line_order: number
        }
        Update: {
          account_id?: string
          company_id?: string | null
          created_at?: string | null
          credit_amount?: number | null
          debit_amount?: number | null
          description?: string | null
          id?: string
          journal_entry_id?: string
          line_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "journal_entry_lines_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "chart_of_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "journal_entry_lines_journal_entry_id_fkey"
            columns: ["journal_entry_id"]
            isOneToOne: false
            referencedRelation: "journal_entries"
            referencedColumns: ["id"]
          },
        ]
      }
      loyalty_members: {
        Row: {
          company_id: string
          created_at: string
          customer_name: string
          id: string
          is_active: boolean
          loyalty_number: string
          phone_number: string
          points_balance: number
          tier: string
          total_points_earned: number
          total_points_redeemed: number
          updated_at: string
        }
        Insert: {
          company_id: string
          created_at?: string
          customer_name: string
          id?: string
          is_active?: boolean
          loyalty_number: string
          phone_number: string
          points_balance?: number
          tier?: string
          total_points_earned?: number
          total_points_redeemed?: number
          updated_at?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          customer_name?: string
          id?: string
          is_active?: boolean
          loyalty_number?: string
          phone_number?: string
          points_balance?: number
          tier?: string
          total_points_earned?: number
          total_points_redeemed?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "loyalty_members_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      loyalty_settings: {
        Row: {
          allow_partial_redemption: boolean | null
          company_id: string
          created_at: string
          enabled: boolean
          id: string
          max_redemption_per_transaction: number | null
          min_purchase_for_points: number
          min_redemption: number
          points_expiry_days: number | null
          points_per_ksh: number
          redemption_rate: number
          updated_at: string
          welcome_bonus: number
        }
        Insert: {
          allow_partial_redemption?: boolean | null
          company_id: string
          created_at?: string
          enabled?: boolean
          id?: string
          max_redemption_per_transaction?: number | null
          min_purchase_for_points?: number
          min_redemption?: number
          points_expiry_days?: number | null
          points_per_ksh?: number
          redemption_rate?: number
          updated_at?: string
          welcome_bonus?: number
        }
        Update: {
          allow_partial_redemption?: boolean | null
          company_id?: string
          created_at?: string
          enabled?: boolean
          id?: string
          max_redemption_per_transaction?: number | null
          min_purchase_for_points?: number
          min_redemption?: number
          points_expiry_days?: number | null
          points_per_ksh?: number
          redemption_rate?: number
          updated_at?: string
          welcome_bonus?: number
        }
        Relationships: [
          {
            foreignKeyName: "loyalty_settings_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: true
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      loyalty_transactions: {
        Row: {
          company_id: string
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          member_id: string
          points: number
          sale_id: string | null
          transaction_type: string
        }
        Insert: {
          company_id: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          member_id: string
          points: number
          sale_id?: string | null
          transaction_type: string
        }
        Update: {
          company_id?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          member_id?: string
          points?: number
          sale_id?: string | null
          transaction_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "loyalty_transactions_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "loyalty_transactions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "loyalty_transactions_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "loyalty_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "loyalty_transactions_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "sales"
            referencedColumns: ["id"]
          },
        ]
      }
      mpesa_modem_settings: {
        Row: {
          baud_rate: number | null
          com_port: string | null
          company_id: string
          created_at: string | null
          enable_auto_confirm: boolean | null
          enable_modem: boolean | null
          enable_overpayment_wallet: boolean | null
          enable_partial_payments: boolean | null
          enable_smart_matching: boolean | null
          id: string
          last_error: string | null
          last_heartbeat: string | null
          modem_label: string | null
          modem_status: string | null
          polling_interval: number | null
          sim_phone_number: string | null
          total_sms_processed: number | null
          updated_at: string | null
        }
        Insert: {
          baud_rate?: number | null
          com_port?: string | null
          company_id: string
          created_at?: string | null
          enable_auto_confirm?: boolean | null
          enable_modem?: boolean | null
          enable_overpayment_wallet?: boolean | null
          enable_partial_payments?: boolean | null
          enable_smart_matching?: boolean | null
          id?: string
          last_error?: string | null
          last_heartbeat?: string | null
          modem_label?: string | null
          modem_status?: string | null
          polling_interval?: number | null
          sim_phone_number?: string | null
          total_sms_processed?: number | null
          updated_at?: string | null
        }
        Update: {
          baud_rate?: number | null
          com_port?: string | null
          company_id?: string
          created_at?: string | null
          enable_auto_confirm?: boolean | null
          enable_modem?: boolean | null
          enable_overpayment_wallet?: boolean | null
          enable_partial_payments?: boolean | null
          enable_smart_matching?: boolean | null
          id?: string
          last_error?: string | null
          last_heartbeat?: string | null
          modem_label?: string | null
          modem_status?: string | null
          polling_interval?: number | null
          sim_phone_number?: string | null
          total_sms_processed?: number | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mpesa_modem_settings_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      mpesa_sms_audit_logs: {
        Row: {
          company_id: string
          created_at: string | null
          event_data: Json | null
          event_type: string
          id: string
          parsed_payment_id: string | null
          sms_message_id: string | null
          user_id: string | null
        }
        Insert: {
          company_id: string
          created_at?: string | null
          event_data?: Json | null
          event_type: string
          id?: string
          parsed_payment_id?: string | null
          sms_message_id?: string | null
          user_id?: string | null
        }
        Update: {
          company_id?: string
          created_at?: string | null
          event_data?: Json | null
          event_type?: string
          id?: string
          parsed_payment_id?: string | null
          sms_message_id?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mpesa_sms_audit_logs_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mpesa_sms_audit_logs_parsed_payment_id_fkey"
            columns: ["parsed_payment_id"]
            isOneToOne: false
            referencedRelation: "parsed_mpesa_payments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mpesa_sms_audit_logs_sms_message_id_fkey"
            columns: ["sms_message_id"]
            isOneToOne: false
            referencedRelation: "sms_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      mpesa_transactions: {
        Row: {
          amount: number
          checkout_request_id: string | null
          company_id: string
          created_at: string | null
          id: string
          initiated_by: string | null
          merchant_request_id: string | null
          mpesa_receipt_number: string | null
          phone_number: string
          reference_id: string | null
          reference_number: string
          reference_type: string
          result_code: string | null
          result_description: string | null
          status: string
          transaction_date: string | null
          updated_at: string | null
        }
        Insert: {
          amount: number
          checkout_request_id?: string | null
          company_id: string
          created_at?: string | null
          id?: string
          initiated_by?: string | null
          merchant_request_id?: string | null
          mpesa_receipt_number?: string | null
          phone_number: string
          reference_id?: string | null
          reference_number: string
          reference_type: string
          result_code?: string | null
          result_description?: string | null
          status?: string
          transaction_date?: string | null
          updated_at?: string | null
        }
        Update: {
          amount?: number
          checkout_request_id?: string | null
          company_id?: string
          created_at?: string | null
          id?: string
          initiated_by?: string | null
          merchant_request_id?: string | null
          mpesa_receipt_number?: string | null
          phone_number?: string
          reference_id?: string | null
          reference_number?: string
          reference_type?: string
          result_code?: string | null
          result_description?: string | null
          status?: string
          transaction_date?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mpesa_transactions_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mpesa_transactions_initiated_by_fkey"
            columns: ["initiated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      order_items: {
        Row: {
          company_id: string | null
          created_at: string
          id: string
          order_id: string
          product_id: string
          quantity: number
          total_price: number
          unit_price: number
        }
        Insert: {
          company_id?: string | null
          created_at?: string
          id?: string
          order_id: string
          product_id: string
          quantity: number
          total_price: number
          unit_price: number
        }
        Update: {
          company_id?: string | null
          created_at?: string
          id?: string
          order_id?: string
          product_id?: string
          quantity?: number
          total_price?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "purchase_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "expiring_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      parsed_mpesa_payments: {
        Row: {
          account_reference: string | null
          amount: number
          company_id: string
          created_at: string | null
          customer_name: string | null
          id: string
          last_retry_at: string | null
          match_status: string | null
          match_type: string | null
          matched_ar_id: string | null
          matched_at: string | null
          matched_by: string | null
          matched_credit_sale_id: string | null
          matched_invoice_id: string | null
          matched_sale_id: string | null
          notes: string | null
          overpayment_amount: number | null
          payment_status: string | null
          phone_number: string
          retry_count: number | null
          sms_message_id: string | null
          transaction_code: string
          transaction_date: string | null
          underpayment_amount: number | null
          updated_at: string | null
        }
        Insert: {
          account_reference?: string | null
          amount: number
          company_id: string
          created_at?: string | null
          customer_name?: string | null
          id?: string
          last_retry_at?: string | null
          match_status?: string | null
          match_type?: string | null
          matched_ar_id?: string | null
          matched_at?: string | null
          matched_by?: string | null
          matched_credit_sale_id?: string | null
          matched_invoice_id?: string | null
          matched_sale_id?: string | null
          notes?: string | null
          overpayment_amount?: number | null
          payment_status?: string | null
          phone_number: string
          retry_count?: number | null
          sms_message_id?: string | null
          transaction_code: string
          transaction_date?: string | null
          underpayment_amount?: number | null
          updated_at?: string | null
        }
        Update: {
          account_reference?: string | null
          amount?: number
          company_id?: string
          created_at?: string | null
          customer_name?: string | null
          id?: string
          last_retry_at?: string | null
          match_status?: string | null
          match_type?: string | null
          matched_ar_id?: string | null
          matched_at?: string | null
          matched_by?: string | null
          matched_credit_sale_id?: string | null
          matched_invoice_id?: string | null
          matched_sale_id?: string | null
          notes?: string | null
          overpayment_amount?: number | null
          payment_status?: string | null
          phone_number?: string
          retry_count?: number | null
          sms_message_id?: string | null
          transaction_code?: string
          transaction_date?: string | null
          underpayment_amount?: number | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "parsed_mpesa_payments_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "parsed_mpesa_payments_matched_ar_id_fkey"
            columns: ["matched_ar_id"]
            isOneToOne: false
            referencedRelation: "accounts_receivable"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "parsed_mpesa_payments_matched_credit_sale_id_fkey"
            columns: ["matched_credit_sale_id"]
            isOneToOne: false
            referencedRelation: "credit_sales"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "parsed_mpesa_payments_sms_message_id_fkey"
            columns: ["sms_message_id"]
            isOneToOne: false
            referencedRelation: "sms_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      payroll_records: {
        Row: {
          advance_deduction: number | null
          approved_at: string | null
          approved_by: string | null
          basic_salary: number
          bonus: number | null
          commission_earned: number | null
          company_id: string
          created_at: string
          employee_id: string
          id: string
          net_salary: number
          notes: string | null
          other_deductions: number | null
          paid_by: string | null
          pay_period_end: string
          pay_period_start: string
          payment_date: string | null
          payment_method: string | null
          payment_status: string
          updated_at: string
        }
        Insert: {
          advance_deduction?: number | null
          approved_at?: string | null
          approved_by?: string | null
          basic_salary?: number
          bonus?: number | null
          commission_earned?: number | null
          company_id: string
          created_at?: string
          employee_id: string
          id?: string
          net_salary?: number
          notes?: string | null
          other_deductions?: number | null
          paid_by?: string | null
          pay_period_end: string
          pay_period_start: string
          payment_date?: string | null
          payment_method?: string | null
          payment_status?: string
          updated_at?: string
        }
        Update: {
          advance_deduction?: number | null
          approved_at?: string | null
          approved_by?: string | null
          basic_salary?: number
          bonus?: number | null
          commission_earned?: number | null
          company_id?: string
          created_at?: string
          employee_id?: string
          id?: string
          net_salary?: number
          notes?: string | null
          other_deductions?: number | null
          paid_by?: string | null
          pay_period_end?: string
          pay_period_start?: string
          payment_date?: string | null
          payment_method?: string | null
          payment_status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payroll_records_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payroll_records_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payroll_records_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payroll_records_paid_by_fkey"
            columns: ["paid_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      pending_approvals: {
        Row: {
          approval_type: string
          company_id: string | null
          created_at: string
          entity_data: Json
          entity_id: string
          id: string
          requested_by: string
          review_notes: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          workflow_id: string | null
        }
        Insert: {
          approval_type: string
          company_id?: string | null
          created_at?: string
          entity_data: Json
          entity_id: string
          id?: string
          requested_by: string
          review_notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          workflow_id?: string | null
        }
        Update: {
          approval_type?: string
          company_id?: string | null
          created_at?: string
          entity_data?: Json
          entity_id?: string
          id?: string
          requested_by?: string
          review_notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          workflow_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pending_approvals_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pending_approvals_workflow_id_fkey"
            columns: ["workflow_id"]
            isOneToOne: false
            referencedRelation: "approval_workflows"
            referencedColumns: ["id"]
          },
        ]
      }
      product_batches: {
        Row: {
          batch_number: string
          company_id: string | null
          cost_price: number | null
          created_at: string
          expiry_date: string | null
          id: string
          is_active: boolean | null
          manufacturing_date: string | null
          notes: string | null
          product_id: string
          quantity: number
          received_date: string | null
          selling_price: number | null
          supplier_id: string | null
          updated_at: string
        }
        Insert: {
          batch_number: string
          company_id?: string | null
          cost_price?: number | null
          created_at?: string
          expiry_date?: string | null
          id?: string
          is_active?: boolean | null
          manufacturing_date?: string | null
          notes?: string | null
          product_id: string
          quantity?: number
          received_date?: string | null
          selling_price?: number | null
          supplier_id?: string | null
          updated_at?: string
        }
        Update: {
          batch_number?: string
          company_id?: string | null
          cost_price?: number | null
          created_at?: string
          expiry_date?: string | null
          id?: string
          is_active?: boolean | null
          manufacturing_date?: string | null
          notes?: string | null
          product_id?: string
          quantity?: number
          received_date?: string | null
          selling_price?: number | null
          supplier_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_batches_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_batches_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "expiring_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_batches_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_batches_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          barcode: string | null
          batch_number: string | null
          blocked_from_selling: boolean
          category_id: string | null
          category_name: string | null
          code: string
          company_id: string | null
          cost_price: number | null
          created_at: string
          expiry_date: string | null
          id: string
          image_url: string | null
          is_active: boolean
          item_type: string | null
          manufacturing_date: string | null
          min_stock_level: number | null
          name: string
          price: number
          stock_quantity: number
          supplier_id: string | null
          unit_of_measure: string | null
          updated_at: string
          weight: number | null
          wholesale_price: number | null
        }
        Insert: {
          barcode?: string | null
          batch_number?: string | null
          blocked_from_selling?: boolean
          category_id?: string | null
          category_name?: string | null
          code: string
          company_id?: string | null
          cost_price?: number | null
          created_at?: string
          expiry_date?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean
          item_type?: string | null
          manufacturing_date?: string | null
          min_stock_level?: number | null
          name: string
          price: number
          stock_quantity?: number
          supplier_id?: string | null
          unit_of_measure?: string | null
          updated_at?: string
          weight?: number | null
          wholesale_price?: number | null
        }
        Update: {
          barcode?: string | null
          batch_number?: string | null
          blocked_from_selling?: boolean
          category_id?: string | null
          category_name?: string | null
          code?: string
          company_id?: string | null
          cost_price?: number | null
          created_at?: string
          expiry_date?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean
          item_type?: string | null
          manufacturing_date?: string | null
          min_stock_level?: number | null
          name?: string
          price?: number
          stock_quantity?: number
          supplier_id?: string | null
          unit_of_measure?: string | null
          updated_at?: string
          weight?: number | null
          wholesale_price?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "products_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "products_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "products_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          company_id: string | null
          company_schema: string | null
          created_at: string
          fingerprint: string | null
          full_name: string
          id: string
          id_number: string | null
          is_active: boolean
          phone_number: string | null
          role: Database["public"]["Enums"]["user_role"]
          updated_at: string
          user_id: string
          username: string
        }
        Insert: {
          company_id?: string | null
          company_schema?: string | null
          created_at?: string
          fingerprint?: string | null
          full_name: string
          id?: string
          id_number?: string | null
          is_active?: boolean
          phone_number?: string | null
          role?: Database["public"]["Enums"]["user_role"]
          updated_at?: string
          user_id: string
          username: string
        }
        Update: {
          company_id?: string | null
          company_schema?: string | null
          created_at?: string
          fingerprint?: string | null
          full_name?: string
          id?: string
          id_number?: string | null
          is_active?: boolean
          phone_number?: string | null
          role?: Database["public"]["Enums"]["user_role"]
          updated_at?: string
          user_id?: string
          username?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      purchase_order_items: {
        Row: {
          company_id: string | null
          created_at: string | null
          discount: number | null
          id: string
          product_code: string | null
          product_id: string | null
          product_name: string
          purchase_order_id: string
          quantity: number
          received_quantity: number
          tax: number | null
          total_price: number
          unit_price: number
        }
        Insert: {
          company_id?: string | null
          created_at?: string | null
          discount?: number | null
          id?: string
          product_code?: string | null
          product_id?: string | null
          product_name: string
          purchase_order_id: string
          quantity?: number
          received_quantity?: number
          tax?: number | null
          total_price?: number
          unit_price?: number
        }
        Update: {
          company_id?: string | null
          created_at?: string | null
          discount?: number | null
          id?: string
          product_code?: string | null
          product_id?: string | null
          product_name?: string
          purchase_order_id?: string
          quantity?: number
          received_quantity?: number
          tax?: number | null
          total_price?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "purchase_order_items_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "expiring_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_order_items_purchase_order_id_fkey"
            columns: ["purchase_order_id"]
            isOneToOne: false
            referencedRelation: "purchase_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      purchase_orders: {
        Row: {
          company_id: string | null
          created_at: string
          created_by: string | null
          discount_amount: number | null
          expected_delivery: string | null
          id: string
          notes: string | null
          order_date: string
          order_number: string
          status: string
          subtotal: number | null
          supplier_id: string
          tax_amount: number | null
          total_amount: number
          updated_at: string
        }
        Insert: {
          company_id?: string | null
          created_at?: string
          created_by?: string | null
          discount_amount?: number | null
          expected_delivery?: string | null
          id?: string
          notes?: string | null
          order_date?: string
          order_number?: string
          status?: string
          subtotal?: number | null
          supplier_id: string
          tax_amount?: number | null
          total_amount?: number
          updated_at?: string
        }
        Update: {
          company_id?: string | null
          created_at?: string
          created_by?: string | null
          discount_amount?: number | null
          expected_delivery?: string | null
          id?: string
          notes?: string | null
          order_date?: string
          order_number?: string
          status?: string
          subtotal?: number | null
          supplier_id?: string
          tax_amount?: number | null
          total_amount?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "purchase_orders_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_orders_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_orders_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      sale_items: {
        Row: {
          company_id: string | null
          id: string
          product_id: string
          quantity: number
          sale_id: string
          total_price: number
          unit_price: number
        }
        Insert: {
          company_id?: string | null
          id?: string
          product_id: string
          quantity: number
          sale_id: string
          total_price: number
          unit_price: number
        }
        Update: {
          company_id?: string | null
          id?: string
          product_id?: string
          quantity?: number
          sale_id?: string
          total_price?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "sale_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "expiring_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sale_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sale_items_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "sales"
            referencedColumns: ["id"]
          },
        ]
      }
      sales: {
        Row: {
          cashier_id: string
          company_id: string | null
          created_at: string
          discount_amount: number | null
          id: string
          payment_method: Database["public"]["Enums"]["payment_method"]
          shift_id: string | null
          tax_amount: number | null
          total_amount: number
        }
        Insert: {
          cashier_id: string
          company_id?: string | null
          created_at?: string
          discount_amount?: number | null
          id?: string
          payment_method: Database["public"]["Enums"]["payment_method"]
          shift_id?: string | null
          tax_amount?: number | null
          total_amount: number
        }
        Update: {
          cashier_id?: string
          company_id?: string | null
          created_at?: string
          discount_amount?: number | null
          id?: string
          payment_method?: Database["public"]["Enums"]["payment_method"]
          shift_id?: string | null
          tax_amount?: number | null
          total_amount?: number
        }
        Relationships: [
          {
            foreignKeyName: "sales_cashier_id_fkey"
            columns: ["cashier_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "shifts"
            referencedColumns: ["id"]
          },
        ]
      }
      shifts: {
        Row: {
          cashier_id: string
          closed_at: string | null
          closing_cash: number | null
          company_id: string | null
          id: string
          notes: string | null
          opened_at: string
          opening_cash: number
          status: Database["public"]["Enums"]["shift_status"]
        }
        Insert: {
          cashier_id: string
          closed_at?: string | null
          closing_cash?: number | null
          company_id?: string | null
          id?: string
          notes?: string | null
          opened_at?: string
          opening_cash?: number
          status?: Database["public"]["Enums"]["shift_status"]
        }
        Update: {
          cashier_id?: string
          closed_at?: string | null
          closing_cash?: number | null
          company_id?: string | null
          id?: string
          notes?: string | null
          opened_at?: string
          opening_cash?: number
          status?: Database["public"]["Enums"]["shift_status"]
        }
        Relationships: [
          {
            foreignKeyName: "shifts_cashier_id_fkey"
            columns: ["cashier_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shifts_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      sms_messages: {
        Row: {
          company_id: string
          created_at: string | null
          id: string
          message: string
          processed: boolean | null
          processing_status: string | null
          received_at: string
          sender: string
          sim_number: string | null
        }
        Insert: {
          company_id: string
          created_at?: string | null
          id?: string
          message: string
          processed?: boolean | null
          processing_status?: string | null
          received_at?: string
          sender: string
          sim_number?: string | null
        }
        Update: {
          company_id?: string
          created_at?: string | null
          id?: string
          message?: string
          processed?: boolean | null
          processing_status?: string | null
          received_at?: string
          sender?: string
          sim_number?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sms_messages_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_adjustments: {
        Row: {
          adjusted_by: string
          adjustment_type: string
          company_id: string | null
          created_at: string | null
          id: string
          notes: string | null
          product_id: string
          quantity: number
          reason: string
          updated_at: string | null
        }
        Insert: {
          adjusted_by: string
          adjustment_type: string
          company_id?: string | null
          created_at?: string | null
          id?: string
          notes?: string | null
          product_id: string
          quantity: number
          reason: string
          updated_at?: string | null
        }
        Update: {
          adjusted_by?: string
          adjustment_type?: string
          company_id?: string | null
          created_at?: string | null
          id?: string
          notes?: string | null
          product_id?: string
          quantity?: number
          reason?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "stock_adjustments_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_movements: {
        Row: {
          company_id: string | null
          created_at: string
          id: string
          movement_type: string
          product_id: string
          quantity: number
          reason: string | null
          user_id: string
        }
        Insert: {
          company_id?: string | null
          created_at?: string
          id?: string
          movement_type: string
          product_id: string
          quantity: number
          reason?: string | null
          user_id: string
        }
        Update: {
          company_id?: string | null
          created_at?: string
          id?: string
          movement_type?: string
          product_id?: string
          quantity?: number
          reason?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_movements_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "expiring_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_ledger: {
        Row: {
          balance: number | null
          company_id: string | null
          created_at: string | null
          credit_amount: number | null
          debit_amount: number | null
          description: string
          entry_date: string
          id: string
          reference: string | null
          reference_id: string | null
          reference_type: string | null
          supplier_id: string
        }
        Insert: {
          balance?: number | null
          company_id?: string | null
          created_at?: string | null
          credit_amount?: number | null
          debit_amount?: number | null
          description: string
          entry_date?: string
          id?: string
          reference?: string | null
          reference_id?: string | null
          reference_type?: string | null
          supplier_id: string
        }
        Update: {
          balance?: number | null
          company_id?: string | null
          created_at?: string | null
          credit_amount?: number | null
          debit_amount?: number | null
          description?: string
          entry_date?: string
          id?: string
          reference?: string | null
          reference_id?: string | null
          reference_type?: string | null
          supplier_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "supplier_ledger_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_ledger_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_payments: {
        Row: {
          amount: number
          company_id: string | null
          created_at: string | null
          id: string
          notes: string | null
          paid_by: string | null
          payment_date: string
          payment_method: string
          reference_number: string | null
          supplier_id: string
          updated_at: string | null
        }
        Insert: {
          amount: number
          company_id?: string | null
          created_at?: string | null
          id?: string
          notes?: string | null
          paid_by?: string | null
          payment_date?: string
          payment_method?: string
          reference_number?: string | null
          supplier_id: string
          updated_at?: string | null
        }
        Update: {
          amount?: number
          company_id?: string | null
          created_at?: string | null
          id?: string
          notes?: string | null
          paid_by?: string | null
          payment_date?: string
          payment_method?: string
          reference_number?: string | null
          supplier_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "supplier_payments_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_payments_paid_by_fkey"
            columns: ["paid_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_payments_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      suppliers: {
        Row: {
          address: string | null
          company_id: string | null
          contact_person: string
          created_at: string
          email: string | null
          id: string
          is_active: boolean
          name: string
          notes: string | null
          opening_balance: number | null
          payment_terms: string | null
          phone: string
          tax_pin: string | null
          updated_at: string
        }
        Insert: {
          address?: string | null
          company_id?: string | null
          contact_person: string
          created_at?: string
          email?: string | null
          id?: string
          is_active?: boolean
          name: string
          notes?: string | null
          opening_balance?: number | null
          payment_terms?: string | null
          phone: string
          tax_pin?: string | null
          updated_at?: string
        }
        Update: {
          address?: string | null
          company_id?: string | null
          contact_person?: string
          created_at?: string
          email?: string | null
          id?: string
          is_active?: boolean
          name?: string
          notes?: string | null
          opening_balance?: number | null
          payment_terms?: string | null
          phone?: string
          tax_pin?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "suppliers_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      system_announcements: {
        Row: {
          announcement_type: string
          company_id: string | null
          created_at: string
          created_by: string
          expires_at: string | null
          id: string
          is_active: boolean | null
          message: string
          target_company_id: string | null
          target_type: string
          title: string
        }
        Insert: {
          announcement_type?: string
          company_id?: string | null
          created_at?: string
          created_by: string
          expires_at?: string | null
          id?: string
          is_active?: boolean | null
          message: string
          target_company_id?: string | null
          target_type?: string
          title: string
        }
        Update: {
          announcement_type?: string
          company_id?: string | null
          created_at?: string
          created_by?: string
          expires_at?: string | null
          id?: string
          is_active?: boolean | null
          message?: string
          target_company_id?: string | null
          target_type?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "system_announcements_target_company_id_fkey"
            columns: ["target_company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      system_settings: {
        Row: {
          company_id: string | null
          description: string | null
          id: string
          key: string
          updated_at: string
          updated_by: string | null
          value: string
        }
        Insert: {
          company_id?: string | null
          description?: string | null
          id?: string
          key: string
          updated_at?: string
          updated_by?: string | null
          value: string
        }
        Update: {
          company_id?: string | null
          description?: string | null
          id?: string
          key?: string
          updated_at?: string
          updated_by?: string | null
          value?: string
        }
        Relationships: [
          {
            foreignKeyName: "system_settings_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      tax_ledger: {
        Row: {
          company_id: string | null
          created_at: string | null
          id: string
          is_collected: boolean | null
          is_payable: boolean | null
          reference_id: string | null
          reference_type: string
          tax_amount: number
          tax_rate: number
          tax_type: string
          taxable_amount: number
          transaction_date: string
        }
        Insert: {
          company_id?: string | null
          created_at?: string | null
          id?: string
          is_collected?: boolean | null
          is_payable?: boolean | null
          reference_id?: string | null
          reference_type: string
          tax_amount: number
          tax_rate: number
          tax_type: string
          taxable_amount: number
          transaction_date: string
        }
        Update: {
          company_id?: string | null
          created_at?: string | null
          id?: string
          is_collected?: boolean | null
          is_payable?: boolean | null
          reference_id?: string | null
          reference_type?: string
          tax_amount?: number
          tax_rate?: number
          tax_type?: string
          taxable_amount?: number
          transaction_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "tax_ledger_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      user_permissions: {
        Row: {
          company_id: string | null
          created_at: string
          enabled: boolean
          id: string
          permission_key: string
          updated_at: string
          user_id: string
        }
        Insert: {
          company_id?: string | null
          created_at?: string
          enabled?: boolean
          id?: string
          permission_key: string
          updated_at?: string
          user_id: string
        }
        Update: {
          company_id?: string | null
          created_at?: string
          enabled?: boolean
          id?: string
          permission_key?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          company_id: string | null
          created_at: string
          id: string
          role: Database["public"]["Enums"]["user_role"]
          user_id: string
        }
        Insert: {
          company_id?: string | null
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["user_role"]
          user_id: string
        }
        Update: {
          company_id?: string | null
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["user_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      expiring_products: {
        Row: {
          batch_number: string | null
          code: string | null
          company_id: string | null
          cost_price: number | null
          days_to_expiry: number | null
          expiry_date: string | null
          expiry_status: string | null
          id: string | null
          name: string | null
          price: number | null
          stock_quantity: number | null
        }
        Insert: {
          batch_number?: string | null
          code?: string | null
          company_id?: string | null
          cost_price?: number | null
          days_to_expiry?: never
          expiry_date?: string | null
          expiry_status?: never
          id?: string | null
          name?: string | null
          price?: number | null
          stock_quantity?: number | null
        }
        Update: {
          batch_number?: string | null
          code?: string | null
          company_id?: string | null
          cost_price?: number | null
          days_to_expiry?: never
          expiry_date?: string | null
          expiry_status?: never
          id?: string | null
          name?: string | null
          price?: number | null
          stock_quantity?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "products_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      check_company_access: {
        Args: { target_company_id: string }
        Returns: boolean
      }
      create_company_schema:
        | {
            Args: { company_id: string; schema_name: string }
            Returns: undefined
          }
        | { Args: { new_schema: string }; Returns: undefined }
      get_current_company_id: { Args: never; Returns: string }
      get_user_company_id: { Args: never; Returns: string }
      get_user_role: {
        Args: { user_uuid: string }
        Returns: Database["public"]["Enums"]["user_role"]
      }
      get_user_role_from_table: {
        Args: { _user_id: string }
        Returns: Database["public"]["Enums"]["user_role"]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["user_role"]
          _user_id: string
        }
        Returns: boolean
      }
    }
    Enums: {
      payment_method: "cash" | "mpesa" | "bank"
      shift_status: "open" | "closed"
      user_role:
        | "admin"
        | "manager"
        | "supervisor"
        | "cashier"
        | "super_admin"
        | "owner"
        | "accountant"
        | "storekeeper"
        | "hr_manager"
        | "viewer"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      payment_method: ["cash", "mpesa", "bank"],
      shift_status: ["open", "closed"],
      user_role: [
        "admin",
        "manager",
        "supervisor",
        "cashier",
        "super_admin",
        "owner",
        "accountant",
        "storekeeper",
        "hr_manager",
        "viewer",
      ],
    },
  },
} as const
