create unique index post_likes_owner_post on public.post_likes(user_id,post_id);
create unique index post_saves_owner_post on public.post_saves(user_id,post_id);

create table public.account_follows (
  user_id integer references public.users(id) on delete cascade,
  author_id integer references public.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(user_id,author_id),
  check(user_id <> author_id)
);
create table public.account_edits (
  user_id integer references public.users(id) on delete cascade,
  post_id integer references public.posts(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(user_id,post_id)
);
alter table public.account_follows enable row level security;
alter table public.account_edits enable row level security;
revoke all on public.account_follows,public.account_edits from anon,authenticated;
