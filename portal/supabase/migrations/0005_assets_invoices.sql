-- Brand asset collections and invoices. Same access model as the rest of
-- the portal: clients read their own rows, admins read everything, and the
-- server (service role) does the writing.

create table if not exists public.brand_assets (
  id uuid primary key,
  client_id uuid not null references public.profiles (id) on delete cascade,
  project_id uuid references public.projects (id) on delete set null,
  kind text not null default 'other'
    check (kind in ('logo', 'palette', 'typography', 'guidelines', 'social', 'kit', 'other')),
  title text not null,
  formats text not null default '',
  file_name text not null,
  content_type text not null,
  byte_size int not null check (byte_size >= 0),
  cover_path text,
  created_at timestamptz not null default now()
);
create index if not exists brand_assets_client_idx on public.brand_assets (client_id, created_at desc);

create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.profiles (id) on delete cascade,
  project_id uuid references public.projects (id) on delete set null,
  number text not null,
  title text not null,
  amount_cents int not null check (amount_cents >= 0),
  paid_cents int not null default 0 check (paid_cents >= 0),
  status text not null default 'open' check (status in ('open', 'void')),
  issued_on date not null default current_date,
  due_on date,
  notes text,
  created_at timestamptz not null default now()
);
create index if not exists invoices_client_idx on public.invoices (client_id, issued_on desc);

alter table public.brand_assets enable row level security;
alter table public.invoices enable row level security;

drop policy if exists "assets: own or admin" on public.brand_assets;
create policy "assets: own or admin" on public.brand_assets
  for select using (client_id = auth.uid() or public.is_admin());

drop policy if exists "invoices: own or admin" on public.invoices;
create policy "invoices: own or admin" on public.invoices
  for select using (client_id = auth.uid() or public.is_admin());

-- Private bucket. Files live at <asset id>/file. 50 MB, common brand-kit types.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'assets',
  'assets',
  false,
  52428800,
  array[
    'application/pdf',
    'application/zip',
    'application/x-zip-compressed',
    'application/octet-stream',
    'image/png',
    'image/jpeg',
    'image/svg+xml',
    'image/webp',
    'image/gif',
    'video/mp4',
    'video/webm',
    'font/woff2',
    'font/otf',
    'font/ttf',
    'application/vnd.adobe.illustrator',
    'application/postscript',
    'application/eps'
  ]
)
on conflict (id) do nothing;
