# Заметки для Claude

Владелец не пишет код: просит правки словами и мержит PR. Отвечать по-русски, PR-описания тоже по-русски, коротко: что изменилось для пользователя.

## Устройство
- `app/` — ванильный JS без сборки, скрипты подключаются по порядку в `index.html`: config → core → budget → health → tasks → sport (sport.js содержит `boot()`, должен идти последним).
- `core.js`: утилиты, хранилище (`db`, `put/putMany/del` → очередь `outbox` → `api('save'|'delete')`), курсы, листы (`openSheet`, `{stack:true}` для вложенных), графики, `state`, `VIEWS[tab]`, обработчики `ACT[name]` через `data-act`.
- Данные: одна таблица `records(user_id, kind, id, data jsonb)`. Типы (`KINDS`): account, tx, med, intake, mood, weight, workout, setting, task, section. Новый тип = добавить в `KINDS`, сервер менять не нужно.
- Настройки (базовая валюта, пары курсов, категории) — `db.setting.main` через `S()` / `saveS()`.
- Сервер `supabase/functions/api/index.ts` (Deno): actions ping/list/save/delete/voice. Авторизация — HMAC-проверка Telegram initData по BOT_TOKEN.

## Перед PR
- `node --check app/*.js`
- Прогнать сценарий в jsdom/Playwright, если менялась логика; для визуальных правок — скриншот 390px шириной.
- Деплой автоматический после merge в main (workflows в `.github/workflows`).
