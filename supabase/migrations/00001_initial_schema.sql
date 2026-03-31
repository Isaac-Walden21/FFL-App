-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- ============================================
-- DEALERS
-- ============================================
create type dealer_status as enum ('pending', 'active', 'suspended', 'cancelled');
create type plan_type as enum ('base', 'pro');

create table dealers (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users(id) on delete cascade,

  -- Business info
  business_name text not null,
  slug text unique not null, -- used for subdomain routing
  ffl_number text,
  phone text not null,
  email text not null,
  website text,

  -- Location
  address_line1 text not null,
  address_line2 text,
  city text not null,
  state text not null,
  zip text not null,
  latitude double precision,
  longitude double precision,
  timezone text not null default 'America/New_York',

  -- Services
  services text[] not null default '{}',
  hours jsonb not null default '{}',
  pricing jsonb not null default '{}',
  additional_info text,

  -- Site config
  site_title text,
  site_description text,
  logo_url text,
  hero_image_url text,
  theme_color text default '#1e3a5f',
  custom_domain text,

  -- Subscription
  plan plan_type default 'base',
  status dealer_status default 'pending',
  stripe_customer_id text,
  stripe_subscription_id text,

  -- Meta
  onboarded_at timestamptz,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index idx_dealers_slug on dealers(slug);
create index idx_dealers_user_id on dealers(user_id);
create index idx_dealers_status on dealers(status);
create index idx_dealers_state on dealers(state);

-- ============================================
-- BOOKINGS
-- ============================================
create type booking_type as enum ('ffl_transfer', 'ccw_class', 'gunsmithing', 'consignment', 'other');
create type booking_status as enum ('pending', 'confirmed', 'cancelled', 'completed', 'no_show');

create table bookings (
  id uuid primary key default uuid_generate_v4(),
  dealer_id uuid not null references dealers(id) on delete cascade,

  -- Customer info
  customer_name text not null,
  customer_email text not null,
  customer_phone text,

  -- Booking details
  booking_type booking_type not null,
  title text not null,
  description text,
  date date not null,
  start_time time not null,
  end_time time not null,
  timezone text not null,

  status booking_status default 'pending',
  notes text,

  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index idx_bookings_dealer on bookings(dealer_id);
create index idx_bookings_date on bookings(date);
create index idx_bookings_status on bookings(status);

-- ============================================
-- BOOKING AVAILABILITY
-- ============================================
create table booking_slots (
  id uuid primary key default uuid_generate_v4(),
  dealer_id uuid not null references dealers(id) on delete cascade,
  booking_type booking_type not null,
  day_of_week int not null check (day_of_week between 0 and 6), -- 0=Sunday
  start_time time not null,
  end_time time not null,
  max_bookings int default 1,
  duration_minutes int default 30,
  is_active boolean default true,

  created_at timestamptz default now()
);

create index idx_booking_slots_dealer on booking_slots(dealer_id);

-- ============================================
-- CHAT CONVERSATIONS
-- ============================================
create table chat_conversations (
  id uuid primary key default uuid_generate_v4(),
  dealer_id uuid not null references dealers(id) on delete cascade,
  visitor_id text not null, -- anonymous visitor tracking
  visitor_name text,
  visitor_email text,
  visitor_phone text,

  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index idx_conversations_dealer on chat_conversations(dealer_id);

create table chat_messages (
  id uuid primary key default uuid_generate_v4(),
  conversation_id uuid not null references chat_conversations(id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  created_at timestamptz default now()
);

create index idx_messages_conversation on chat_messages(conversation_id);

-- ============================================
-- CONTENT (AI-generated blog posts, social)
-- ============================================
create type content_type as enum ('blog_post', 'social_caption', 'email');
create type content_status as enum ('draft', 'published', 'archived');

create table content (
  id uuid primary key default uuid_generate_v4(),
  dealer_id uuid not null references dealers(id) on delete cascade,
  content_type content_type not null,
  title text not null,
  body text not null,
  slug text,
  meta_description text,
  status content_status default 'draft',
  published_at timestamptz,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index idx_content_dealer on content(dealer_id);
create index idx_content_status on content(status);

-- ============================================
-- LEADS / CONTACTS
-- ============================================
create table leads (
  id uuid primary key default uuid_generate_v4(),
  dealer_id uuid not null references dealers(id) on delete cascade,
  name text not null,
  email text,
  phone text,
  source text, -- 'chatbot', 'booking', 'contact_form'
  notes text,
  created_at timestamptz default now()
);

create index idx_leads_dealer on leads(dealer_id);

-- ============================================
-- ROW LEVEL SECURITY
-- ============================================
alter table dealers enable row level security;
alter table bookings enable row level security;
alter table booking_slots enable row level security;
alter table chat_conversations enable row level security;
alter table chat_messages enable row level security;
alter table content enable row level security;
alter table leads enable row level security;

-- Dealers can read/update their own record
create policy "Dealers can view own record" on dealers
  for select using (auth.uid() = user_id);

create policy "Dealers can update own record" on dealers
  for update using (auth.uid() = user_id);

-- Dealers can manage their own bookings
create policy "Dealers can view own bookings" on bookings
  for select using (dealer_id in (select id from dealers where user_id = auth.uid()));

create policy "Dealers can manage own bookings" on bookings
  for all using (dealer_id in (select id from dealers where user_id = auth.uid()));

-- Public can create bookings (customers booking)
create policy "Public can create bookings" on bookings
  for insert with check (true);

-- Dealers can manage own booking slots
create policy "Dealers can manage own slots" on booking_slots
  for all using (dealer_id in (select id from dealers where user_id = auth.uid()));

-- Public can read active booking slots (for booking widget)
create policy "Public can view active slots" on booking_slots
  for select using (is_active = true);

-- Chat: public can create conversations and messages
create policy "Public can create conversations" on chat_conversations
  for insert with check (true);

create policy "Public can view own conversations" on chat_conversations
  for select using (true);

create policy "Public can create messages" on chat_messages
  for insert with check (true);

create policy "Public can view messages" on chat_messages
  for select using (true);

-- Dealers can view their conversations
create policy "Dealers can view conversations" on chat_conversations
  for select using (dealer_id in (select id from dealers where user_id = auth.uid()));

-- Content: dealers can manage their own
create policy "Dealers can manage own content" on content
  for all using (dealer_id in (select id from dealers where user_id = auth.uid()));

-- Public can view published content
create policy "Public can view published content" on content
  for select using (status = 'published');

-- Leads: dealers can view their own
create policy "Dealers can view own leads" on leads
  for select using (dealer_id in (select id from dealers where user_id = auth.uid()));

create policy "Public can create leads" on leads
  for insert with check (true);

-- ============================================
-- UPDATED_AT TRIGGER
-- ============================================
create or replace function update_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create trigger dealers_updated_at before update on dealers
  for each row execute function update_updated_at();

create trigger bookings_updated_at before update on bookings
  for each row execute function update_updated_at();

create trigger conversations_updated_at before update on chat_conversations
  for each row execute function update_updated_at();

create trigger content_updated_at before update on content
  for each row execute function update_updated_at();
