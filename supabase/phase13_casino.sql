-- Quiz Casino: drei neue Tabellen. Bestehende Tabellen und Daten bleiben
-- unberuehrt. RLS ist aktiv und es gibt keine Policies: Zugriff nur ueber den
-- Server mit dem Service-Role-Schluessel.
begin;

create table public.casino_pools (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now()
);

create table public.casino_questions (
  id uuid primary key default gen_random_uuid(),
  pool_id uuid not null references public.casino_pools (id) on delete cascade,
  question text not null,
  answer text not null,
  unit text not null default '',
  hint1 text not null,
  hint2 text not null,
  category text not null default '',
  difficulty smallint not null default 3 check (difficulty between 1 and 5),
  source text not null default '',
  image_url text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index casino_questions_pool_id_idx on public.casino_questions (pool_id);

create table public.casino_games (
  code text primary key,
  state jsonb not null,
  version integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.casino_pools enable row level security;
alter table public.casino_questions enable row level security;
alter table public.casino_games enable row level security;

commit;

-- Rueckgaengig machen (loescht nur die Casino-Daten):
-- drop table public.casino_games, public.casino_questions, public.casino_pools;
