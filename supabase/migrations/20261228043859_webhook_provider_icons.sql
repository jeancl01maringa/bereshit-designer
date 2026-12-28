create table public.webhook_provider_icons (
  provider text primary key check (provider in ('hotmart','cakto','kiwify','greenn')),
  mime text not null check (mime in ('image/svg+xml','image/png')),
  content bytea not null check(octet_length(content) between 1 and 16384),
  source_url text not null
);
alter table public.webhook_provider_icons enable row level security;
revoke all on public.webhook_provider_icons from anon, authenticated;
