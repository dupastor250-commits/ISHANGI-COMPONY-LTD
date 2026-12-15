-- ISHANGI COMPANY LTD RWANDA — Supabase PostgreSQL Schema
-- Run this script once in your Supabase Dashboard -> SQL Editor.

create table if not exists public.ishangi_categories (
  id text primary key,
  slug text not null unique,
  name jsonb not null,
  description jsonb not null,
  sort_order integer not null default 0
);

create table if not exists public.ishangi_products (
  id text primary key,
  slug text not null unique,
  sku text not null,
  name jsonb not null,
  category_id text references public.ishangi_categories(id) on delete set null,
  short_summary jsonb not null,
  description jsonb not null,
  medical_use jsonb not null default '{"en":"","rw":"","fr":""}'::jsonb,
  retail_price_rwf integer not null default 0,
  wholesale_price_rwf integer,
  packaging jsonb not null,
  package_size text not null default '',
  ingredients jsonb not null,
  usage_info jsonb not null,
  manufacturer_info text not null default '',
  product_origin text not null default '',
  registration_info text not null default '',
  warnings jsonb not null,
  storage_instructions jsonb not null,
  images jsonb not null default '[]'::jsonb,
  status text not null default 'published',
  featured boolean not null default false,
  available boolean not null default true,
  low_stock_threshold integer not null default 10,
  is_demo_entry boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_ishangi_products_category on public.ishangi_products(category_id);

create table if not exists public.ishangi_discount_rules (
  id text primary key,
  name jsonb not null,
  active boolean not null default true,
  min_quantity integer not null default 1,
  max_quantity integer,
  discount_percent numeric not null default 0,
  product_id text references public.ishangi_products(id) on delete cascade,
  category_id text references public.ishangi_categories(id) on delete cascade,
  customer_type text not null default 'all',
  min_order_amount_rwf integer not null default 0,
  start_date text,
  end_date text,
  priority integer not null default 10
);

create table if not exists public.ishangi_branches (
  id text primary key,
  name text not null,
  location_name text not null default '',
  province text not null default 'Southern Province',
  district text not null,
  sector text not null default '',
  address_description text not null default '',
  location_type text not null default 'branch',
  latitude double precision not null,
  longitude double precision not null,
  phone text not null default '',
  manager_name text not null default '',
  opening_hours text not null default '',
  description jsonb not null,
  image text not null default '',
  status text not null default 'active',
  services jsonb not null default '[]'::jsonb,
  is_headquarters boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.ishangi_inventory (
  id text primary key,
  branch_id text not null references public.ishangi_branches(id) on delete cascade,
  product_id text not null references public.ishangi_products(id) on delete cascade,
  quantity integer not null default 0,
  updated_at timestamptz not null default now(),
  unique (branch_id, product_id)
);

create table if not exists public.ishangi_stock_movements (
  id text primary key,
  branch_id text not null,
  product_id text not null,
  type text not null,
  quantity_delta integer not null,
  previous_qty integer not null,
  new_qty integer not null,
  note text not null default '',
  target_branch_id text,
  actor_name text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.ishangi_orders (
  id text primary key,
  reference_number text not null unique,
  customer_name text not null,
  phone text not null,
  email text not null default '',
  district text not null,
  sector text not null default '',
  delivery_location text not null,
  fulfillment_method text not null default 'delivery',
  customer_type text not null,
  order_type text not null,
  preferred_contact text not null default 'whatsapp',
  branch_id text not null,
  items jsonb not null default '[]'::jsonb,
  subtotal_rwf integer not null default 0,
  total_discount_rwf integer not null default 0,
  total_amount_rwf integer not null default 0,
  status text not null default 'Pending',
  payment_status text not null default 'pending',
  notes text not null default '',
  admin_notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_ishangi_orders_status on public.ishangi_orders(status);

create table if not exists public.ishangi_doctors (
  id text primary key,
  full_name text not null,
  specialty jsonb not null,
  qualifications text not null default '',
  bio jsonb not null,
  services jsonb not null default '[]'::jsonb,
  consultation_fee_rwf integer,
  availability text not null default '',
  phone text not null default '',
  email text not null default '',
  photo_url text not null default '',
  status text not null default 'active',
  featured boolean not null default true,
  is_demo_entry boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.ishangi_appointments (
  id text primary key,
  reference_number text not null unique,
  doctor_id text not null,
  doctor_name text not null default '',
  service_name text not null default '',
  preferred_date text not null,
  preferred_time text not null,
  patient_name text not null,
  phone text not null,
  email text not null default '',
  concern text not null default '',
  status text not null default 'Pending',
  admin_notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.ishangi_wholesale_partners (
  id text primary key,
  business_name text not null,
  business_type text not null,
  contact_person text not null,
  phone text not null,
  email text not null default '',
  province text not null default '',
  district text not null,
  business_location text not null default '',
  requested_products jsonb not null default '[]'::jsonb,
  min_order_quantity integer not null default 10,
  custom_discount_percent numeric not null default 0,
  status text not null default 'pending',
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.ishangi_videos (
  id text primary key,
  title jsonb not null,
  description jsonb not null,
  category text not null default 'healthcare_education',
  source_type text not null default 'youtube',
  video_url text not null default '',
  thumbnail_url text not null default '',
  featured boolean not null default false,
  status text not null default 'published',
  published_at text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.ishangi_news (
  id text primary key,
  title jsonb not null,
  summary jsonb not null,
  content jsonb not null,
  category text not null default 'Healthcare',
  image_url text not null default '',
  status text not null default 'published',
  published_at text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.ishangi_inquiries (
  id text primary key,
  full_name text not null,
  phone text not null,
  email text not null default '',
  subject text not null default '',
  category text not null,
  preferred_response text not null default 'whatsapp',
  product_id text,
  message text not null,
  status text not null default 'new',
  admin_reply text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.ishangi_testimonials (
  id text primary key,
  customer_name text not null,
  title jsonb not null,
  content jsonb not null,
  type text not null default 'written',
  video_url text not null default '',
  image_url text not null default '',
  location text not null default '',
  date text not null default '',
  status text not null default 'published',
  consent_verified boolean not null default false,
  is_demo_entry boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.ishangi_site_content (
  id text primary key,
  content jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.ishangi_admin_users (
  id text primary key,
  name text not null,
  email text not null unique,
  phone text not null default '',
  role text not null,
  branch_id text,
  active boolean not null default true,
  password_hash text not null,
  password_salt text not null,
  created_at timestamptz not null default now(),
  last_login_at timestamptz
);

create table if not exists public.ishangi_audit_logs (
  id text primary key,
  actor_id text not null,
  actor_name text not null,
  actor_role text not null,
  action text not null,
  entity_type text not null,
  entity_id text not null,
  details text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.ishangi_newsletter (
  id text primary key,
  email text not null unique,
  language text not null default 'rw',
  created_at timestamptz not null default now()
);

-- Safe additive columns on existing shared media/news tables
alter table public.ishangi_videos add column if not exists target_site text not null default 'company';
alter table public.ishangi_news add column if not exists target_site text not null default 'company';

-- Shared Promotions, Practical Training, Certificates & ISHANGI GROUP tables
create table if not exists public.ishangi_promotions (
  id text primary key,
  title jsonb not null,
  description jsonb not null,
  discount_text text not null default '',
  start_date text not null default '',
  end_date text not null default '',
  related_product_id text,
  related_service text not null default '',
  announced_by text not null default '',
  image_url text not null default '',
  target_site text not null default 'company',
  status text not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.ishangi_training_programs (
  id text primary key,
  key text not null,
  title jsonb not null,
  short_summary jsonb not null,
  description jsonb not null,
  benefits jsonb not null,
  training_process jsonb not null,
  requirements jsonb not null,
  announcement jsonb not null,
  duration_text text not null default '',
  images jsonb not null default '[]'::jsonb,
  status text not null default 'active',
  updated_at timestamptz not null default now()
);

create table if not exists public.ishangi_training_schedules (
  id text primary key,
  program_key text not null,
  title jsonb not null,
  start_date text not null,
  end_date text not null default '',
  location text not null,
  trainer_name text not null default '',
  announcement jsonb not null,
  capacity integer,
  status text not null default 'upcoming',
  created_at timestamptz not null default now()
);

create table if not exists public.ishangi_training_registrations (
  id text primary key,
  registration_code text not null unique,
  full_name text not null,
  phone text not null,
  email text not null default '',
  district text not null,
  sector text not null default '',
  national_id text not null default '',
  fee_rwf integer not null default 30000,
  payment_method text not null default 'mtn_momo',
  payment_status text not null default 'pending',
  payment_reference text not null default '',
  soap_completed boolean not null default false,
  mushroom_completed boolean not null default false,
  juice_completed boolean not null default false,
  soap_completed_at text,
  mushroom_completed_at text,
  juice_completed_at text,
  certificate_id text,
  certificate_number text,
  trainer_notes text not null default '',
  status text not null default 'registered',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.ishangi_certificates (
  id text primary key,
  certificate_number text not null unique,
  registration_id text not null,
  participant_name text not null,
  phone text not null default '',
  email text not null default '',
  district text not null default '',
  completed_programs jsonb not null default '[]'::jsonb,
  issued_at text not null,
  issued_by text not null,
  status text not null default 'valid',
  revoked_reason text not null default ''
);

create table if not exists public.ishangi_group_media_programs (
  id text primary key,
  kind text not null,
  title jsonb not null,
  description jsonb not null,
  host_name text not null default '',
  schedule_day_time text not null default '',
  stream_or_video_url text not null default '',
  thumbnail_url text not null default '',
  is_live boolean not null default false,
  status text not null default 'published',
  published_at text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.ishangi_group_activities (
  id text primary key,
  section text not null,
  title jsonb not null,
  description jsonb not null,
  event_date text not null default '',
  location text not null default '',
  status_label text not null default 'upcoming',
  image_url text not null default '',
  video_url text not null default '',
  match_teams text not null default '',
  match_score text not null default '',
  participants_info text not null default '',
  winner_info text not null default '',
  cast_info text not null default '',
  beneficiaries_info text not null default '',
  impact_summary jsonb not null default '{"en":"","rw":"","fr":""}'::jsonb,
  published_status text not null default 'published',
  created_at timestamptz not null default now()
);

create table if not exists public.ishangi_gallery_items (
  id text primary key,
  title jsonb not null,
  caption jsonb not null,
  category text not null default 'events',
  media_type text not null default 'photo',
  media_url text not null,
  thumbnail_url text not null default '',
  event_date text not null default '',
  status text not null default 'published',
  created_at timestamptz not null default now()
);

-- Enable Row Level Security across all tables (server uses service secret key)
alter table public.ishangi_categories enable row level security;
alter table public.ishangi_products enable row level security;
alter table public.ishangi_discount_rules enable row level security;
alter table public.ishangi_branches enable row level security;
alter table public.ishangi_inventory enable row level security;
alter table public.ishangi_stock_movements enable row level security;
alter table public.ishangi_orders enable row level security;
alter table public.ishangi_doctors enable row level security;
alter table public.ishangi_appointments enable row level security;
alter table public.ishangi_wholesale_partners enable row level security;
alter table public.ishangi_videos enable row level security;
alter table public.ishangi_news enable row level security;
alter table public.ishangi_inquiries enable row level security;
alter table public.ishangi_testimonials enable row level security;
alter table public.ishangi_site_content enable row level security;
alter table public.ishangi_admin_users enable row level security;
alter table public.ishangi_audit_logs enable row level security;
alter table public.ishangi_newsletter enable row level security;
alter table public.ishangi_promotions enable row level security;
alter table public.ishangi_training_programs enable row level security;
alter table public.ishangi_training_schedules enable row level security;
alter table public.ishangi_training_registrations enable row level security;
alter table public.ishangi_certificates enable row level security;
alter table public.ishangi_group_media_programs enable row level security;
alter table public.ishangi_group_activities enable row level security;
alter table public.ishangi_gallery_items enable row level security;

