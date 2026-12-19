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
      advance_requests: {
        Row: {
          amount: number
          created_at: string
          decided_at: string | null
          decision_note: string
          emp_id: string
          id: string
          months: number
          owner_id: string
          reason: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          decided_at?: string | null
          decision_note?: string
          emp_id: string
          id?: string
          months?: number
          owner_id: string
          reason?: string
          status?: string
          user_id?: string
        }
        Update: {
          amount?: number
          created_at?: string
          decided_at?: string | null
          decision_note?: string
          emp_id?: string
          id?: string
          months?: number
          owner_id?: string
          reason?: string
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      aliases: {
        Row: {
          emp_id: string
          key: string
          owner_id: string
        }
        ComputedFields: never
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
      announcements: {
        Row: {
          author: string
          author_emp: string | null
          author_kind: string
          body: string
          branch: string
          created_at: string
          expires_on: string | null
          id: string
          owner_id: string
          pinned: boolean
          title: string
        }
        ComputedFields: never
        Insert: {
          author?: string
          author_emp?: string | null
          author_kind?: string
          body?: string
          branch?: string
          created_at?: string
          expires_on?: string | null
          id?: string
          owner_id?: string
          pinned?: boolean
          title: string
        }
        Update: {
          author?: string
          author_emp?: string | null
          author_kind?: string
          body?: string
          branch?: string
          created_at?: string
          expires_on?: string | null
          id?: string
          owner_id?: string
          pinned?: boolean
          title?: string
        }
        Relationships: []
      }
      app_consents: {
        Row: {
          accepted_at: string
          kind: string
          user_id: string
          version: number
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string
          kind: string
          user_id?: string
          version: number
        }
        Update: {
          accepted_at?: string
          kind?: string
          user_id?: string
          version?: number
        }
        Relationships: []
      }
      app_punches: {
        Row: {
          accuracy: number | null
          at: string
          cancelled: boolean
          d: string | null
          device: string
          distance: number | null
          emp_id: string
          id: string
          kind: string | null
          lat: number | null
          lng: number | null
          local_ts: string | null
          ok: boolean
          owner_id: string
          reason: string
        }
        ComputedFields: never
        Insert: {
          accuracy?: number | null
          at?: string
          cancelled?: boolean
          d?: string | null
          device?: string
          distance?: number | null
          emp_id: string
          id?: string
          kind?: string | null
          lat?: number | null
          lng?: number | null
          local_ts?: string | null
          ok: boolean
          owner_id: string
          reason?: string
        }
        Update: {
          accuracy?: number | null
          at?: string
          cancelled?: boolean
          d?: string | null
          device?: string
          distance?: number | null
          emp_id?: string
          id?: string
          kind?: string | null
          lat?: number | null
          lng?: number | null
          local_ts?: string | null
          ok?: boolean
          owner_id?: string
          reason?: string
        }
        Relationships: []
      }
      att_months: {
        Row: {
          data: NonNullable<Json>
          month: string
          owner_id: string
        }
        ComputedFields: never
        Insert: {
          data: NonNullable<Json>
          month: string
          owner_id?: string
        }
        Update: {
          data?: NonNullable<Json>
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
        ComputedFields: never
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
        ComputedFields: never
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
      availability_prefs: {
        Row: {
          days: NonNullable<Json>
          emp_id: string
          id: string
          note: string
          owner_id: string
          updated_at: string
          user_id: string
          week_start: string
        }
        ComputedFields: never
        Insert: {
          days?: NonNullable<Json>
          emp_id: string
          id?: string
          note?: string
          owner_id: string
          updated_at?: string
          user_id?: string
          week_start: string
        }
        Update: {
          days?: NonNullable<Json>
          emp_id?: string
          id?: string
          note?: string
          owner_id?: string
          updated_at?: string
          user_id?: string
          week_start?: string
        }
        Relationships: []
      }
      branch_geo: {
        Row: {
          app_punch: boolean
          branch: string
          lat: number | null
          lng: number | null
          owner_id: string
          radius_m: number
          updated_at: string
          window_after: number
          window_before: number
        }
        ComputedFields: never
        Insert: {
          app_punch?: boolean
          branch: string
          lat?: number | null
          lng?: number | null
          owner_id?: string
          radius_m?: number
          updated_at?: string
          window_after?: number
          window_before?: number
        }
        Update: {
          app_punch?: boolean
          branch?: string
          lat?: number | null
          lng?: number | null
          owner_id?: string
          radius_m?: number
          updated_at?: string
          window_after?: number
          window_before?: number
        }
        Relationships: []
      }
      candidates: {
        Row: {
          age: number | null
          branch: string
          created_at: string
          expected_salary: number | null
          experience_years: number | null
          id: string
          interview_date: string | null
          link: string
          name: string
          nationality: string
          notes: string
          owner_id: string
          phone: string
          position: string
          s_att: number | null
          s_comm: number | null
          s_exp: number | null
          s_look: number | null
          s_skill: number | null
          source: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          age?: number | null
          branch?: string
          created_at?: string
          expected_salary?: number | null
          experience_years?: number | null
          id?: string
          interview_date?: string | null
          link?: string
          name: string
          nationality?: string
          notes?: string
          owner_id?: string
          phone?: string
          position?: string
          s_att?: number | null
          s_comm?: number | null
          s_exp?: number | null
          s_look?: number | null
          s_skill?: number | null
          source?: string
          status?: string
          updated_at?: string
        }
        Update: {
          age?: number | null
          branch?: string
          created_at?: string
          expected_salary?: number | null
          experience_years?: number | null
          id?: string
          interview_date?: string | null
          link?: string
          name?: string
          nationality?: string
          notes?: string
          owner_id?: string
          phone?: string
          position?: string
          s_att?: number | null
          s_comm?: number | null
          s_exp?: number | null
          s_look?: number | null
          s_skill?: number | null
          source?: string
          status?: string
          updated_at?: string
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
        ComputedFields: never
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
      emp_assets: {
        Row: {
          created_at: string
          emp_id: string
          given_on: string
          id: string
          kind: string
          name: string
          note: string
          owner_id: string
          returned_on: string | null
          serial: string
          value: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          emp_id: string
          given_on?: string
          id?: string
          kind?: string
          name: string
          note?: string
          owner_id?: string
          returned_on?: string | null
          serial?: string
          value?: number | null
        }
        Update: {
          created_at?: string
          emp_id?: string
          given_on?: string
          id?: string
          kind?: string
          name?: string
          note?: string
          owner_id?: string
          returned_on?: string | null
          serial?: string
          value?: number | null
        }
        Relationships: []
      }
      emp_contracts: {
        Row: {
          body: string
          body_hash: string
          created_at: string
          emp_id: string
          id: string
          owner_id: string
          signed_at: string | null
          signed_device: string | null
          signed_name: string | null
          signed_user: string | null
          status: string
          title: string
        }
        ComputedFields: never
        Insert: {
          body: string
          body_hash: string
          created_at?: string
          emp_id: string
          id?: string
          owner_id?: string
          signed_at?: string | null
          signed_device?: string | null
          signed_name?: string | null
          signed_user?: string | null
          status?: string
          title: string
        }
        Update: {
          body?: string
          body_hash?: string
          created_at?: string
          emp_id?: string
          id?: string
          owner_id?: string
          signed_at?: string | null
          signed_device?: string | null
          signed_name?: string | null
          signed_user?: string | null
          status?: string
          title?: string
        }
        Relationships: []
      }
      emp_documents: {
        Row: {
          created_at: string
          decided_at: string | null
          doc_no: string
          emp_id: string
          expires_on: string
          file_name: string
          id: string
          kind: string
          mime: string
          note: string
          owner_id: string
          path: string
          size: number
          source: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          decided_at?: string | null
          doc_no?: string
          emp_id: string
          expires_on?: string
          file_name?: string
          id?: string
          kind: string
          mime?: string
          note?: string
          owner_id?: string
          path: string
          size?: number
          source?: string
          status?: string
        }
        Update: {
          created_at?: string
          decided_at?: string | null
          doc_no?: string
          emp_id?: string
          expires_on?: string
          file_name?: string
          id?: string
          kind?: string
          mime?: string
          note?: string
          owner_id?: string
          path?: string
          size?: number
          source?: string
          status?: string
        }
        Relationships: []
      }
      emp_ratings: {
        Row: {
          bonus: number
          emp_id: string
          month: string
          note: string
          owner_id: string
          score: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          bonus?: number
          emp_id: string
          month: string
          note?: string
          owner_id?: string
          score: number
          updated_at?: string
        }
        Update: {
          bonus?: number
          emp_id?: string
          month?: string
          note?: string
          owner_id?: string
          score?: number
          updated_at?: string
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
        ComputedFields: never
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
      hr_backups: {
        Row: {
          data: NonNullable<Json>
          id: string
          kind: string
          owner_id: string
          size_bytes: number
          taken_at: string
        }
        ComputedFields: never
        Insert: {
          data: NonNullable<Json>
          id?: string
          kind?: string
          owner_id: string
          size_bytes?: number
          taken_at?: string
        }
        Update: {
          data?: NonNullable<Json>
          id?: string
          kind?: string
          owner_id?: string
          size_bytes?: number
          taken_at?: string
        }
        Relationships: []
      }
      hr_owners: {
        Row: {
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          user_id?: string
        }
        Relationships: []
      }
      hr_viewers: {
        Row: {
          created_at: string | null
          label: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          label?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          label?: string | null
          user_id?: string
        }
        Relationships: []
      }
      iban_requests: {
        Row: {
          created_at: string
          decided_at: string | null
          decision_note: string
          emp_id: string
          iban: string
          id: string
          owner_id: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          decided_at?: string | null
          decision_note?: string
          emp_id: string
          iban: string
          id?: string
          owner_id: string
          status?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          decided_at?: string | null
          decision_note?: string
          emp_id?: string
          iban?: string
          id?: string
          owner_id?: string
          status?: string
          user_id?: string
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
          mgr_at: string | null
          mgr_name: string
          mgr_note: string
          mgr_opinion: string | null
          owner_id: string
          reason: string
          status: string
          to_d: string
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          decided_at?: string | null
          decision_note?: string
          emp_id: string
          from_d: string
          id?: string
          mgr_at?: string | null
          mgr_name?: string
          mgr_note?: string
          mgr_opinion?: string | null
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
          mgr_at?: string | null
          mgr_name?: string
          mgr_note?: string
          mgr_opinion?: string | null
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
        ComputedFields: never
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
      letter_requests: {
        Row: {
          addressee: string
          created_at: string
          decided_at: string | null
          decision_note: string
          doc_id: string | null
          emp_id: string
          id: string
          kind: string
          lang: string
          owner_id: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          addressee?: string
          created_at?: string
          decided_at?: string | null
          decision_note?: string
          doc_id?: string | null
          emp_id: string
          id?: string
          kind?: string
          lang?: string
          owner_id: string
          status?: string
          user_id?: string
        }
        Update: {
          addressee?: string
          created_at?: string
          decided_at?: string | null
          decision_note?: string
          doc_id?: string | null
          emp_id?: string
          id?: string
          kind?: string
          lang?: string
          owner_id?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "letter_requests_doc_id_fkey"
            columns: ["doc_id"]
            isOneToOne: false
            referencedRelation: "emp_documents"
            referencedColumns: ["id"]
          },
        ]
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
        ComputedFields: never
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
      occasions: {
        Row: {
          active: boolean
          body: string
          d: string
          id: string
          key: string
          note: string
          owner_id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          body?: string
          d: string
          id?: string
          key: string
          note?: string
          owner_id?: string
          title?: string
        }
        Update: {
          active?: boolean
          body?: string
          d?: string
          id?: string
          key?: string
          note?: string
          owner_id?: string
          title?: string
        }
        Relationships: []
      }
      orphan_punches: {
        Row: {
          emp_id: string
          owner_id: string
          p: string
        }
        ComputedFields: never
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
      other_requests: {
        Row: {
          created_at: string
          decided_at: string | null
          decision_note: string
          details: string
          emp_id: string
          id: string
          owner_id: string
          status: string
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          decided_at?: string | null
          decision_note?: string
          details?: string
          emp_id: string
          id?: string
          owner_id: string
          status?: string
          title: string
          user_id: string
        }
        Update: {
          created_at?: string
          decided_at?: string | null
          decision_note?: string
          details?: string
          emp_id?: string
          id?: string
          owner_id?: string
          status?: string
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      overrides: {
        Row: {
          d: string
          data: NonNullable<Json>
          emp_id: string
          owner_id: string
        }
        ComputedFields: never
        Insert: {
          d: string
          data: NonNullable<Json>
          emp_id: string
          owner_id?: string
        }
        Update: {
          d?: string
          data?: NonNullable<Json>
          emp_id?: string
          owner_id?: string
        }
        Relationships: []
      }
      payroll_runs: {
        Row: {
          count: number
          month: string
          note: string
          owner_id: string
          paid_at: string
          total: number
        }
        ComputedFields: never
        Insert: {
          count?: number
          month: string
          note?: string
          owner_id?: string
          paid_at?: string
          total?: number
        }
        Update: {
          count?: number
          month?: string
          note?: string
          owner_id?: string
          paid_at?: string
          total?: number
        }
        Relationships: []
      }
      payslips: {
        Row: {
          absence_days: number
          absence_ded: number
          advance: number
          basic: number
          created_at: string
          details: NonNullable<Json>
          emp_id: string
          gross: number
          housing: number
          month: string
          net: number
          other_allow: number
          owner_id: string
          penalties: number
          transport: number
        }
        ComputedFields: never
        Insert: {
          absence_days?: number
          absence_ded?: number
          advance?: number
          basic?: number
          created_at?: string
          details?: NonNullable<Json>
          emp_id: string
          gross?: number
          housing?: number
          month: string
          net?: number
          other_allow?: number
          owner_id?: string
          penalties?: number
          transport?: number
        }
        Update: {
          absence_days?: number
          absence_ded?: number
          advance?: number
          basic?: number
          created_at?: string
          details?: NonNullable<Json>
          emp_id?: string
          gross?: number
          housing?: number
          month?: string
          net?: number
          other_allow?: number
          owner_id?: string
          penalties?: number
          transport?: number
        }
        Relationships: [
          {
            foreignKeyName: "payslips_owner_id_month_fkey"
            columns: ["owner_id", "month"]
            isOneToOne: false
            referencedRelation: "payroll_runs"
            referencedColumns: ["owner_id", "month"]
          },
        ]
      }
      penalties: {
        Row: {
          amount: number
          code: string
          created_at: string
          d: string
          emp_id: string
          id: string
          item: number
          month: string
          note: string
          offence: string
          owner_id: string
          penalty: string
          status: string
          step: number
        }
        ComputedFields: never
        Insert: {
          amount?: number
          code: string
          created_at?: string
          d: string
          emp_id: string
          id?: string
          item: number
          month: string
          note?: string
          offence?: string
          owner_id?: string
          penalty?: string
          status?: string
          step: number
        }
        Update: {
          amount?: number
          code?: string
          created_at?: string
          d?: string
          emp_id?: string
          id?: string
          item?: number
          month?: string
          note?: string
          offence?: string
          owner_id?: string
          penalty?: string
          status?: string
          step?: number
        }
        Relationships: []
      }
      penalty_objections: {
        Row: {
          body: string
          created_at: string
          decided_at: string | null
          decision_note: string
          emp_id: string
          id: string
          owner_id: string
          penalty_id: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          decided_at?: string | null
          decision_note?: string
          emp_id: string
          id?: string
          owner_id: string
          penalty_id: string
          status?: string
          user_id?: string
        }
        Update: {
          body?: string
          created_at?: string
          decided_at?: string | null
          decision_note?: string
          emp_id?: string
          id?: string
          owner_id?: string
          penalty_id?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "penalty_objections_penalty_id_fkey"
            columns: ["penalty_id"]
            isOneToOne: true
            referencedRelation: "penalties"
            referencedColumns: ["id"]
          },
        ]
      }
      permission_requests: {
        Row: {
          created_at: string
          d: string
          decided_at: string | null
          decision_note: string
          emp_id: string
          id: string
          kind: string
          mgr_at: string | null
          mgr_name: string
          mgr_note: string
          mgr_opinion: string | null
          minutes: number
          owner_id: string
          reason: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          d: string
          decided_at?: string | null
          decision_note?: string
          emp_id: string
          id?: string
          kind: string
          mgr_at?: string | null
          mgr_name?: string
          mgr_note?: string
          mgr_opinion?: string | null
          minutes: number
          owner_id: string
          reason?: string
          status?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          d?: string
          decided_at?: string | null
          decision_note?: string
          emp_id?: string
          id?: string
          kind?: string
          mgr_at?: string | null
          mgr_name?: string
          mgr_note?: string
          mgr_opinion?: string | null
          minutes?: number
          owner_id?: string
          reason?: string
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      phone_invites: {
        Row: {
          code_hash: string
          created_at: string
          emp_id: string
          expires_at: string
          fails: number
          owner_id: string
          used_at: string | null
        }
        ComputedFields: never
        Insert: {
          code_hash: string
          created_at?: string
          emp_id: string
          expires_at: string
          fails?: number
          owner_id?: string
          used_at?: string | null
        }
        Update: {
          code_hash?: string
          created_at?: string
          emp_id?: string
          expires_at?: string
          fails?: number
          owner_id?: string
          used_at?: string | null
        }
        Relationships: []
      }
      policy_docs: {
        Row: {
          body: NonNullable<Json>
          key: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          body: NonNullable<Json>
          key: string
          title: string
          updated_at?: string
        }
        Update: {
          body?: NonNullable<Json>
          key?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      punch_keys: {
        Row: {
          alg: number
          created_at: string
          cred_id: string
          device: string
          emp_id: string
          owner_id: string
          public_key: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          alg?: number
          created_at?: string
          cred_id: string
          device?: string
          emp_id: string
          owner_id: string
          public_key: string
          user_id: string
        }
        Update: {
          alg?: number
          created_at?: string
          cred_id?: string
          device?: string
          emp_id?: string
          owner_id?: string
          public_key?: string
          user_id?: string
        }
        Relationships: []
      }
      punch_requests: {
        Row: {
          created_at: string
          d: string
          decided_at: string | null
          decision_note: string
          emp_id: string
          id: string
          kind: string
          owner_id: string
          reason: string
          status: string
          t: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          d: string
          decided_at?: string | null
          decision_note?: string
          emp_id: string
          id?: string
          kind: string
          owner_id: string
          reason: string
          status?: string
          t: string
          user_id: string
        }
        Update: {
          created_at?: string
          d?: string
          decided_at?: string | null
          decision_note?: string
          emp_id?: string
          id?: string
          kind?: string
          owner_id?: string
          reason?: string
          status?: string
          t?: string
          user_id?: string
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
        ComputedFields: never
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
        ComputedFields: never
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
          cell: NonNullable<Json>
          d: string
          emp_id: string
          owner_id: string
        }
        ComputedFields: never
        Insert: {
          cell: NonNullable<Json>
          d: string
          emp_id: string
          owner_id?: string
        }
        Update: {
          cell?: NonNullable<Json>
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
        ComputedFields: never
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
          cfg: NonNullable<Json>
          clog: NonNullable<Json>
          owner_id: string
        }
        ComputedFields: never
        Insert: {
          cfg?: NonNullable<Json>
          clog?: NonNullable<Json>
          owner_id?: string
        }
        Update: {
          cfg?: NonNullable<Json>
          clog?: NonNullable<Json>
          owner_id?: string
        }
        Relationships: []
      }
      shift_swaps: {
        Row: {
          colleague_emp: string
          created_at: string
          d: string
          decided_at: string | null
          decision_note: string
          id: string
          mgr_at: string | null
          mgr_name: string
          mgr_note: string
          mgr_opinion: string | null
          note: string
          owner_id: string
          requester_emp: string
          requester_user: string
          status: string
        }
        ComputedFields: never
        Insert: {
          colleague_emp: string
          created_at?: string
          d: string
          decided_at?: string | null
          decision_note?: string
          id?: string
          mgr_at?: string | null
          mgr_name?: string
          mgr_note?: string
          mgr_opinion?: string | null
          note?: string
          owner_id: string
          requester_emp: string
          requester_user?: string
          status?: string
        }
        Update: {
          colleague_emp?: string
          created_at?: string
          d?: string
          decided_at?: string | null
          decision_note?: string
          id?: string
          mgr_at?: string | null
          mgr_name?: string
          mgr_note?: string
          mgr_opinion?: string | null
          note?: string
          owner_id?: string
          requester_emp?: string
          requester_user?: string
          status?: string
        }
        Relationships: []
      }
      suggestion_limits: {
        Row: {
          d: string
          n: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          d: string
          n?: number
          user_id: string
        }
        Update: {
          d?: string
          n?: number
          user_id?: string
        }
        Relationships: []
      }
      suggestions: {
        Row: {
          body: string
          d: string
          id: string
          is_read: boolean
          owner_id: string
          topic: string
        }
        ComputedFields: never
        Insert: {
          body: string
          d?: string
          id?: string
          is_read?: boolean
          owner_id: string
          topic?: string
        }
        Update: {
          body?: string
          d?: string
          id?: string
          is_read?: boolean
          owner_id?: string
          topic?: string
        }
        Relationships: []
      }
      system_heartbeat: {
        Row: {
          beat_at: string
          id: number
        }
        ComputedFields: never
        Insert: {
          beat_at?: string
          id?: number
        }
        Update: {
          beat_at?: string
          id?: number
        }
        Relationships: []
      }
      upload_tokens: {
        Row: {
          created_at: string
          expires_at: string
          hash: string
          owner_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at: string
          hash: string
          owner_id: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          hash?: string
          owner_id?: string
        }
        Relationships: []
      }
      web_push_subs: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          lang: string
          p256dh: string
          ua: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          lang?: string
          p256dh: string
          ua?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          lang?: string
          p256dh?: string
          ua?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      backup_hook: { Args: { p_secret: string }; Returns: number }
      branch_leaves: {
        Args: { p_from: string; p_to: string }
        Returns: {
          from_d: string
          name: string
          pending: boolean
          to_d: string
        }[]
      }
      cancel_advance_request: { Args: { p_id: string }; Returns: undefined }
      cancel_document: { Args: { p_id: string }; Returns: undefined }
      cancel_leave_request: { Args: { p_id: string }; Returns: undefined }
      cancel_letter_request: { Args: { p_id: string }; Returns: undefined }
      cancel_other_request: { Args: { p_id: string }; Returns: undefined }
      cancel_permission_request: { Args: { p_id: string }; Returns: undefined }
      cancel_punch_request: { Args: { p_id: string }; Returns: undefined }
      cancel_shift_swap: { Args: { p_id: string }; Returns: undefined }
      celebrations: { Args: Record<PropertyKey, never>; Returns: number }
      celebrations_hook: { Args: { p_secret: string }; Returns: number }
      delete_web_push: { Args: { p_endpoint: string }; Returns: undefined }
      emp_of_user: {
        Args: { p_uid: string }
        Returns: {
          branch: string
          emp_id: string
          owner_id: string
        }[]
      }
      emp_phone_for: {
        Args: { em: string; p: string; x: Json }
        Returns: string
      }
      emp_user_ids: {
        Args: { p_emp: string; p_owner: string }
        Returns: string[]
      }
      full_months: { Args: { p_from: string; p_to: string }; Returns: number }
      get_policy: {
        Args: { p_key: string }
        Returns: {
          body: Json
          title: string
          updated_at: string
        }[]
      }
      hr_account_status: {
        Args: Record<PropertyKey, never>
        Returns: {
          emp_id: string
          invite_expires: string
          invite_sent: string
          invite_used: string
          last_sign_in: string
          push: boolean
          signed_up: boolean
          via: string
        }[]
      }
      hr_backup_now: { Args: Record<PropertyKey, never>; Returns: string }
      hr_backup_snapshot: {
        Args: { p_kind?: string; p_owner: string }
        Returns: string
      }
      hr_cancel_app_punch: { Args: { p_id: string }; Returns: undefined }
      hr_close_payroll: {
        Args: { p_month: string; p_note?: string; p_rows: Json }
        Returns: number
      }
      hr_consents: {
        Args: Record<PropertyKey, never>
        Returns: {
          accepted_at: string
          emp_id: string
          kind: string
          name: string
          version: number
        }[]
      }
      hr_decide_iban: {
        Args: { p_id: string; p_note?: string; p_ok: boolean }
        Returns: undefined
      }
      hr_decide_other_request: {
        Args: { p_id: string; p_note?: string; p_ok: boolean }
        Returns: undefined
      }
      hr_decide_punch_request: {
        Args: { p_id: string; p_note?: string; p_ok: boolean }
        Returns: undefined
      }
      hr_leave_balances: {
        Args: { p_as_of?: string }
        Returns: {
          accrued: number
          balance: number
          base_rate: number
          emp_id: string
          opening: number
          pending: number
          rate: number
          service_years: number
          since: string
          used: number
        }[]
      }
      hr_reopen_payroll: { Args: { p_month: string }; Returns: undefined }
      hr_send_contract: {
        Args: { p_body: string; p_emp: string; p_title: string }
        Returns: string
      }
      hr_send_kudos: { Args: { p_emp: string; p_msg: string }; Returns: number }
      hr_void_contract: { Args: { p_id: string }; Returns: undefined }
      iban_ok: { Args: { p: string }; Returns: boolean }
      is_branch_manager: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_hr_viewer: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_my_pending_upload: { Args: { p_path: string }; Returns: boolean }
      leave_balance_of: {
        Args: { p_as_of?: string; p_emp: string; p_owner: string }
        Returns: {
          accrued: number
          balance: number
          base_rate: number
          opening: number
          pending: number
          rate: number
          service_years: number
          since: string
          used: number
        }[]
      }
      mgr_attendance: {
        Args: { p_from: string; p_to: string }
        Returns: {
          d: string
          emp_id: string
          punches: string[]
        }[]
      }
      mgr_delete_announcement: { Args: { p_id: string }; Returns: undefined }
      mgr_leaves: {
        Args: { p_from: string; p_to: string }
        Returns: {
          days: number
          emp_id: string
          from_d: string
          id: string
          to_d: string
          type: string
        }[]
      }
      mgr_post_announcement: {
        Args: {
          p_body: string
          p_branch: string
          p_days?: number
          p_title: string
        }
        Returns: string
      }
      mgr_requests: {
        Args: Record<PropertyKey, never>
        Returns: {
          branch: string
          colleague: string
          created_at: string
          d: string
          emp_id: string
          from_d: string
          id: string
          kind: string
          mgr_note: string
          mgr_opinion: string
          minutes: number
          name: string
          note: string
          to_d: string
          type: string
        }[]
      }
      mgr_review: {
        Args: {
          p_id: string
          p_kind: string
          p_note?: string
          p_opinion: string
        }
        Returns: undefined
      }
      mgr_roster: {
        Args: { p_from: string; p_to: string }
        Returns: {
          cell: Json
          d: string
          emp_id: string
        }[]
      }
      mgr_send_kudos: {
        Args: { p_emp: string; p_msg: string }
        Returns: number
      }
      mgr_team: {
        Args: Record<PropertyKey, never>
        Returns: {
          branch: string
          cat: string
          dow: Json
          emp_id: string
          hc_end: string
          hist: Json
          iq_end: string
          name: string
          nationality: string
          phone: string
          position: string
          rest_day: string
          shift_in: string
          shift_out: string
        }[]
      }
      my_announcements: {
        Args: Record<PropertyKey, never>
        Returns: {
          author: string
          author_kind: string
          body: string
          branch: string
          created_at: string
          id: string
          mine: boolean
          pinned: boolean
          title: string
        }[]
      }
      my_app_punches: {
        Args: { p_from: string; p_to: string }
        Returns: {
          accuracy: number
          d: string
          device: string
          distance: number
          kind: string
          lat: number
          lng: number
          local_ts: string
          radius: number
        }[]
      }
      my_assets: {
        Args: Record<PropertyKey, never>
        Returns: {
          given_on: string
          id: string
          kind: string
          name: string
          note: string
          returned_on: string
          serial: string
        }[]
      }
      my_attendance: {
        Args: { p_from: string; p_to: string }
        Returns: {
          appr: Json
          d: string
          man: Json
          punches: string[]
        }[]
      }
      my_branch_geo: {
        Args: Record<PropertyKey, never>
        Returns: {
          branch: string
          lat: number
          lng: number
        }[]
      }
      my_colleagues: {
        Args: Record<PropertyKey, never>
        Returns: {
          branch: string
          emp_id: string
          name: string
        }[]
      }
      my_details: {
        Args: Record<PropertyKey, never>
        Returns: {
          cat: string
          grace: number
          hc_end: string
          iq_end: string
          nationality: string
          status: string
        }[]
      }
      my_doc_folder: { Args: Record<PropertyKey, never>; Returns: string }
      my_documents: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          doc_no: string
          expires_on: string
          file_name: string
          id: string
          kind: string
          mime: string
          note: string
          path: string
          size: number
          source: string
          status: string
        }[]
      }
      my_employee: {
        Args: Record<PropertyKey, never>
        Returns: {
          emp_id: string
          owner_id: string
        }[]
      }
      my_iban: {
        Args: Record<PropertyKey, never>
        Returns: {
          masked: string
          pending: string
        }[]
      }
      my_ids: {
        Args: Record<PropertyKey, never>
        Returns: {
          contract_no: string
          end_date: string
          iq_end: string
          iq_no: string
          name_en: string
          nationality: string
          passport: string
          start_date: string
        }[]
      }
      my_leave_balance: {
        Args: Record<PropertyKey, never>
        Returns: {
          accrued: number
          balance: number
          base_rate: number
          opening: number
          pending: number
          rate: number
          service_years: number
          since: string
          used: number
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
      my_payslips: {
        Args: Record<PropertyKey, never>
        Returns: {
          absence_days: number
          absence_ded: number
          advance: number
          basic: number
          details: Json
          gross: number
          housing: number
          month: string
          net: number
          other_allow: number
          paid_at: string
          penalties: number
          transport: number
        }[]
      }
      my_penalties: {
        Args: Record<PropertyKey, never>
        Returns: {
          amount: number
          created_at: string
          d: string
          id: string
          note: string
          offence: string
          penalty: string
        }[]
      }
      my_penalties2: {
        Args: Record<PropertyKey, never>
        Returns: {
          amount: number
          can_object: boolean
          created_at: string
          d: string
          id: string
          note: string
          obj_note: string
          obj_status: string
          offence: string
          penalty: string
        }[]
      }
      my_profile: {
        Args: Record<PropertyKey, never>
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
        Args: Record<PropertyKey, never>
        Returns: {
          at: string
          ver: number
          week: string
        }[]
      }
      my_punch_status: { Args: Record<PropertyKey, never>; Returns: Json }
      my_roster: {
        Args: { p_from: string; p_to: string }
        Returns: {
          cell: Json
          d: string
        }[]
      }
      nudge_lateness: { Args: Record<PropertyKey, never>; Returns: number }
      owner_daily: { Args: { p_now?: string }; Returns: number }
      phone_email: { Args: { p: string }; Returns: string }
      punch_ctx: { Args: { p_secret: string; p_uid: string }; Returns: Json }
      punch_key_save: {
        Args: {
          p_cred: string
          p_device: string
          p_pub: string
          p_secret: string
          p_uid: string
        }
        Returns: boolean
      }
      punch_record: {
        Args: {
          p_acc: number
          p_device?: string
          p_dist: number
          p_intent?: string
          p_lat: number
          p_lng: number
          p_ok: boolean
          p_reason: string
          p_secret: string
          p_uid: string
        }
        Returns: Json
      }
      punch_req_ts: {
        Args: {
          p_d: string
          p_emp: string
          p_kind: string
          p_owner: string
          p_t: string
        }
        Returns: string
      }
      punch_secret_ok: { Args: { p_secret: string }; Returns: boolean }
      punch_shift_day: {
        Args: { p_emp: string; p_now: string; p_owner: string }
        Returns: {
          d: string
          e0: string
          s0: string
        }[]
      }
      punch_today_state: {
        Args: { p_emp: string; p_now?: string; p_owner: string }
        Returns: Json
      }
      punch_window: {
        Args: { p_emp: string; p_now?: string; p_owner: string }
        Returns: Json
      }
      push_sub_gone: {
        Args: { p_endpoint: string; p_secret: string }
        Returns: undefined
      }
      register_push_token: {
        Args: { p_platform: string; p_token: string }
        Returns: undefined
      }
      remind_absent: { Args: { p_now?: string }; Returns: number }
      remind_clockout: { Args: { p_now?: string }; Returns: number }
      remind_docs: { Args: Record<PropertyKey, never>; Returns: number }
      remind_shift: { Args: Record<PropertyKey, never>; Returns: number }
      remind_shift_hook: { Args: { p_secret: string }; Returns: number }
      remind_tomorrow: { Args: Record<PropertyKey, never>; Returns: number }
      remind_tomorrow_hook: { Args: { p_secret: string }; Returns: number }
      request_punch: {
        Args: { p_d: string; p_kind: string; p_reason: string; p_t: string }
        Returns: string
      }
      save_web_push: {
        Args: {
          p_auth: string
          p_endpoint: string
          p_lang?: string
          p_p256dh: string
          p_ua?: string
        }
        Returns: undefined
      }
      send_test_push: { Args: Record<PropertyKey, never>; Returns: undefined }
      shift_start_on: {
        Args: { p_d: string; p_emp: string; p_owner: string }
        Returns: string
      }
      sign_contract: {
        Args: { p_device?: string; p_id: string; p_name: string }
        Returns: boolean
      }
      submit_advance_request: {
        Args: { p_amount: number; p_months?: number; p_reason?: string }
        Returns: string
      }
      submit_availability: {
        Args: { p_days: Json; p_note?: string; p_week: string }
        Returns: undefined
      }
      submit_document: {
        Args: {
          p_doc_no?: string
          p_expires_on?: string
          p_file_name: string
          p_kind: string
          p_mime: string
          p_path: string
          p_size: number
        }
        Returns: string
      }
      submit_iban: { Args: { p_iban: string }; Returns: string }
      submit_leave_request: {
        Args: {
          p_from: string
          p_reason?: string
          p_to: string
          p_type: string
        }
        Returns: string
      }
      submit_letter_request: {
        Args: { p_addressee: string; p_kind: string; p_lang?: string }
        Returns: string
      }
      submit_other_request: {
        Args: { p_details?: string; p_title: string }
        Returns: string
      }
      submit_penalty_objection: {
        Args: { p_penalty: string; p_text: string }
        Returns: string
      }
      submit_permission_request: {
        Args: {
          p_d: string
          p_kind: string
          p_minutes: number
          p_reason?: string
        }
        Returns: string
      }
      submit_shift_swap: {
        Args: { p_colleague: string; p_date: string; p_note?: string }
        Returns: string
      }
      submit_suggestion: {
        Args: { p_body: string; p_topic?: string }
        Returns: undefined
      }
      viewer_can_see: { Args: { o: string }; Returns: boolean }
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
