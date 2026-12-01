// Supabase Edge Function "api"
// Проверяет подпись Telegram (каждый пользователь видит только свои данные), хранит данные, разбирает голос через Gemini.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const BOT_TOKEN = Deno.env.get("BOT_TOKEN") ?? "";
const GEMINI_KEY = Deno.env.get("GEMINI_API_KEY") ?? "";
// Модели по порядку: если какая-то недоступна аккаунту, пробуем следующую.
// gemini-flash-latest — псевдоним Google, который сам переключается на свежую Flash-модель.
const MODELS = [Deno.env.get("GEMINI_MODEL"), "gemini-flash-latest", "gemini-3.8-flash", "gemini-3.6-flash", "gemini-3.5-flash-lite"]
  .filter((m, i, a): m is string => !!m && a.indexOf(m) === i);
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, authorization, apikey, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (o: unknown, status = 200) =>
  new Response(JSON.stringify(o), { status, headers: { ...cors, "content-type": "application/json" } });

async function hmac(key: Uint8Array, data: string): Promise<Uint8Array> {
  const k = await crypto.subtle.importKey("raw", key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(data)));
}

// Проверка подписи Telegram (initData)
async function verify(initData: string) {
  if (!initData || !BOT_TOKEN) return null;
  const p = new URLSearchParams(initData);
  const hash = p.get("hash");
  p.delete("hash");
  if (!hash) return null;
  const dcs = [...p.entries()].map(([k, v]) => `${k}=${v}`).sort().join("\n");
  const secret = await hmac(new TextEncoder().encode("WebAppData"), BOT_TOKEN);
  const sig = await hmac(secret, dcs);
  const hex = [...sig].map((b) => b.toString(16).padStart(2, "0")).join("");
  if (hex !== hash) return null;
  const age = Date.now() / 1000 - Number(p.get("auth_date") ?? 0);
  if (age > 60 * 60 * 24 * 7) return null;
  try { return JSON.parse(p.get("user") ?? "null"); } catch { return null; }
}

async function voice(body: any) {
  if (!GEMINI_KEY) throw new Error("На сервере не задан GEMINI_API_KEY");
  const ctx = body.context ?? {};
  const prompt = `Ты помощник бюджета. Пользователь говорит или пишет одну финансовую операцию (по-русски, возможны английские слова).
Сегодня: ${ctx.today}. Счета пользователя: ${JSON.stringify(ctx.accounts ?? [])}. Известные категории: ${JSON.stringify(ctx.categories ?? [])}.
Валюты: RUB, BYN, THB, USD, USDT, EUR, KZT, UAH ("бат/баты"=THB, "доллары/бакс"=USD, "рубли"=RUB, "белорусские рубли"=BYN).
Верни ТОЛЬКО JSON такого вида:
{"transcript":"что услышал дословно","type":"expense|income|exchange","amount":число или null,"currency":"код валюты операции","account":"имя счёта СТРОГО из списка или null","account_amount":число или null,"to_account":"имя счёта из списка или null","to_amount":число или null,"category":"категория или null","note":"короткая заметка или null","date":"YYYY-MM-DD"}
Правила:
- expense = трата, income = доход, exchange = обмен/покупка одной валюты за другую (купил доллары за рубли, снял бат и т.п.).
- Для expense/income: amount и currency — сумма и валюта самой операции; account_amount — сколько фактически списано/зачислено в валюте СЧЁТА (если названо), иначе null.
- Для exchange: account — счёт, откуда списали; account_amount — сколько списали; to_account — куда зачислили; to_amount — сколько получили. Если названа только валюта и сумма, подбери счёт с такой валютой из списка.
- Если счёт упомянут по валюте ("с рублёвого счёта") — выбери подходящий по валюте из списка.
- Если дата не названа — сегодня; "вчера" — вчерашняя дата.
- Категорию выбирай из известных, если подходит; иначе придумай короткую.`;
  const taskPrompt = `Ты помощник списка дел. Пользователь говорит или пишет одну задачу (по-русски, возможны английские слова).
Сегодня: ${ctx.today} (${ctx.weekday}). Разделы пользователя: ${JSON.stringify(ctx.sections ?? [])}.
Верни ТОЛЬКО JSON такого вида:
{"transcript":"что услышал дословно","title":"короткое название задачи с глагола","notes":"подробности или null","due":"YYYY-MM-DD или null","time":"HH:MM или null","prio":0,"section":"название раздела СТРОГО из списка или null","repeat":"none|daily|weekly|monthly","subs":["подзадача", "..."]}
Правила:
- Даты считай от сегодняшней: "завтра", "послезавтра", "в пятницу" (ближайшая будущая), "через неделю", "15 декабря". Если срок не назван — null.
- Время: "в 10" = 10:00, "в 7 вечера" = 19:00. Если не названо — null.
- prio: 3 — "срочно/критично/горит", 2 — "важно", 1 — "не срочно/когда-нибудь", иначе 0.
- section: выбери подходящий раздел из списка по смыслу или если он назван; иначе null.
- repeat: "каждый день/ежедневно" = daily, "каждую неделю/по понедельникам" = weekly, "каждый месяц" = monthly, иначе none.
- subs: если перечислены пункты ("купить молоко, хлеб и яйца"), title — общая задача ("Купить продукты"), а пункты — в subs. Иначе [].
- title без даты, времени и слов о срочности.`;
  const parts: any[] = [{ text: body.mode === "task" ? taskPrompt : prompt }];
  if (body.audio) parts.push({ inline_data: { mime_type: body.mime || "audio/wav", data: body.audio } });
  else parts.push({ text: "Запись: " + String(body.text ?? "") });
  const req = JSON.stringify({ contents: [{ parts }], generationConfig: { responseMimeType: "application/json", temperature: 0 } });
  let j: any = null, lastErr = "Ошибка Gemini", busy = false;
  // До двух проходов по списку моделей: перегруженную или недоступную модель пропускаем, во втором проходе — после паузы.
  outer: for (let round = 0; round < 2; round++) {
    if (round > 0) { if (!busy) break; await new Promise((r) => setTimeout(r, 1500)); }
    busy = false;
    for (const model of MODELS) {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-goog-api-key": GEMINI_KEY },
        body: req,
      });
      const res = await r.json().catch(() => ({}));
      if (r.ok) { j = res; break outer; }
      lastErr = res?.error?.message ?? `Gemini HTTP ${r.status}`;
      if (r.status === 503 || r.status === 500 || /high demand|overloaded|try again later|unavailable/i.test(lastErr)) { busy = true; continue; }
      if (r.status === 429) throw new Error("Исчерпан бесплатный лимит Gemini, попробуйте позже");
      if (r.status === 404 || /not found|no longer available|not supported|deprecated/i.test(lastErr)) continue;
      throw new Error(lastErr);
    }
  }
  if (!j && busy) throw new Error("Gemini сейчас перегружен (бесплатный тариф). Попробуйте через минуту или введите вручную");
  if (!j) throw new Error(lastErr);
  const txt = (j.candidates?.[0]?.content?.parts ?? []).map((p: any) => p.text ?? "").join("") || "{}";
  return JSON.parse(txt.replace(/^```json|```$/g, "").trim());
}

// ---------- Курсы валют ----------
// Основной источник — Google Таблица с формулами GOOGLEFINANCE("CURRENCY:USDxxx") (данные Google Finance / Morningstar).
// USDT — CoinGecko. Запасной источник для всех фиатных валют — open.er-api.com (обновляется раз в сутки).
const SHEET_ID = Deno.env.get("RATES_SHEET_ID") ?? "1H-YZlyXLoCqXY6ziUENbP1M_7I93DMVlYwj0wRfHlhE";
let ratesCache: { at: number; data: any } | null = null;

function parseSheetCsv(csv: string): Record<string, number> {
  const out: Record<string, number> = {};
  for (const line of csv.split(/\r?\n/)) {
    const m = line.match(/^"?([A-Z]{3,4})"?\s*,\s*"?([0-9][0-9\s.,]*)"?/);
    if (!m) continue;
    const v = parseFloat(m[2].replace(/\s/g, "").replace(",", "."));
    if (v > 0) out[m[1]] = v;
  }
  return out;
}

async function getRates() {
  if (ratesCache && Date.now() - ratesCache.at < 5 * 60 * 1000) return ratesCache.data;
  const get = (u: string) => fetch(u, { redirect: "follow" }).then((r) => (r.ok ? r : Promise.reject(new Error("HTTP " + r.status))));
  const [sheet, er, cg] = await Promise.allSettled([
    get(`https://docs.google.com/spreadsheets/d/${SHEET_ID}/export?format=csv`).then((r) => r.text()),
    get("https://open.er-api.com/v6/latest/USD").then((r) => r.json()),
    get("https://api.coingecko.com/api/v3/simple/price?ids=tether&vs_currencies=usd").then((r) => r.json()),
  ]);
  const per: Record<string, number> = { USD: 1 };
  const sources: Record<string, string> = { USD: "base" };
  if (er.status === "fulfilled" && er.value?.rates) for (const [k, v] of Object.entries(er.value.rates)) { per[k] = Number(v); sources[k] = "er-api"; }
  const google = sheet.status === "fulfilled" ? parseSheetCsv(sheet.value) : {};
  for (const [k, v] of Object.entries(google)) { per[k] = v; sources[k] = "google"; }
  const t = cg.status === "fulfilled" ? Number(cg.value?.tether?.usd) : 0;
  if (t > 0) { per.USDT = 1 / t; sources.USDT = "coingecko"; }
  if (Object.keys(per).length < 3) throw new Error("Не удалось получить курсы ни из одного источника");
  const data = { ts: Date.now(), per, sources, google: Object.keys(google).length };
  ratesCache = { at: Date.now(), data };
  return data;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const body = await req.json();
    const user = await verify(body.initData ?? "");
    if (!user) return json({ error: BOT_TOKEN ? "Подпись Telegram не сошлась: проверьте, что BOT_TOKEN — токен именно этого бота" : "На сервере не задан BOT_TOKEN" }, 401);
    const uid = String(user.id);

    switch (body.action) {
      case "rates":
        return json(await getRates());
      case "ping":
        return json({ ok: true, user: uid, gemini: !!GEMINI_KEY });
      case "list": {
        const rows: any[] = [];
        for (let from = 0; ; from += 1000) {
          const { data, error } = await sb.from("records").select("kind,id,data").eq("user_id", uid).range(from, from + 999);
          if (error) throw error;
          rows.push(...(data ?? []));
          if (!data || data.length < 1000) break;
        }
        return json({ rows });
      }
      case "save": {
        const now = new Date().toISOString();
        const rows = (body.rows ?? []).map((r: any) => ({ user_id: uid, kind: String(r.kind), id: String(r.id), data: r.data, updated_at: now }));
        if (rows.length) {
          const { error } = await sb.from("records").upsert(rows, { onConflict: "user_id,kind,id" });
          if (error) throw error;
        }
        return json({ ok: true });
      }
      case "delete": {
        const byKind: Record<string, string[]> = {};
        for (const r of body.rows ?? []) (byKind[r.kind] ??= []).push(String(r.id));
        for (const [kind, ids] of Object.entries(byKind)) {
          for (let i = 0; i < ids.length; i += 200) {
            const { error } = await sb.from("records").delete().eq("user_id", uid).eq("kind", kind).in("id", ids.slice(i, i + 200));
            if (error) throw error;
          }
        }
        return json({ ok: true });
      }
      case "voice":
        return json(await voice(body));
      default:
        return json({ error: "unknown action" }, 400);
    }
  } catch (e) {
    return json({ error: String((e as any)?.message ?? e) }, 500);
  }
});
