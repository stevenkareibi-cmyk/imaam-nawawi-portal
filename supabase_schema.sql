-- Imaam Nawawi E-Learning Portal: database schema (manual payment model).
-- Payments are received by the school (MTN / Airtel) and recorded by staff.
-- Review and test in a development project before production.
create extension if not exists pgcrypto;

create type public.portal_role as enum ('admin','teacher','school_learner','external_learner');
create type public.resource_kind as enum ('lesson_notes','revision','trial_test','assignment','audio_lesson');

-- People. Each profile is linked to a Supabase Auth user.
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  admission_number text unique,
  class_name text,
  role public.portal_role not null default 'school_learner',
  active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint class_name_valid check (class_name is null or class_name in ('P1','P2','P3','P4','P5','P6','P7','External learner','Staff'))
);

-- Access codes. Only a hash is stored; the plain code is shown once to staff, then discarded.
create table public.access_codes (
  id uuid primary key default gen_random_uuid(),
  learner_id uuid references public.profiles(id) on delete cascade,
  admission_number text not null,
  code_hash text not null,
  code_type text not null check (code_type in ('school_activation','external_lifetime')),
  failed_attempts integer not null default 0 check (failed_attempts >= 0),
  locked_until timestamptz,
  expires_at timestamptz,
  redeemed_at timestamptz,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

-- Manual payment records. Staff confirm the money was received, then the server issues the code.
create table public.payments_received (
  id uuid primary key default gen_random_uuid(),
  learner_id uuid references public.profiles(id) on delete set null,
  payer_name text not null,
  phone_number text,
  amount_ugx integer not null check (amount_ugx = 5000),
  method text not null check (method in ('mtn_momo','airtel_money','cash','other')),
  payer_reference text,                      -- transaction ID or receipt number, if available
  received_at timestamptz not null,          -- when the money arrived
  recorded_by uuid not null references public.profiles(id),
  note text,
  created_at timestamptz not null default now()
);

-- Lifetime access, activated by staff after a payment is recorded.
create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  learner_id uuid not null references public.profiles(id) on delete cascade,
  payment_id uuid references public.payments_received(id) on delete set null,
  status text not null default 'pending' check (status in ('pending','active','revoked')),
  created_at timestamptz not null default now(),
  activated_at timestamptz
);

create table public.learning_resources (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  class_name text not null check (class_name in ('P1','P2','P3','P4','P5','P6','P7','All classes')),
  subject text not null,
  kind public.resource_kind not null,
  storage_path text not null,
  published boolean not null default false,
  uploaded_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now()
);

create table public.practice_tests (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  class_name text not null,
  subject text not null,
  published boolean not null default false,
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now()
);

create table public.practice_questions (
  id uuid primary key default gen_random_uuid(),
  test_id uuid not null references public.practice_tests(id) on delete cascade,
  question_text text not null,
  options jsonb not null,
  correct_option integer not null check (correct_option >= 0),
  explanation text,
  position integer not null default 0
);

create table public.practice_attempts (
  id uuid primary key default gen_random_uuid(),
  test_id uuid not null references public.practice_tests(id) on delete cascade,
  learner_id uuid not null references public.profiles(id) on delete cascade,
  answers jsonb not null,
  score integer,
  submitted_at timestamptz not null default now()
);

create table public.learner_questions (
  id uuid primary key default gen_random_uuid(),
  learner_id uuid not null references public.profiles(id) on delete cascade,
  subject text not null,
  question_text text not null,
  attachment_path text,
  status text not null default 'open' check (status in ('open','answered','closed')),
  created_at timestamptz not null default now()
);

create table public.teacher_answers (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.learner_questions(id) on delete cascade,
  teacher_id uuid not null references public.profiles(id),
  answer_text text,
  attachment_path text,
  audio_path text,
  created_at timestamptz not null default now(),
  constraint answer_has_content check (coalesce(answer_text,'') <> '' or attachment_path is not null or audio_path is not null)
);

-- Audit log: every code issued, payment recorded, subscription activated, or code redeemed/failed.
create table public.audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  target_table text,
  target_id uuid,
  details jsonb,
  created_at timestamptz not null default now()
);

-- Enable RLS everywhere. No public policies are added: define and test policies before deployment.
alter table public.profiles enable row level security;
alter table public.access_codes enable row level security;
alter table public.payments_received enable row level security;
alter table public.subscriptions enable row level security;
alter table public.learning_resources enable row level security;
alter table public.practice_tests enable row level security;
alter table public.practice_questions enable row level security;
alter table public.practice_attempts enable row level security;
alter table public.learner_questions enable row level security;
alter table public.teacher_answers enable row level security;
alter table public.audit_log enable row level security;

-- SERVER-SIDE FUNCTIONS STILL REQUIRED (run only with the service role or as Edge Functions):
-- 1. Generate random access codes; store only a cryptographic hash (e.g. HMAC-SHA256 with a server secret).
-- 2. Redeem codes with expiry, one-time use, lockout after repeated failures, and audit logging.
-- 3. Record a payment and activate a lifetime subscription only when a staff admin submits it
--    (amount must be UGX 5,000). Write the matching audit_log row in the same transaction.
-- 4. Issue signed URLs for private Storage files only after checking class and role.
-- Never expose access_codes, payments_received or audit_log to learners.
