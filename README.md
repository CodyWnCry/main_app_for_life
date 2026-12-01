# Life² Balance — Telegram Mini App

Бюджет и курсы валют, лекарства, дневник, спорт, дела.

```
app/                      сайт (HTML/CSS/JS без сборки) → GitHub Pages
  config.js               адрес серверной функции (API_URL)
supabase/functions/api/   серверная функция: хранение, проверка Telegram, голос (Gemini)
supabase/schema.sql       таблица в базе
.github/workflows/        автодеплой: app/ → Pages, supabase/ → Supabase
```

## Как вносятся правки
Вы пишете, что поменять, Claude открывает пулл-реквест, вы нажимаете **Merge**. Дальше всё само:
- изменения в `app/` через ~1 минуту появляются на сайте;
- изменения в `supabase/` деплоятся в Supabase.

Статус деплоя виден во вкладке **Actions** репозитория.

## Разовая настройка

### 1. GitHub Pages
Settings → Pages → **Source: GitHub Actions**.
Адрес сайта: `https://<логин>.github.io/<репозиторий>/`.
(Pages бесплатно работает для публичных репозиториев. Секретов в коде нет: ключи лежат в Secrets, а данные защищены подписью Telegram.)

### 2. Бот
@BotFather → `/mybots` → бот → Bot Settings → Menu Button → вставить адрес сайта.

### 3. Автодеплой сервера (по желанию, но тогда серверные правки тоже применяются сами)
Settings → Secrets and variables → Actions → New repository secret:

| Секрет | Где взять |
|---|---|
| `SUPABASE_ACCESS_TOKEN` | supabase.com → аватар → Account → Access Tokens → Generate |
| `SUPABASE_PROJECT_ID` | ID проекта из адреса `supabase.com/dashboard/project/<ID>` |
| `BOT_TOKEN` | токен бота от @BotFather (необязательно, если уже задан в Supabase) |
| `GEMINI_API_KEY` | aistudio.google.com/apikey (необязательно, если уже задан в Supabase) |

Затем Actions → «Сервер → Supabase» → **Run workflow**.

### 4. База
Один раз: Supabase → SQL Editor → вставить `supabase/schema.sql` → Run.

## Если не работает
В приложении нажмите на значок вверху справа («☁︎ синхр.» / «⚠︎ нет связи»): там видно, открыто ли приложение через Telegram, задан ли адрес сервера, и текст ошибки. Его и присылайте.

Авторизация автоматическая: Telegram подписывает каждый запрос, функция проверяет подпись токеном бота. Каждый пользователь видит только свои данные, ничего вручную вводить не нужно.
