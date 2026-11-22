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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      aliases: {
        Row: {
          emp_id: string
          key: string
          owner_id: string
        }
        Insert: {
          emp_id: string
          key: string
          owner_id?: string
        }
        Update: {
          emp_id?: string
          key?: string
          owner_id?: string
        }
        Relationships: []
      }
      att_months: {
        Row: {
          data: Json
          month: string
          owner_id: string
        }
        Insert: {
          data: Json
          month: string
          owner_id?: string
        }
        Update: {
          data?: Json
          month?: string
          owner_id?: string
        }
        Relationships: []
      }
      attendance: {
        Row: {
          appr: Json | null
          d: string
          emp_id: string
          man: Json | null
          owner_id: string
          punches: string[]
        }
        Insert: {
          appr?: Json | null
          d: string
          emp_id: string
          man?: Json | null
          owner_id?: string
          punches?: string[]
        }
        Update: {
          appr?: Json | null
          d?: string
          emp_id?: string
          man?: Json | null
          owner_id?: string
          punches?: string[]
        }
        Relationships: []
      }
      audit_log: {
        Row: {
          action: string
          detail: string | null
          id: number
          owner_id: string
          t: string
          user_email: string | null
        }
        Insert: {
          action: string
          detail?: string | null
          id?: number
          owner_id?: string
          t?: string
          user_email?: string | null
        }
        Update: {
          action?: string
          detail?: string | null
          id?: number
          owner_id?: string
          t?: string
          user_email?: string | null
        }
        Relationships: []
      }
      closed_months: {
        Row: {
          by: string | null
          closed_at: string | null
          month: string
          owner_id: string
          summary: Json | null
        }
        Insert: {
          by?: string | null
          closed_at?: string | null
          month: string
          owner_id?: string
          summary?: Json | null
        }
        Update: {
          by?: string | null
          closed_at?: string | null
          month?: string
          owner_id?: string
          summary?: Json | null
        }
        Relationships: []
      }
      employees: {
        Row: {
          annual_leave: string | null
          bhist: Json | null
          branch: string | null
          cat: string | null
          code: string | null
          code_device: string | null
          ctype: string | null
          dow: Json | null
          end_date: string | null
          extra: Json | null
          grace_minutes: string | null
          hc_end: string | null
          hc_no: string | null
          hist: Json | null
          id: string
          iq_end: string | null
          iq_no: string | null
          mgr: string | null
          name: string
          nat_inferred: boolean | null
          nationality: string | null
          notes: string | null
          owner_id: string
          phone: string | null
          position: string | null
          rest_day: string | null
          shift_in: string | null
          shift_out: string | null
          start_date: string | null
          status: string | null
          updated_at: string | null
          verify: boolean | null
        }
        Insert: {
          annual_leave?: string | null
          bhist?: Json | null
          branch?: string | null
          cat?: string | null
          code?: string | null
          code_device?: string | null
          ctype?: string | null
          dow?: Json | null
          end_date?: string | null
          extra?: Json | null
          grace_minutes?: string | null
          hc_end?: string | null
          hc_no?: string | null
          hist?: Json | null
          id: string
          iq_end?: string | null
          iq_no?: string | null
          mgr?: string | null
          name: string
          nat_inferred?: boolean | null
          nationality?: string | null
          notes?: string | null
          owner_id?: string
          phone?: string | null
          position?: string | null
          rest_day?: string | null
          shift_in?: string | null
          shift_out?: string | null
          start_date?: string | null
          status?: string | null
          updated_at?: string | null
          verify?: boolean | null
        }
        Update: {
          annual_leave?: string | null
          bhist?: Json | null
          branch?: string | null
          cat?: string | null
          code?: string | null
          code_device?: string | null
          ctype?: string | null
          dow?: Json | null
          end_date?: string | null
          extra?: Json | null
          grace_minutes?: string | null
          hc_end?: string | null
          hc_no?: string | null
          hist?: Json | null
          id?: string
          iq_end?: string | null
          iq_no?: string | null
          mgr?: string | null
          name?: string
          nat_inferred?: boolean | null
          nationality?: string | null
          notes?: string | null
          owner_id?: string
          phone?: string | null
          position?: string | null
          rest_day?: string | null
          shift_in?: string | null
          shift_out?: string | null
          start_date?: string | null
          status?: string | null
          updated_at?: string | null
          verify?: boolean | null
        }
        Relationships: []
      }
      leave_requests: {
        Row: {
          created_at: string
          decided_at: string | null
          decision_note: string
          emp_id: string
          from_d: string
          id: string
          owner_id: string
          reason: string
          status: string
          to_d: string
          type: string
          user_id: string
        }
        Insert: {
          created_at?: string
          decided_at?: string | null
          decision_note?: string
          emp_id: string
          from_d: string
          id?: string
          owner_id: string
          reason?: string
          status?: string
          to_d: string
          type: string
          user_id?: string
        }
        Update: {
          created_at?: string
          decided_at?: string | null
          decision_note?: string
          emp_id?: string
          from_d?: string
          id?: string
          owner_id?: string
          reason?: string
          status?: string
          to_d?: string
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      leaves: {
        Row: {
          data: Json | null
          days: number | null
          emp_id: string
          from_d: string
          id: string
          owner_id: string
          to_d: string
          type: string | null
        }
        Insert: {
          data?: Json | null
          days?: number | null
          emp_id: string
          from_d: string
          id: string
          owner_id?: string
          to_d: string
          type?: string | null
        }
        Update: {
          data?: Json | null
          days?: number | null
          emp_id?: string
          from_d?: string
          id?: string
          owner_id?: string
          to_d?: string
          type?: string | null
        }
        Relationships: []
      }
      notifications: {
        Row: {
          body: string
          created_at: string
          id: string
          kind: string
          read_at: string | null
          ref: string | null
          title: string
          user_id: string
        }
        Insert: {
          body?: string
          created_at?: string
          id?: string
          kind: string
          read_at?: string | null
          ref?: string | null
          title: string
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          kind?: string
          read_at?: string | null
          ref?: string | null
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      orphan_punches: {
        Row: {
          emp_id: string
          owner_id: string
          p: string
        }
        Insert: {
          emp_id: string
          owner_id?: string
          p: string
        }
        Update: {
          emp_id?: string
          owner_id?: string
          p?: string
        }
        Relationships: []
      }
      overrides: {
        Row: {
          d: string
          data: Json
          emp_id: string
          owner_id: string
        }
        Insert: {
          d: string
          data: Json
          emp_id: string
          owner_id?: string
        }
        Update: {
          d?: string
          data?: Json
          emp_id?: string
          owner_id?: string
        }
        Relationships: []
      }
      push_tokens: {
        Row: {
          platform: string
          token: string
          updated_at: string
          user_id: string
        }
        Insert: {
          platform?: string
          token: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          platform?: string
          token?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      raw_imports: {
        Row: {
          at: string | null
          dev: string | null
          file: string | null
          id: string
          month: string | null
          owner_id: string
          rows: Json | null
        }
        Insert: {
          at?: string | null
          dev?: string | null
          file?: string | null
          id: string
          month?: string | null
          owner_id?: string
          rows?: Json | null
        }
        Update: {
          at?: string | null
          dev?: string | null
          file?: string | null
          id?: string
          month?: string | null
          owner_id?: string
          rows?: Json | null
        }
        Relationships: []
      }
      roster: {
        Row: {
          cell: Json
          d: string
          emp_id: string
          owner_id: string
        }
        Insert: {
          cell: Json
          d: string
          emp_id: string
          owner_id?: string
        }
        Update: {
          cell?: Json
          d?: string
          emp_id?: string
          owner_id?: string
        }
        Relationships: []
      }
      schedule_pubs: {
        Row: {
          at: string | null
          by: string | null
          id: string
          owner_id: string
          snap: Json | null
          ver: number
          week: string
        }
        Insert: {
          at?: string | null
          by?: string | null
          id: string
          owner_id?: string
          snap?: Json | null
          ver: number
          week: string
        }
        Update: {
          at?: string | null
          by?: string | null
          id?: string
          owner_id?: string
          snap?: Json | null
          ver?: number
          week?: string
        }
        Relationships: []
      }
      settings: {
        Row: {
          cfg: Json
          clog: Json
          owner_id: string
        }
        Insert: {
          cfg?: Json
          clog?: Json
          owner_id?: string
        }
        Update: {
          cfg?: Json
          clog?: Json
          owner_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      cancel_leave_request: { Args: { p_id: string }; Returns: undefined }
      my_employee: {
        Args: never
        Returns: {
          emp_id: string
          owner_id: string
        }[]
      }
      my_leaves: {
        Args: { p_from: string; p_to: string }
        Returns: {
          days: number
          from_d: string
          id: string
          to_d: string
          type: string
        }[]
      }
      my_profile: {
        Args: never
        Returns: {
          annual_leave: string
          branch: string
          cat: string
          dow: Json
          emp_id: string
          hist: Json
          name: string
          phone: string
          position: string
          rest_day: string
          shift_in: string
          shift_out: string
          start_date: string
        }[]
      }
      my_published_weeks: {
        Args: never
        Returns: {
          at: string
          ver: number
          week: string
        }[]
      }
      my_roster: {
        Args: { p_from: string; p_to: string }
        Returns: {
          cell: Json
          d: string
        }[]
      }
      register_push_token: {
        Args: { p_platform: string; p_token: string }
        Returns: undefined
      }
      submit_leave_request: {
        Args: {
          p_from: string
          p_reason?: string
          p_to: string
          p_type: string
        }
        Returns: string
      }
    }
    Enums: {
      [_ in never]: never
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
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
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
