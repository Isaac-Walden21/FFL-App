export type DealerStatus = "pending" | "active" | "suspended" | "cancelled";
export type PlanType = "base" | "pro";
export type BookingType = "ffl_transfer" | "ccw_class" | "gunsmithing" | "consignment" | "other";
export type BookingStatus = "pending" | "confirmed" | "cancelled" | "completed" | "no_show";
export type ContentType = "blog_post" | "social_caption" | "email";
export type ContentStatus = "draft" | "published" | "archived";

export interface Dealer {
  id: string;
  user_id: string | null;
  business_name: string;
  slug: string;
  ffl_number: string | null;
  phone: string;
  email: string;
  website: string | null;
  address_line1: string;
  address_line2: string | null;
  city: string;
  state: string;
  zip: string;
  latitude: number | null;
  longitude: number | null;
  timezone: string;
  services: string[];
  hours: Record<string, string>;
  pricing: Record<string, string>;
  additional_info: string | null;
  site_title: string | null;
  site_description: string | null;
  logo_url: string | null;
  hero_image_url: string | null;
  theme_color: string;
  custom_domain: string | null;
  plan: PlanType;
  status: DealerStatus;
  stripe_customer_id: string | null;
  stripe_subscription_id: string | null;
  onboarded_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Booking {
  id: string;
  dealer_id: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string | null;
  booking_type: BookingType;
  title: string;
  description: string | null;
  date: string;
  start_time: string;
  end_time: string;
  timezone: string;
  status: BookingStatus;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface BookingSlot {
  id: string;
  dealer_id: string;
  booking_type: BookingType;
  day_of_week: number;
  start_time: string;
  end_time: string;
  max_bookings: number;
  duration_minutes: number;
  is_active: boolean;
  created_at: string;
}

export interface ChatConversation {
  id: string;
  dealer_id: string;
  visitor_id: string;
  visitor_name: string | null;
  visitor_email: string | null;
  visitor_phone: string | null;
  created_at: string;
  updated_at: string;
}

export interface ChatMessage {
  id: string;
  conversation_id: string;
  role: "user" | "assistant";
  content: string;
  created_at: string;
}

export interface Content {
  id: string;
  dealer_id: string;
  content_type: ContentType;
  title: string;
  body: string;
  slug: string | null;
  meta_description: string | null;
  status: ContentStatus;
  published_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Lead {
  id: string;
  dealer_id: string;
  name: string;
  email: string | null;
  phone: string | null;
  source: string | null;
  notes: string | null;
  created_at: string;
}

// Helper: make all keys whose value includes `null` optional in Insert payloads
type NullableToOptional<T> = {
  [K in keyof T as null extends T[K] ? never : K]: T[K];
} & {
  [K in keyof T as null extends T[K] ? K : never]?: T[K];
};

// Supabase Database type (simplified for use with client)
export interface Database {
  public: {
    Tables: {
      dealers: {
        Row: Dealer;
        Insert: NullableToOptional<Omit<Dealer, "id" | "created_at" | "updated_at">>;
        Update: Partial<Omit<Dealer, "id" | "created_at" | "updated_at">>;
        Relationships: [];
      };
      bookings: {
        Row: Booking;
        Insert: NullableToOptional<Omit<Booking, "id" | "created_at" | "updated_at">>;
        Update: Partial<Omit<Booking, "id" | "created_at" | "updated_at">>;
        Relationships: [];
      };
      booking_slots: {
        Row: BookingSlot;
        Insert: NullableToOptional<Omit<BookingSlot, "id" | "created_at">>;
        Update: Partial<Omit<BookingSlot, "id" | "created_at">>;
        Relationships: [];
      };
      chat_conversations: {
        Row: ChatConversation;
        Insert: NullableToOptional<Omit<ChatConversation, "id" | "created_at" | "updated_at">>;
        Update: Partial<Omit<ChatConversation, "id" | "created_at" | "updated_at">>;
        Relationships: [];
      };
      chat_messages: {
        Row: ChatMessage;
        Insert: NullableToOptional<Omit<ChatMessage, "id" | "created_at">>;
        Update: Partial<Omit<ChatMessage, "id" | "created_at">>;
        Relationships: [];
      };
      content: {
        Row: Content;
        Insert: NullableToOptional<Omit<Content, "id" | "created_at" | "updated_at">>;
        Update: Partial<Omit<Content, "id" | "created_at" | "updated_at">>;
        Relationships: [];
      };
      leads: {
        Row: Lead;
        Insert: NullableToOptional<Omit<Lead, "id" | "created_at">>;
        Update: Partial<Omit<Lead, "id" | "created_at">>;
        Relationships: [];
      };
    };
    Views: Record<string, { Row: Record<string, unknown>; Relationships: [] }>;
    Functions: Record<string, { Args: Record<string, unknown>; Returns: unknown }>;
    Enums: Record<string, string>;
  };
}
