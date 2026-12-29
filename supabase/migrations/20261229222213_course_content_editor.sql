alter table public.courses add column content_version integer not null default 0;
alter table public.course_modules add column section text not null default 'principal'
  check (section in ('principal','adicional','trilhas'));
alter table public.course_lessons add column duration_seconds integer check (duration_seconds >= 0);
create table public.course_materials (
  id integer generated always as identity primary key,
  lesson_id integer not null references public.course_lessons(id) on delete cascade,
  name text not null,
  pdf bytea not null check (octet_length(pdf) between 5 and 4194304),
  size integer generated always as (octet_length(pdf)) stored
);
alter table public.course_materials enable row level security;
revoke all on public.course_materials from public, anon, authenticated;
create index course_materials_lesson_idx on public.course_materials(lesson_id);
