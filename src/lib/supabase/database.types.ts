// Types for the database in supabase/migrations/0001_init.sql (same shape as `supabase gen types`).

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: "13";
  };
  public: {
    Tables: {
      reports: {
        Row: {
          id: string;
          user_id: string;
          patient_name: string | null;
          hospital_name: string;
          report_date: string;
          report_time: string | null;
          files: Json;
          file_hash: string | null;
          extraction_method: string;
          notes: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          patient_name?: string | null;
          hospital_name: string;
          report_date: string;
          report_time?: string | null;
          files?: Json;
          file_hash?: string | null;
          extraction_method?: string;
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          patient_name?: string | null;
          hospital_name?: string;
          report_date?: string;
          report_time?: string | null;
          files?: Json;
          file_hash?: string | null;
          extraction_method?: string;
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      test_results: {
        Row: {
          id: string;
          report_id: string;
          user_id: string;
          test_type: string;
          test_name: string;
          raw_name: string | null;
          result_value: string;
          numeric_value: number | null;
          unit: string | null;
          reference_value: string | null;
          status: string;
          report_date: string;
          report_time: string | null;
          hospital_name: string;
          patient_name: string | null;
          position: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          report_id: string;
          user_id?: string;
          test_type?: string;
          test_name: string;
          raw_name?: string | null;
          result_value: string;
          numeric_value?: number | null;
          unit?: string | null;
          reference_value?: string | null;
          status?: string;
          report_date?: string;
          report_time?: string | null;
          hospital_name?: string;
          patient_name?: string | null;
          position?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          report_id?: string;
          user_id?: string;
          test_type?: string;
          test_name?: string;
          raw_name?: string | null;
          result_value?: string;
          numeric_value?: number | null;
          unit?: string | null;
          reference_value?: string | null;
          status?: string;
          report_date?: string;
          report_time?: string | null;
          hospital_name?: string;
          patient_name?: string | null;
          position?: number;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "test_results_report_id_fkey";
            columns: ["report_id"];
            isOneToOne: false;
            referencedRelation: "reports";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: { [_ in never]: never };
    Functions: {
      save_report: {
        Args: { report: Json; tests: Json };
        Returns: string;
      };
      update_report: {
        Args: { report_id: string; report: Json; tests: Json };
        Returns: undefined;
      };
      insert_results: {
        Args: { target_report: string; tests: Json };
        Returns: undefined;
      };
      delete_my_account: {
        Args: never;
        Returns: undefined;
      };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};
