alter table public.lesson_comments
  add column status text not null default 'pending' check (status in ('pending','approved','rejected')),
  add column reply text check (char_length(reply) between 1 and 2000),
  add column replied_by integer references public.users(id) on delete set null,
  add column replied_at timestamptz,
  add column revision integer not null default 0;
create index lesson_comments_visible on public.lesson_comments (lesson_id,id desc) where status='approved';
create index lesson_comments_replied_by on public.lesson_comments(replied_by) where replied_by is not null;
