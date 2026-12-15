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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      admins: {
        Row: {
          id: string
          password_hash: string
          pin_hash: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          password_hash: string
          pin_hash: string
          updated_at?: string
        }
        Update: {
          id?: string
          password_hash?: string
          pin_hash?: string
          updated_at?: string
        }
        Relationships: []
      }
      app_base: {
        Row: {
          chunks: number
          display_name: string
          file_name: string
          id: number
          size: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          chunks?: number
          display_name?: string
          file_name?: string
          id?: number
          size?: number
          updated_at?: string
        }
        Update: {
          chunks?: number
          display_name?: string
          file_name?: string
          id?: number
          size?: number
          updated_at?: string
        }
        Relationships: []
      }
      app_base_chunks: {
        Row: {
          data_b64: string
          idx: number
        }
        ComputedFields: never
        Insert: {
          data_b64: string
          idx: number
        }
        Update: {
          data_b64?: string
          idx?: number
        }
        Relationships: []
      }
      application_update_clicks: {
        Row: {
          clicked_at: string
          version: string
          visitor_hash: string
        }
        ComputedFields: never
        Insert: {
          clicked_at?: string
          version: string
          visitor_hash: string
        }
        Update: {
          clicked_at?: string
          version?: string
          visitor_hash?: string
        }
        Relationships: []
      }
      application_updates: {
        Row: {
          active: boolean
          file_name: string | null
          file_size: number
          id: number
          message: string
          storage_path: string | null
          title: string
          updated_at: string
          version: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          file_name?: string | null
          file_size?: number
          id?: number
          message?: string
          storage_path?: string | null
          title?: string
          updated_at?: string
          version?: string
        }
        Update: {
          active?: boolean
          file_name?: string | null
          file_size?: number
          id?: number
          message?: string
          storage_path?: string | null
          title?: string
          updated_at?: string
          version?: string
        }
        Relationships: []
      }
      audio_base: {
        Row: {
          data_b64: string
          file_name: string
          id: number
          size: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          data_b64: string
          file_name?: string
          id?: number
          size?: number
          updated_at?: string
        }
        Update: {
          data_b64?: string
          file_name?: string
          id?: number
          size?: number
          updated_at?: string
        }
        Relationships: []
      }
      audio_stock: {
        Row: {
          created_at: string
          data_b64: string
          file_name: string
          id: string
          order_id: string | null
          reserved_until: string | null
          returned_at: string | null
          reuse_allowed: boolean
          reuse_count: number
          size: number
          sold_at: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data_b64: string
          file_name: string
          id?: string
          order_id?: string | null
          reserved_until?: string | null
          returned_at?: string | null
          reuse_allowed?: boolean
          reuse_count?: number
          size?: number
          sold_at?: string | null
          status?: string
        }
        Update: {
          created_at?: string
          data_b64?: string
          file_name?: string
          id?: string
          order_id?: string | null
          reserved_until?: string | null
          returned_at?: string | null
          reuse_allowed?: boolean
          reuse_count?: number
          size?: number
          sold_at?: string | null
          status?: string
        }
        Relationships: []
      }
      config_stock: {
        Row: {
          available: boolean
          content_b64: string
          content_hash: string
          created_at: string
          download_count: number
          file_name: string
          id: string
          last_downloaded_at: string | null
          reserved_at: string | null
          reserved_order_id: string | null
          returned_at: string | null
          reuse_allowed: boolean
          reuse_count: number
          size: number
        }
        ComputedFields: never
        Insert: {
          available?: boolean
          content_b64: string
          content_hash: string
          created_at?: string
          download_count?: number
          file_name: string
          id?: string
          last_downloaded_at?: string | null
          reserved_at?: string | null
          reserved_order_id?: string | null
          returned_at?: string | null
          reuse_allowed?: boolean
          reuse_count?: number
          size: number
        }
        Update: {
          available?: boolean
          content_b64?: string
          content_hash?: string
          created_at?: string
          download_count?: number
          file_name?: string
          id?: string
          last_downloaded_at?: string | null
          reserved_at?: string | null
          reserved_order_id?: string | null
          returned_at?: string | null
          reuse_allowed?: boolean
          reuse_count?: number
          size?: number
        }
        Relationships: [
          {
            foreignKeyName: "config_stock_reserved_order_id_fkey"
            columns: ["reserved_order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      config_stock_downloads: {
        Row: {
          downloaded_at: string
          file_name: string
          id: string
          order_id: string
          stock_id: string
        }
        ComputedFields: never
        Insert: {
          downloaded_at?: string
          file_name: string
          id?: string
          order_id: string
          stock_id: string
        }
        Update: {
          downloaded_at?: string
          file_name?: string
          id?: string
          order_id?: string
          stock_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "config_stock_downloads_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "config_stock_downloads_stock_id_fkey"
            columns: ["stock_id"]
            isOneToOne: false
            referencedRelation: "config_stock"
            referencedColumns: ["id"]
          },
        ]
      }
      coupons: {
        Row: {
          active: boolean
          code: string
          created_at: string
          discount_percent: number
          expires_at: string | null
          id: string
          is_vip: boolean
          max_uses: number | null
          uses: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          code: string
          created_at?: string
          discount_percent?: number
          expires_at?: string | null
          id?: string
          is_vip?: boolean
          max_uses?: number | null
          uses?: number
        }
        Update: {
          active?: boolean
          code?: string
          created_at?: string
          discount_percent?: number
          expires_at?: string | null
          id?: string
          is_vip?: boolean
          max_uses?: number | null
          uses?: number
        }
        Relationships: []
      }
      manual_payment_links: {
        Row: {
          active: boolean
          code: string
          created_at: string
          expires_at: string | null
          id: string
          label: string
          price: number
          type: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          code: string
          created_at?: string
          expires_at?: string | null
          id?: string
          label?: string
          price: number
          type: string
        }
        Update: {
          active?: boolean
          code?: string
          created_at?: string
          expires_at?: string | null
          id?: string
          label?: string
          price?: number
          type?: string
        }
        Relationships: []
      }
      manual_payment_requests: {
        Row: {
          created_at: string
          id: string
          link_id: string | null
          order_id: string
          proof_data: string | null
          proof_file_name: string | null
          proof_mime_type: string | null
          release_code: string
          reviewed_at: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          link_id?: string | null
          order_id: string
          proof_data?: string | null
          proof_file_name?: string | null
          proof_mime_type?: string | null
          release_code: string
          reviewed_at?: string | null
          status?: string
        }
        Update: {
          created_at?: string
          id?: string
          link_id?: string | null
          order_id?: string
          proof_data?: string | null
          proof_file_name?: string | null
          proof_mime_type?: string | null
          release_code?: string
          reviewed_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "manual_payment_requests_link_id_fkey"
            columns: ["link_id"]
            isOneToOne: false
            referencedRelation: "manual_payment_links"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "manual_payment_requests_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          channel: string | null
          checkout_url: string | null
          coupon_code: string | null
          created_at: string
          download_token: string | null
          downloaded_at: string | null
          downloads_left: number | null
          folder_name: string | null
          id: string
          mac_encrypted: string | null
          mac_preview: string | null
          paid_at: string | null
          payment_id: string | null
          pix_copy_paste: string | null
          pix_qr_code: string | null
          price: number
          provider: string | null
          reuse_expires_at: string | null
          reused_at: string | null
          serial: string | null
          status: string
          token_expires_at: string | null
          type: string | null
          units: number
          user_id_custom: string | null
        }
        ComputedFields: never
        Insert: {
          channel?: string | null
          checkout_url?: string | null
          coupon_code?: string | null
          created_at?: string
          download_token?: string | null
          downloaded_at?: string | null
          downloads_left?: number | null
          folder_name?: string | null
          id?: string
          mac_encrypted?: string | null
          mac_preview?: string | null
          paid_at?: string | null
          payment_id?: string | null
          pix_copy_paste?: string | null
          pix_qr_code?: string | null
          price?: number
          provider?: string | null
          reuse_expires_at?: string | null
          reused_at?: string | null
          serial?: string | null
          status?: string
          token_expires_at?: string | null
          type?: string | null
          units?: number
          user_id_custom?: string | null
        }
        Update: {
          channel?: string | null
          checkout_url?: string | null
          coupon_code?: string | null
          created_at?: string
          download_token?: string | null
          downloaded_at?: string | null
          downloads_left?: number | null
          folder_name?: string | null
          id?: string
          mac_encrypted?: string | null
          mac_preview?: string | null
          paid_at?: string | null
          payment_id?: string | null
          pix_copy_paste?: string | null
          pix_qr_code?: string | null
          price?: number
          provider?: string | null
          reuse_expires_at?: string | null
          reused_at?: string | null
          serial?: string | null
          status?: string
          token_expires_at?: string | null
          type?: string | null
          units?: number
          user_id_custom?: string | null
        }
        Relationships: []
      }
      provider_configs: {
        Row: {
          id: number
          infinitypay_api_key: string | null
          infinitypay_handle: string | null
          infinitypay_webhook_secret: string | null
          mercadopago_access_token: string | null
          mercadopago_public_key: string | null
          mercadopago_webhook_secret: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: number
          infinitypay_api_key?: string | null
          infinitypay_handle?: string | null
          infinitypay_webhook_secret?: string | null
          mercadopago_access_token?: string | null
          mercadopago_public_key?: string | null
          mercadopago_webhook_secret?: string | null
          updated_at?: string
        }
        Update: {
          id?: number
          infinitypay_api_key?: string | null
          infinitypay_handle?: string | null
          infinitypay_webhook_secret?: string | null
          mercadopago_access_token?: string | null
          mercadopago_public_key?: string | null
          mercadopago_webhook_secret?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      settings: {
        Row: {
          app_name: string
          audio_reuse_seconds: number
          audio_stock_display: number
          banner_active: boolean
          banner_coupon_code: string
          banner_font_size: number
          banner_link: string
          banner_scrolling: boolean
          banner_speed: number
          banner_text: string
          config_stock_display: number
          config_stock_empty_since: string | null
          config_stock_enabled: boolean
          config_stock_reuse_mode: string
          config_stock_reuse_seconds: number
          dev_mode: boolean
          download_support_active: boolean
          download_support_text: string | null
          enable_app: boolean
          enable_audio: boolean
          enable_audio_stock: boolean
          enable_config: boolean
          enable_xml: boolean
          enable_zip: boolean
          hero_text: string
          hero_text_active: boolean
          id: number
          manual_generation: boolean
          max_stock_quantity: number
          payment_provider: string
          popup_active: boolean
          popup_button: string
          popup_link: string
          popup_text: string
          popup_title: string
          popups: NonNullable<Json>
          price_app: number
          price_audio: number
          price_audio_stock: number
          price_config: number
          price_master: number
          price_xml: number
          price_zip: number
          revenue_manual: number
          revenue_mode: string
          social_proof_enabled: boolean
          social_proof_max: number
          social_proof_min: number
          social_proof_mode: string
          social_proof_value: number
          stock_display: number
          store_open: boolean
          updated_at: string
          visitors_max: number
          visitors_min: number
          visitors_mode: string
          wholesale_display: boolean
          wholesale_enabled: boolean
          wholesale_min: number
          wholesale_percent: number
        }
        ComputedFields: never
        Insert: {
          app_name?: string
          audio_reuse_seconds?: number
          audio_stock_display?: number
          banner_active?: boolean
          banner_coupon_code?: string
          banner_font_size?: number
          banner_link?: string
          banner_scrolling?: boolean
          banner_speed?: number
          banner_text?: string
          config_stock_display?: number
          config_stock_empty_since?: string | null
          config_stock_enabled?: boolean
          config_stock_reuse_mode?: string
          config_stock_reuse_seconds?: number
          dev_mode?: boolean
          download_support_active?: boolean
          download_support_text?: string | null
          enable_app?: boolean
          enable_audio?: boolean
          enable_audio_stock?: boolean
          enable_config?: boolean
          enable_xml?: boolean
          enable_zip?: boolean
          hero_text?: string
          hero_text_active?: boolean
          id?: number
          manual_generation?: boolean
          max_stock_quantity?: number
          payment_provider?: string
          popup_active?: boolean
          popup_button?: string
          popup_link?: string
          popup_text?: string
          popup_title?: string
          popups?: NonNullable<Json>
          price_app?: number
          price_audio?: number
          price_audio_stock?: number
          price_config?: number
          price_master?: number
          price_xml?: number
          price_zip?: number
          revenue_manual?: number
          revenue_mode?: string
          social_proof_enabled?: boolean
          social_proof_max?: number
          social_proof_min?: number
          social_proof_mode?: string
          social_proof_value?: number
          stock_display?: number
          store_open?: boolean
          updated_at?: string
          visitors_max?: number
          visitors_min?: number
          visitors_mode?: string
          wholesale_display?: boolean
          wholesale_enabled?: boolean
          wholesale_min?: number
          wholesale_percent?: number
        }
        Update: {
          app_name?: string
          audio_reuse_seconds?: number
          audio_stock_display?: number
          banner_active?: boolean
          banner_coupon_code?: string
          banner_font_size?: number
          banner_link?: string
          banner_scrolling?: boolean
          banner_speed?: number
          banner_text?: string
          config_stock_display?: number
          config_stock_empty_since?: string | null
          config_stock_enabled?: boolean
          config_stock_reuse_mode?: string
          config_stock_reuse_seconds?: number
          dev_mode?: boolean
          download_support_active?: boolean
          download_support_text?: string | null
          enable_app?: boolean
          enable_audio?: boolean
          enable_audio_stock?: boolean
          enable_config?: boolean
          enable_xml?: boolean
          enable_zip?: boolean
          hero_text?: string
          hero_text_active?: boolean
          id?: number
          manual_generation?: boolean
          max_stock_quantity?: number
          payment_provider?: string
          popup_active?: boolean
          popup_button?: string
          popup_link?: string
          popup_text?: string
          popup_title?: string
          popups?: NonNullable<Json>
          price_app?: number
          price_audio?: number
          price_audio_stock?: number
          price_config?: number
          price_master?: number
          price_xml?: number
          price_zip?: number
          revenue_manual?: number
          revenue_mode?: string
          social_proof_enabled?: boolean
          social_proof_max?: number
          social_proof_min?: number
          social_proof_mode?: string
          social_proof_value?: number
          stock_display?: number
          store_open?: boolean
          updated_at?: string
          visitors_max?: number
          visitors_min?: number
          visitors_mode?: string
          wholesale_display?: boolean
          wholesale_enabled?: boolean
          wholesale_min?: number
          wholesale_percent?: number
        }
        Relationships: []
      }
      site_presence: {
        Row: {
          last_seen: string
          session_id: string
        }
        ComputedFields: never
        Insert: {
          last_seen?: string
          session_id: string
        }
        Update: {
          last_seen?: string
          session_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      audio_stock_public_summary: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      config_stock_summary: { Args: Record<PropertyKey, never>; Returns: Json }
      consume_config_stock: { Args: { p_token: string }; Returns: Json }
      refresh_config_stock: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      reserve_config_stock: { Args: { p_order: string }; Returns: boolean }
      reuse_config_stock: { Args: { p_id: string }; Returns: boolean }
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
