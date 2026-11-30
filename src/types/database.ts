// ============================================================
// Tipe TypeScript otomatis dari Skema Database Supabase
// Update dengan: npx supabase gen types typescript --project-id <ref> > src/types/database.ts
// ============================================================

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type AppCategory = 'umkm' | 'pelajar' | 'keluarga';
export type WalletType = 'cash' | 'bank' | 'ewallet';
export type TransactionType = 'income' | 'expense' | 'transfer';

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: '12';
  };
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          full_name: string | null;
          avatar_url: string | null;
          active_category: AppCategory | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          full_name?: string | null;
          avatar_url?: string | null;
          active_category?: AppCategory | null;
        };
        Update: {
          full_name?: string | null;
          avatar_url?: string | null;
          active_category?: AppCategory | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      user_categories: {
        Row: {
          id: string;
          user_id: string;
          category: AppCategory;
          onboarding_completed: boolean;
          onboarding_data: Json;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          category: AppCategory;
          onboarding_completed?: boolean;
          onboarding_data?: Json;
        };
        Update: {
          onboarding_completed?: boolean;
          onboarding_data?: Json;
          updated_at?: string;
        };
        Relationships: [];
      };
      wallets: {
        Row: {
          id: string;
          user_id: string;
          app_category: AppCategory;
          name: string;
          type: WalletType;
          balance: number;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          app_category: AppCategory;
          name: string;
          type?: WalletType;
          balance?: number;
          is_active?: boolean;
        };
        Update: {
          name?: string;
          type?: WalletType;
          balance?: number;
          is_active?: boolean;
          updated_at?: string;
        };
        Relationships: [];
      };
      transaction_categories: {
        Row: {
          id: string;
          user_id: string | null;
          app_category: AppCategory;
          type: 'income' | 'expense';
          name: string;
          icon: string;
          sort_order: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string | null;
          app_category: AppCategory;
          type: 'income' | 'expense';
          name: string;
          icon?: string;
          sort_order?: number;
        };
        Update: {
          name?: string;
          icon?: string;
          sort_order?: number;
        };
        Relationships: [];
      };
      transactions: {
        Row: {
          id: string;
          user_id: string;
          app_category: AppCategory;
          wallet_id: string;
          to_wallet_id: string | null;
          category_id: string | null;
          type: TransactionType;
          amount: number;
          transaction_date: string;
          note: string | null;
          receipt_path: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          app_category: AppCategory;
          wallet_id: string;
          to_wallet_id?: string | null;
          category_id?: string | null;
          type: TransactionType;
          amount: number;
          transaction_date?: string;
          note?: string | null;
          receipt_path?: string | null;
        };
        Update: {
          category_id?: string | null;
          note?: string | null;
          receipt_path?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      budgets: {
        Row: {
          id: string;
          user_id: string;
          app_category: AppCategory;
          category_id: string | null;
          month_year: string;
          limit_amount: number;
          alert_threshold_pct: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          app_category: AppCategory;
          category_id?: string | null;
          month_year: string;
          limit_amount: number;
          alert_threshold_pct?: number;
        };
        Update: {
          limit_amount?: number;
          alert_threshold_pct?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      materials: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          unit: string;
          unit_price: number;
          stock_qty: number;
          min_stock: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          name: string;
          unit?: string;
          unit_price?: number;
          stock_qty?: number;
          min_stock?: number;
        };
        Update: { name?: string; unit?: string; unit_price?: number; stock_qty?: number; min_stock?: number; updated_at?: string };
        Relationships: [];
      };
      products: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          sku: string | null;
          production_cost: number;
          target_margin_pct: number;
          selling_price: number | null;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          name: string;
          sku?: string | null;
          production_cost?: number;
          target_margin_pct?: number;
          selling_price?: number | null;
          is_active?: boolean;
        };
        Update: {
          name?: string; sku?: string | null; production_cost?: number;
          target_margin_pct?: number; selling_price?: number | null; is_active?: boolean; updated_at?: string;
        };
        Relationships: [];
      };
      product_materials: {
        Row: { id: string; user_id: string; product_id: string; material_id: string; quantity: number; created_at: string };
        Insert: { id?: string; user_id: string; product_id: string; material_id: string; quantity: number };
        Update: { quantity?: number };
        Relationships: [];
      };
      children: {
        Row: {
          id: string; user_id: string; name: string; school_name: string | null;
          grade: string | null; spp_amount: number; spp_due_day: number; is_active: boolean;
          created_at: string; updated_at: string;
        };
        Insert: {
          id?: string; user_id: string; name: string; school_name?: string | null;
          grade?: string | null; spp_amount?: number; spp_due_day?: number; is_active?: boolean;
        };
        Update: {
          name?: string; school_name?: string | null; grade?: string | null;
          spp_amount?: number; spp_due_day?: number; is_active?: boolean; updated_at?: string;
        };
        Relationships: [];
      };
      reminders: {
        Row: {
          id: string; user_id: string; app_category: AppCategory; child_id: string | null;
          title: string; amount: number; due_date: string; billing_month: string;
          is_paid: boolean; paid_at: string | null; transaction_id: string | null;
          created_at: string; updated_at: string;
        };
        Insert: {
          id?: string; user_id: string; app_category: AppCategory; child_id?: string | null;
          title: string; amount?: number; due_date: string; billing_month: string;
          is_paid?: boolean; paid_at?: string | null; transaction_id?: string | null;
        };
        Update: {
          is_paid?: boolean; paid_at?: string | null; transaction_id?: string | null; updated_at?: string;
        };
        Relationships: [];
      };
      savings_goals: {
        Row: {
          id: string; user_id: string; app_category: AppCategory; title: string;
          target_amount: number; current_amount: number; monthly_saving_plan: number;
          target_date: string | null; is_completed: boolean; created_at: string; updated_at: string;
        };
        Insert: {
          id?: string; user_id: string; app_category: AppCategory; title: string;
          target_amount: number; current_amount?: number; monthly_saving_plan?: number;
          target_date?: string | null; is_completed?: boolean;
        };
        Update: {
          title?: string; target_amount?: number; current_amount?: number;
          monthly_saving_plan?: number; target_date?: string | null; is_completed?: boolean; updated_at?: string;
        };
        Relationships: [];
      };
      receivables_payables: {
        Row: {
          id: string; user_id: string; type: 'receivable' | 'payable'; party_name: string;
          amount: number; paid_amount: number; due_date: string | null; note: string | null;
          is_settled: boolean; created_at: string; updated_at: string;
        };
        Insert: {
          id?: string; user_id: string; type: 'receivable' | 'payable'; party_name: string;
          amount: number; paid_amount?: number; due_date?: string | null; note?: string | null; is_settled?: boolean;
        };
        Update: {
          paid_amount?: number; due_date?: string | null; note?: string | null; is_settled?: boolean; updated_at?: string;
        };
        Relationships: [];
      };
      subscriptions: {
        Row: {
          id: string; user_id: string; name: string; amount: number;
          billing_day: number; cycle: 'monthly' | 'yearly'; is_active: boolean;
          created_at: string; updated_at: string;
        };
        Insert: {
          id?: string; user_id: string; name: string; amount?: number;
          billing_day?: number; cycle?: 'monthly' | 'yearly'; is_active?: boolean;
        };
        Update: {
          name?: string; amount?: number; billing_day?: number; cycle?: 'monthly' | 'yearly'; is_active?: boolean; updated_at?: string;
        };
        Relationships: [];
      };
      bills: {
        Row: {
          id: string; user_id: string; app_category: AppCategory; title: string;
          category: string; amount: number; due_day: number; is_active: boolean;
          created_at: string; updated_at: string;
        };
        Insert: {
          id?: string; user_id: string; app_category?: AppCategory; title: string;
          category?: string; amount?: number; due_day?: number; is_active?: boolean;
        };
        Update: {
          title?: string; category?: string; amount?: number; due_day?: number; is_active?: boolean; updated_at?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      create_transaction_and_update_wallet: {
        Args: {
          p_user_id: string; p_app_category: AppCategory; p_wallet_id: string;
          p_to_wallet_id: string | null; p_category_id: string | null;
          p_type: TransactionType; p_amount: number; p_transaction_date: string;
          p_note: string | null; p_receipt_path: string | null;
        };
        Returns: string;
      };
      delete_transaction_and_revert_wallet: {
        Args: { p_user_id: string; p_transaction_id: string };
        Returns: void;
      };
    };
    Enums: {
      app_category_enum: AppCategory;
      wallet_type_enum: WalletType;
      transaction_type_enum: TransactionType;
    };
    CompositeTypes: Record<string, never>;
  };
};
