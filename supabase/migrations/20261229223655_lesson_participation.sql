-- A conta do aluno é validada pelo servidor antes de cada leitura e gravação.
alter table public.course_progress add constraint course_progress_user_lesson_key unique (user_id,lesson_id);
alter table public.lesson_ratings
  add constraint lesson_ratings_user_lesson_key unique (user_id,lesson_id),
  add constraint lesson_ratings_value check (rating between 1 and 5),
  add constraint lesson_ratings_lesson_fk foreign key (lesson_id) references public.course_lessons(id) on delete cascade,
  add constraint lesson_ratings_user_fk foreign key (user_id) references public.users(id) on delete cascade;
alter table public.lesson_comments
  add constraint lesson_comments_lesson_fk foreign key (lesson_id) references public.course_lessons(id) on delete cascade,
  add constraint lesson_comments_user_fk foreign key (user_id) references public.users(id) on delete cascade;
create index lesson_comments_newest on public.lesson_comments(lesson_id,id desc);
create index lesson_comments_user_idx on public.lesson_comments(user_id);
create index lesson_ratings_lesson_idx on public.lesson_ratings(lesson_id);
revoke all on public.course_progress, public.lesson_comments, public.lesson_ratings from public, anon, authenticated;
