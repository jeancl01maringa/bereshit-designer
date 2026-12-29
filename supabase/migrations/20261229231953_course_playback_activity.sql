-- A manual completion or rating does not establish that a video was played.
alter table public.course_progress add column last_played_at timestamptz;
create index course_enrollments_active_course_user on public.course_enrollments(course_id,user_id) where is_active;
create index course_progress_lesson_idx on public.course_progress(lesson_id);
