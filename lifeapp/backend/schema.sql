-- Вставьте это в Supabase: SQL Editor -> New query -> Run

create table if not exists public.records (
  user_id    text not null,
  kind       text not null,
  id         text not null,
  data       jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, kind, id)
);

-- Закрываем таблицу от прямого доступа из интернета.
-- Читает и пишет только ваша функция (она проверяет, что запрос пришёл из вашего Telegram).
alter table public.records enable row level security;
