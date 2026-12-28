SET LOCAL search_path = public, extensions;

CREATE TYPE public.lesson_type AS ENUM ('video', 'pdf', 'link', 'text');
CREATE TYPE public.popup_animation AS ENUM ('fade', 'slide', 'zoom', 'bounce');
CREATE TYPE public.popup_frequency AS ENUM ('always', 'once_per_session', 'once_per_day', 'once_per_week');
CREATE TYPE public.popup_position AS ENUM ('center', 'top', 'bottom', 'left', 'right');
CREATE TYPE public.popup_size AS ENUM ('small', 'medium', 'large');
CREATE TYPE public.popup_target_page AS ENUM ('home', 'categories', 'art', 'plans', 'all');
CREATE TYPE public.popup_user_type AS ENUM ('free', 'premium', 'designers', 'admins', 'all');
CREATE TYPE public.post_status AS ENUM ('aprovado', 'rascunho', 'rejeitado');
CREATE TYPE public.user_tipo AS ENUM ('free', 'premium');

CREATE SEQUENCE public.artworks_id_seq AS integer INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1;
CREATE SEQUENCE public.categories_id_seq AS integer INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1;
CREATE SEQUENCE public.course_enrollments_id_seq AS integer INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1;
CREATE SEQUENCE public.course_lessons_id_seq AS integer INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1;
CREATE SEQUENCE public.course_modules_id_seq AS integer INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1;
CREATE SEQUENCE public.course_progress_id_seq AS integer INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1;
CREATE SEQUENCE public.courses_id_seq AS integer INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1;
CREATE SEQUENCE public.favorites_id_seq AS integer INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1;
CREATE SEQUENCE public.file_formats_id_seq AS integer INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1;
CREATE SEQUENCE public.lesson_comments_id_seq AS integer INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1;
CREATE SEQUENCE public.lesson_ratings_id_seq AS integer INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1;
CREATE SEQUENCE public.plans_id_seq AS integer INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1;
CREATE SEQUENCE public.platform_logo_id_seq AS integer INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1;
CREATE SEQUENCE public.popups_id_seq AS integer INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1;
CREATE SEQUENCE public.post_downloads_id_seq AS integer INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1;
CREATE SEQUENCE public.post_formats_id_seq AS integer INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1;
CREATE SEQUENCE public.post_likes_id_seq AS integer INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1;
CREATE SEQUENCE public.post_saves_id_seq AS integer INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1;
CREATE SEQUENCE public.post_tags_id_seq AS integer INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1;
CREATE SEQUENCE public.post_views_id_seq AS integer INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1;
CREATE SEQUENCE public.posts_id_seq AS integer INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1;
CREATE SEQUENCE public.settings_id_seq AS integer INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1;
CREATE SEQUENCE public.tags_id_seq AS integer INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1;
CREATE SEQUENCE public.tool_categories_id_seq AS integer INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1;
CREATE SEQUENCE public.tools_id_seq AS integer INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1;
CREATE SEQUENCE public.transactions_id_seq AS integer INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1;
CREATE SEQUENCE public.user_artworks_id_seq AS integer INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1;
CREATE SEQUENCE public.users_id_seq AS integer INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1;
CREATE SEQUENCE public.webhook_logs_id_seq AS integer INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1;

CREATE TABLE public.artworks (id integer DEFAULT nextval('artworks_id_seq'::regclass) NOT NULL,
  title text NOT NULL,
  description text,
  image_url text NOT NULL,
  format text NOT NULL,
  is_pro boolean DEFAULT false,
  category text,
  created_at timestamp without time zone DEFAULT now() NOT NULL);
CREATE TABLE public.categories (id integer DEFAULT nextval('categories_id_seq'::regclass) NOT NULL,
  name text NOT NULL,
  slug text NOT NULL,
  description text,
  image_url text,
  is_active boolean DEFAULT true NOT NULL,
  created_at timestamp without time zone DEFAULT now() NOT NULL,
  home_visible boolean DEFAULT false NOT NULL,
  home_order integer DEFAULT 99 NOT NULL);
CREATE TABLE public.course_enrollments (id integer DEFAULT nextval('course_enrollments_id_seq'::regclass) NOT NULL,
  user_id integer NOT NULL,
  course_id integer NOT NULL,
  enrolled_at timestamp without time zone DEFAULT now() NOT NULL,
  is_active boolean DEFAULT true NOT NULL);
CREATE TABLE public.course_lessons (id integer DEFAULT nextval('course_lessons_id_seq'::regclass) NOT NULL,
  module_id integer NOT NULL,
  title text NOT NULL,
  description text,
  type lesson_type NOT NULL,
  content text,
  "order" integer DEFAULT 0 NOT NULL,
  is_active boolean DEFAULT true NOT NULL,
  created_at timestamp without time zone DEFAULT now() NOT NULL);
CREATE TABLE public.course_modules (id integer DEFAULT nextval('course_modules_id_seq'::regclass) NOT NULL,
  course_id integer NOT NULL,
  title text NOT NULL,
  description text,
  "order" integer DEFAULT 0 NOT NULL,
  is_active boolean DEFAULT true NOT NULL,
  created_at timestamp without time zone DEFAULT now() NOT NULL);
CREATE TABLE public.course_progress (id integer DEFAULT nextval('course_progress_id_seq'::regclass) NOT NULL,
  user_id integer NOT NULL,
  lesson_id integer NOT NULL,
  is_completed boolean DEFAULT false NOT NULL,
  completed_at timestamp without time zone,
  created_at timestamp without time zone DEFAULT now() NOT NULL);
CREATE TABLE public.courses (id integer DEFAULT nextval('courses_id_seq'::regclass) NOT NULL,
  title text NOT NULL,
  description text,
  short_description text,
  cover_image text,
  is_active boolean DEFAULT true NOT NULL,
  created_at timestamp without time zone DEFAULT now() NOT NULL,
  updated_at timestamp without time zone DEFAULT now() NOT NULL);
CREATE TABLE public.favorites (id integer DEFAULT nextval('favorites_id_seq'::regclass) NOT NULL,
  user_id integer NOT NULL,
  artwork_id integer NOT NULL,
  created_at timestamp without time zone DEFAULT now() NOT NULL);
CREATE TABLE public.file_formats (id integer DEFAULT nextval('file_formats_id_seq'::regclass) NOT NULL,
  name text NOT NULL,
  type text NOT NULL,
  icon text,
  is_active boolean DEFAULT true,
  created_at timestamp with time zone DEFAULT now());
CREATE TABLE public.lesson_comments (id integer DEFAULT nextval('lesson_comments_id_seq'::regclass) NOT NULL,
  lesson_id integer NOT NULL,
  user_id integer NOT NULL,
  comment text NOT NULL,
  created_at timestamp without time zone DEFAULT now(),
  updated_at timestamp without time zone DEFAULT now());
CREATE TABLE public.lesson_ratings (id integer DEFAULT nextval('lesson_ratings_id_seq'::regclass) NOT NULL,
  lesson_id integer NOT NULL,
  user_id integer NOT NULL,
  rating integer NOT NULL,
  created_at timestamp without time zone DEFAULT now(),
  updated_at timestamp without time zone DEFAULT now());
CREATE TABLE public.plans (id integer DEFAULT nextval('plans_id_seq'::regclass) NOT NULL,
  name text NOT NULL,
  periodo text NOT NULL,
  valor text NOT NULL,
  valor_original text,
  porcentagem_economia text,
  is_active boolean DEFAULT true NOT NULL,
  is_principal boolean DEFAULT false,
  is_gratuito boolean DEFAULT false,
  codigo_hotmart text,
  url_hotmart text,
  beneficios text,
  itens_restritos text,
  created_at timestamp without time zone DEFAULT now() NOT NULL);
CREATE TABLE public.platform_logo (id integer DEFAULT nextval('platform_logo_id_seq'::regclass) NOT NULL,
  image_data text NOT NULL,
  mime_type text NOT NULL,
  filename text NOT NULL,
  size integer NOT NULL,
  uploaded_at timestamp without time zone DEFAULT now() NOT NULL);
CREATE TABLE public.popups (id integer DEFAULT nextval('popups_id_seq'::regclass) NOT NULL,
  title text,
  content text,
  image_url text,
  button_text text,
  button_url text,
  background_color text DEFAULT '#ffffff'::text,
  text_color text DEFAULT '#000000'::text,
  button_color text DEFAULT '#1f4ed8'::text,
  button_text_color text DEFAULT '#ffffff'::text,
  border_radius integer DEFAULT 8,
  button_width text DEFAULT 'auto'::text,
  animation popup_animation DEFAULT 'fade'::popup_animation,
  "position" popup_position DEFAULT 'center'::popup_position,
  size popup_size DEFAULT 'medium'::popup_size,
  delay_seconds integer DEFAULT 3,
  target_pages popup_target_page[] DEFAULT '{all}'::popup_target_page[],
  target_user_types popup_user_type[] DEFAULT '{all}'::popup_user_type[],
  start_date timestamp without time zone,
  end_date timestamp without time zone,
  frequency popup_frequency DEFAULT 'once_per_session'::popup_frequency,
  is_active boolean DEFAULT false,
  created_at timestamp without time zone DEFAULT now() NOT NULL,
  updated_at timestamp without time zone DEFAULT now() NOT NULL);
CREATE TABLE public.post_downloads (id integer DEFAULT nextval('post_downloads_id_seq'::regclass) NOT NULL,
  post_id integer,
  user_id integer,
  created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE public.post_formats (id integer DEFAULT nextval('post_formats_id_seq'::regclass) NOT NULL,
  name text NOT NULL,
  size text NOT NULL,
  orientation text NOT NULL,
  is_active boolean DEFAULT true,
  created_at timestamp with time zone DEFAULT now());
CREATE TABLE public.post_likes (id integer DEFAULT nextval('post_likes_id_seq'::regclass) NOT NULL,
  user_id integer NOT NULL,
  post_id integer NOT NULL,
  created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE public.post_saves (id integer DEFAULT nextval('post_saves_id_seq'::regclass) NOT NULL,
  user_id integer NOT NULL,
  post_id integer NOT NULL,
  created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE public.post_tags (id integer DEFAULT nextval('post_tags_id_seq'::regclass) NOT NULL,
  post_id integer NOT NULL,
  tag_id integer NOT NULL,
  created_at timestamp without time zone DEFAULT now() NOT NULL);
CREATE TABLE public.post_views (id integer DEFAULT nextval('post_views_id_seq'::regclass) NOT NULL,
  post_id integer,
  user_id integer,
  created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE public.posts (id integer DEFAULT nextval('posts_id_seq'::regclass) NOT NULL,
  title text NOT NULL,
  titulo_base text,
  description text,
  image_url text NOT NULL,
  unique_code text NOT NULL,
  category_id integer,
  user_id integer,
  status post_status DEFAULT 'rascunho'::post_status NOT NULL,
  created_at timestamp without time zone DEFAULT now() NOT NULL,
  published_at timestamp without time zone,
  license_type text DEFAULT 'free'::text,
  tags text[],
  formato text,
  formats text[],
  format_data text,
  formato_data text,
  canva_url text,
  group_id text,
  is_visible boolean DEFAULT true NOT NULL,
  is_pro boolean DEFAULT false,
  author_name text,
  author_profile_image text,
  author_type text,
  views integer DEFAULT 0,
  downloads integer DEFAULT 0);
CREATE TABLE public.session (sid character varying NOT NULL,
  sess json NOT NULL,
  expire timestamp(6) without time zone NOT NULL);
CREATE TABLE public.settings (id integer DEFAULT nextval('settings_id_seq'::regclass) NOT NULL,
  key text NOT NULL,
  value text NOT NULL,
  description text,
  created_at timestamp without time zone DEFAULT now() NOT NULL,
  updated_at timestamp without time zone DEFAULT now() NOT NULL);
CREATE TABLE public.site_config (key text NOT NULL,
  value jsonb NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL);
CREATE TABLE public.tags (id integer DEFAULT nextval('tags_id_seq'::regclass) NOT NULL,
  name text NOT NULL,
  slug text NOT NULL,
  description text,
  is_active boolean DEFAULT true NOT NULL,
  count integer DEFAULT 0,
  created_at timestamp without time zone DEFAULT now() NOT NULL);
CREATE TABLE public.tool_categories (id integer DEFAULT nextval('tool_categories_id_seq'::regclass) NOT NULL,
  name text NOT NULL,
  description text,
  is_active boolean DEFAULT true NOT NULL,
  created_at timestamp without time zone DEFAULT now() NOT NULL,
  updated_at timestamp without time zone DEFAULT now() NOT NULL);
CREATE TABLE public.tools (id integer DEFAULT nextval('tools_id_seq'::regclass) NOT NULL,
  name text NOT NULL,
  description text,
  url text NOT NULL,
  category_id integer,
  image_url text,
  is_new boolean DEFAULT false NOT NULL,
  is_active boolean DEFAULT true NOT NULL,
  created_at timestamp without time zone DEFAULT now() NOT NULL,
  updated_at timestamp without time zone DEFAULT now() NOT NULL);
CREATE TABLE public.transactions (id integer DEFAULT nextval('transactions_id_seq'::regclass) NOT NULL,
  user_id integer,
  email character varying(255),
  gateway character varying(50),
  transaction_id character varying(255),
  valor numeric(10,2),
  moeda character varying(10) DEFAULT 'BRL'::character varying,
  status character varying(50),
  plano_nome character varying(255),
  data_compra timestamp without time zone DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE public.user_artworks (id integer DEFAULT nextval('user_artworks_id_seq'::regclass) NOT NULL,
  user_id integer NOT NULL,
  artwork_id integer NOT NULL,
  used_at timestamp without time zone DEFAULT now() NOT NULL);
CREATE TABLE public.users (id integer DEFAULT nextval('users_id_seq'::regclass) NOT NULL,
  username text NOT NULL,
  email text NOT NULL,
  password text NOT NULL,
  is_admin boolean DEFAULT false NOT NULL,
  telefone text,
  whatsapp text,
  profile_image text,
  bio text,
  created_at timestamp without time zone DEFAULT now() NOT NULL,
  tipo user_tipo DEFAULT 'free'::user_tipo NOT NULL,
  plano_id text,
  data_vencimento timestamp without time zone,
  active boolean DEFAULT false NOT NULL,
  origem_assinatura character varying(50),
  last_login timestamp without time zone);
CREATE TABLE public.webhook_logs (id integer DEFAULT nextval('webhook_logs_id_seq'::regclass) NOT NULL,
  provider character varying(50),
  payload jsonb,
  created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP);

ALTER SEQUENCE public.artworks_id_seq OWNED BY public.artworks.id;
ALTER SEQUENCE public.categories_id_seq OWNED BY public.categories.id;
ALTER SEQUENCE public.course_enrollments_id_seq OWNED BY public.course_enrollments.id;
ALTER SEQUENCE public.course_lessons_id_seq OWNED BY public.course_lessons.id;
ALTER SEQUENCE public.course_modules_id_seq OWNED BY public.course_modules.id;
ALTER SEQUENCE public.course_progress_id_seq OWNED BY public.course_progress.id;
ALTER SEQUENCE public.courses_id_seq OWNED BY public.courses.id;
ALTER SEQUENCE public.favorites_id_seq OWNED BY public.favorites.id;
ALTER SEQUENCE public.file_formats_id_seq OWNED BY public.file_formats.id;
ALTER SEQUENCE public.lesson_comments_id_seq OWNED BY public.lesson_comments.id;
ALTER SEQUENCE public.lesson_ratings_id_seq OWNED BY public.lesson_ratings.id;
ALTER SEQUENCE public.plans_id_seq OWNED BY public.plans.id;
ALTER SEQUENCE public.platform_logo_id_seq OWNED BY public.platform_logo.id;
ALTER SEQUENCE public.popups_id_seq OWNED BY public.popups.id;
ALTER SEQUENCE public.post_downloads_id_seq OWNED BY public.post_downloads.id;
ALTER SEQUENCE public.post_formats_id_seq OWNED BY public.post_formats.id;
ALTER SEQUENCE public.post_likes_id_seq OWNED BY public.post_likes.id;
ALTER SEQUENCE public.post_saves_id_seq OWNED BY public.post_saves.id;
ALTER SEQUENCE public.post_tags_id_seq OWNED BY public.post_tags.id;
ALTER SEQUENCE public.post_views_id_seq OWNED BY public.post_views.id;
ALTER SEQUENCE public.posts_id_seq OWNED BY public.posts.id;
ALTER SEQUENCE public.settings_id_seq OWNED BY public.settings.id;
ALTER SEQUENCE public.tags_id_seq OWNED BY public.tags.id;
ALTER SEQUENCE public.tool_categories_id_seq OWNED BY public.tool_categories.id;
ALTER SEQUENCE public.tools_id_seq OWNED BY public.tools.id;
ALTER SEQUENCE public.transactions_id_seq OWNED BY public.transactions.id;
ALTER SEQUENCE public.user_artworks_id_seq OWNED BY public.user_artworks.id;
ALTER SEQUENCE public.users_id_seq OWNED BY public.users.id;
ALTER SEQUENCE public.webhook_logs_id_seq OWNED BY public.webhook_logs.id;

ALTER TABLE public.artworks ADD CONSTRAINT artworks_pkey PRIMARY KEY (id);
ALTER TABLE public.categories ADD CONSTRAINT categories_pkey PRIMARY KEY (id);
ALTER TABLE public.categories ADD CONSTRAINT categories_slug_unique UNIQUE (slug);
ALTER TABLE public.course_enrollments ADD CONSTRAINT course_enrollments_pkey PRIMARY KEY (id);
ALTER TABLE public.course_lessons ADD CONSTRAINT course_lessons_pkey PRIMARY KEY (id);
ALTER TABLE public.course_modules ADD CONSTRAINT course_modules_pkey PRIMARY KEY (id);
ALTER TABLE public.course_progress ADD CONSTRAINT course_progress_pkey PRIMARY KEY (id);
ALTER TABLE public.courses ADD CONSTRAINT courses_pkey PRIMARY KEY (id);
ALTER TABLE public.favorites ADD CONSTRAINT favorites_pkey PRIMARY KEY (id);
ALTER TABLE public.file_formats ADD CONSTRAINT file_formats_pkey PRIMARY KEY (id);
ALTER TABLE public.file_formats ADD CONSTRAINT unique_file_format_name UNIQUE (name);
ALTER TABLE public.lesson_comments ADD CONSTRAINT lesson_comments_pkey PRIMARY KEY (id);
ALTER TABLE public.lesson_ratings ADD CONSTRAINT lesson_ratings_pkey PRIMARY KEY (id);
ALTER TABLE public.plans ADD CONSTRAINT plans_codigo_hotmart_unique UNIQUE (codigo_hotmart);
ALTER TABLE public.plans ADD CONSTRAINT plans_pkey PRIMARY KEY (id);
ALTER TABLE public.platform_logo ADD CONSTRAINT platform_logo_pkey PRIMARY KEY (id);
ALTER TABLE public.popups ADD CONSTRAINT popups_pkey PRIMARY KEY (id);
ALTER TABLE public.post_downloads ADD CONSTRAINT post_downloads_pkey PRIMARY KEY (id);
ALTER TABLE public.post_formats ADD CONSTRAINT post_formats_pkey PRIMARY KEY (id);
ALTER TABLE public.post_formats ADD CONSTRAINT unique_post_format_name UNIQUE (name);
ALTER TABLE public.post_likes ADD CONSTRAINT post_likes_pkey PRIMARY KEY (id);
ALTER TABLE public.post_saves ADD CONSTRAINT post_saves_pkey PRIMARY KEY (id);
ALTER TABLE public.post_tags ADD CONSTRAINT post_tags_pkey PRIMARY KEY (id);
ALTER TABLE public.post_views ADD CONSTRAINT post_views_pkey PRIMARY KEY (id);
ALTER TABLE public.posts ADD CONSTRAINT posts_pkey PRIMARY KEY (id);
ALTER TABLE public.posts ADD CONSTRAINT posts_unique_code_unique UNIQUE (unique_code);
ALTER TABLE public.session ADD CONSTRAINT session_pkey PRIMARY KEY (sid);
ALTER TABLE public.settings ADD CONSTRAINT settings_key_unique UNIQUE (key);
ALTER TABLE public.settings ADD CONSTRAINT settings_pkey PRIMARY KEY (id);
ALTER TABLE public.site_config ADD CONSTRAINT site_config_pkey PRIMARY KEY (key);
ALTER TABLE public.tags ADD CONSTRAINT tags_name_unique UNIQUE (name);
ALTER TABLE public.tags ADD CONSTRAINT tags_pkey PRIMARY KEY (id);
ALTER TABLE public.tags ADD CONSTRAINT tags_slug_unique UNIQUE (slug);
ALTER TABLE public.tool_categories ADD CONSTRAINT tool_categories_name_unique UNIQUE (name);
ALTER TABLE public.tool_categories ADD CONSTRAINT tool_categories_pkey PRIMARY KEY (id);
ALTER TABLE public.tools ADD CONSTRAINT tools_pkey PRIMARY KEY (id);
ALTER TABLE public.transactions ADD CONSTRAINT transactions_pkey PRIMARY KEY (id);
ALTER TABLE public.transactions ADD CONSTRAINT transactions_transaction_id_key UNIQUE (transaction_id);
ALTER TABLE public.user_artworks ADD CONSTRAINT user_artworks_pkey PRIMARY KEY (id);
ALTER TABLE public.users ADD CONSTRAINT users_email_unique UNIQUE (email);
ALTER TABLE public.users ADD CONSTRAINT users_pkey PRIMARY KEY (id);
ALTER TABLE public.webhook_logs ADD CONSTRAINT webhook_logs_pkey PRIMARY KEY (id);
ALTER TABLE public.course_enrollments ADD CONSTRAINT course_enrollments_course_id_courses_id_fk FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE;
ALTER TABLE public.course_enrollments ADD CONSTRAINT course_enrollments_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;
ALTER TABLE public.course_lessons ADD CONSTRAINT course_lessons_module_id_course_modules_id_fk FOREIGN KEY (module_id) REFERENCES course_modules(id) ON DELETE CASCADE;
ALTER TABLE public.course_modules ADD CONSTRAINT course_modules_course_id_courses_id_fk FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE;
ALTER TABLE public.course_progress ADD CONSTRAINT course_progress_lesson_id_course_lessons_id_fk FOREIGN KEY (lesson_id) REFERENCES course_lessons(id) ON DELETE CASCADE;
ALTER TABLE public.course_progress ADD CONSTRAINT course_progress_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;
ALTER TABLE public.favorites ADD CONSTRAINT favorites_artwork_id_artworks_id_fk FOREIGN KEY (artwork_id) REFERENCES artworks(id);
ALTER TABLE public.favorites ADD CONSTRAINT favorites_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES users(id);
ALTER TABLE public.post_downloads ADD CONSTRAINT post_downloads_post_id_fkey FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE;
ALTER TABLE public.post_downloads ADD CONSTRAINT post_downloads_user_id_fkey FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE public.post_likes ADD CONSTRAINT post_likes_post_id_fkey FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE;
ALTER TABLE public.post_likes ADD CONSTRAINT post_likes_user_id_fkey FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;
ALTER TABLE public.post_saves ADD CONSTRAINT post_saves_post_id_fkey FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE;
ALTER TABLE public.post_saves ADD CONSTRAINT post_saves_user_id_fkey FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;
ALTER TABLE public.post_tags ADD CONSTRAINT post_tags_post_id_posts_id_fk FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE;
ALTER TABLE public.post_tags ADD CONSTRAINT post_tags_tag_id_tags_id_fk FOREIGN KEY (tag_id) REFERENCES tags(id) ON DELETE CASCADE;
ALTER TABLE public.post_views ADD CONSTRAINT post_views_post_id_fkey FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE;
ALTER TABLE public.post_views ADD CONSTRAINT post_views_user_id_fkey FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE public.posts ADD CONSTRAINT posts_category_id_categories_id_fk FOREIGN KEY (category_id) REFERENCES categories(id);
ALTER TABLE public.posts ADD CONSTRAINT posts_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES users(id);
ALTER TABLE public.tools ADD CONSTRAINT tools_category_id_tool_categories_id_fk FOREIGN KEY (category_id) REFERENCES tool_categories(id) ON DELETE SET NULL;
ALTER TABLE public.user_artworks ADD CONSTRAINT user_artworks_artwork_id_artworks_id_fk FOREIGN KEY (artwork_id) REFERENCES artworks(id);
ALTER TABLE public.user_artworks ADD CONSTRAINT user_artworks_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES users(id);

CREATE INDEX "IDX_session_expire" ON public.session USING btree (expire);

-- Protecao adicional para o destino. A origem nao usa RLS.
ALTER TABLE public.artworks ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.artworks FROM PUBLIC, anon, authenticated;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.categories FROM PUBLIC, anon, authenticated;
ALTER TABLE public.course_enrollments ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.course_enrollments FROM PUBLIC, anon, authenticated;
ALTER TABLE public.course_lessons ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.course_lessons FROM PUBLIC, anon, authenticated;
ALTER TABLE public.course_modules ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.course_modules FROM PUBLIC, anon, authenticated;
ALTER TABLE public.course_progress ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.course_progress FROM PUBLIC, anon, authenticated;
ALTER TABLE public.courses ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.courses FROM PUBLIC, anon, authenticated;
ALTER TABLE public.favorites ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.favorites FROM PUBLIC, anon, authenticated;
ALTER TABLE public.file_formats ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.file_formats FROM PUBLIC, anon, authenticated;
ALTER TABLE public.lesson_comments ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.lesson_comments FROM PUBLIC, anon, authenticated;
ALTER TABLE public.lesson_ratings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.lesson_ratings FROM PUBLIC, anon, authenticated;
ALTER TABLE public.plans ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.plans FROM PUBLIC, anon, authenticated;
ALTER TABLE public.platform_logo ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.platform_logo FROM PUBLIC, anon, authenticated;
ALTER TABLE public.popups ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.popups FROM PUBLIC, anon, authenticated;
ALTER TABLE public.post_downloads ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.post_downloads FROM PUBLIC, anon, authenticated;
ALTER TABLE public.post_formats ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.post_formats FROM PUBLIC, anon, authenticated;
ALTER TABLE public.post_likes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.post_likes FROM PUBLIC, anon, authenticated;
ALTER TABLE public.post_saves ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.post_saves FROM PUBLIC, anon, authenticated;
ALTER TABLE public.post_tags ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.post_tags FROM PUBLIC, anon, authenticated;
ALTER TABLE public.post_views ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.post_views FROM PUBLIC, anon, authenticated;
ALTER TABLE public.posts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.posts FROM PUBLIC, anon, authenticated;
ALTER TABLE public.session ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.session FROM PUBLIC, anon, authenticated;
ALTER TABLE public.settings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.settings FROM PUBLIC, anon, authenticated;
ALTER TABLE public.site_config ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.site_config FROM PUBLIC, anon, authenticated;
ALTER TABLE public.tags ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.tags FROM PUBLIC, anon, authenticated;
ALTER TABLE public.tool_categories ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.tool_categories FROM PUBLIC, anon, authenticated;
ALTER TABLE public.tools ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.tools FROM PUBLIC, anon, authenticated;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.transactions FROM PUBLIC, anon, authenticated;
ALTER TABLE public.user_artworks ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.user_artworks FROM PUBLIC, anon, authenticated;
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.users FROM PUBLIC, anon, authenticated;
ALTER TABLE public.webhook_logs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.webhook_logs FROM PUBLIC, anon, authenticated;


GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.artworks, public.categories, public.course_enrollments, public.course_lessons, public.course_modules, public.course_progress, public.courses, public.favorites, public.file_formats, public.lesson_comments, public.lesson_ratings, public.plans, public.platform_logo, public.popups, public.post_downloads, public.post_formats, public.post_likes, public.post_saves, public.post_tags, public.post_views, public.posts, public.session, public.settings, public.site_config, public.tags, public.tool_categories, public.tools, public.transactions, public.user_artworks, public.users, public.webhook_logs TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.artworks_id_seq, public.categories_id_seq, public.course_enrollments_id_seq, public.course_lessons_id_seq, public.course_modules_id_seq, public.course_progress_id_seq, public.courses_id_seq, public.favorites_id_seq, public.file_formats_id_seq, public.lesson_comments_id_seq, public.lesson_ratings_id_seq, public.plans_id_seq, public.platform_logo_id_seq, public.popups_id_seq, public.post_downloads_id_seq, public.post_formats_id_seq, public.post_likes_id_seq, public.post_saves_id_seq, public.post_tags_id_seq, public.post_views_id_seq, public.posts_id_seq, public.settings_id_seq, public.tags_id_seq, public.tool_categories_id_seq, public.tools_id_seq, public.transactions_id_seq, public.user_artworks_id_seq, public.users_id_seq, public.webhook_logs_id_seq TO service_role;
