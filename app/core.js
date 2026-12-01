'use strict';
/* ======================= ЯДРО: утилиты, хранилище, курсы, окна ======================= */
const tg = window.Telegram && window.Telegram.WebApp;
if (tg) { try { tg.ready(); tg.expand(); } catch (e) {} }
const CFG = window.APP_CONFIG || {};
const REMOTE = !!(CFG.API_URL && tg && tg.initData);
const UID = (tg && tg.initDataUnsafe && tg.initDataUnsafe.user && tg.initDataUnsafe.user.id) || 'local';
const CK = 'life_cache_' + UID, OK = 'life_outbox_' + UID;

const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const pad = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const today = () => iso(new Date());
const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
const MONTHS = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
const WD = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
const wdIndex = s => (parse(s).getDay() + 6) % 7;
const startOfWeek = s => addDays(s, -wdIndex(s));
const fmtDate = s => parse(s).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', weekday: 'short' });
const fmtShort = s => parse(s).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
const monthTitle = ym => `${MONTHS[+ym.slice(5, 7) - 1]} ${ym.slice(0, 4)}`;
const shiftMonth = (ym, n) => iso(new Date(+ym.slice(0, 4), +ym.slice(5, 7) - 1 + n, 1)).slice(0, 7);
const num = v => { const n = parseFloat(String(v == null ? '' : v).replace(/\s/g, '').replace(',', '.')); return isNaN(n) ? null : n; };
const nf = (n, max = 2) => new Intl.NumberFormat('ru-RU', { maximumFractionDigits: max }).format(n);
const rfmt = r => r == null ? '—' : r >= 100 ? nf(r, 2) : r >= 1 ? nf(r, 3) : r >= 0.01 ? nf(r, 5) : nf(r, 6);
const hap = () => { try { tg && tg.HapticFeedback && tg.HapticFeedback.impactOccurred('light'); } catch (e) {} };

const CUR = {
  RUB: { sym: '₽', name: 'Рубль РФ', flag: '🇷🇺' }, BYN: { sym: 'Br', name: 'Белорусский рубль', flag: '🇧🇾' },
  THB: { sym: '฿', name: 'Тайский бат', flag: '🇹🇭' }, USD: { sym: '$', name: 'Доллар США', flag: '🇺🇸' },
  USDT: { sym: '₮', name: 'USDT (Tether)', flag: '🪙' }, EUR: { sym: '€', name: 'Евро', flag: '🇪🇺' },
  KZT: { sym: '₸', name: 'Тенге', flag: '🇰🇿' }, UAH: { sym: '₴', name: 'Гривна', flag: '🇺🇦' }
};
const sym = c => (CUR[c] ? CUR[c].sym : c);
const money = (n, c) => `${nf(n, 2)} ${sym(c)}`;
const curOpts = sel => Object.keys(CUR).map(c => `<option value="${c}" ${c === sel ? 'selected' : ''}>${c} — ${CUR[c].name}</option>`).join('');

/* ---------- иконки и градиенты ---------- */
const IC = {
  plus: '<path d="M12 5v14M5 12h14"/>', check: '<path d="M20 6L9 17l-5-5"/>', x: '<path d="M18 6L6 18M6 6l12 12"/>',
  mic: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4"/>',
  trash: '<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/>',
  left: '<path d="M15 18l-6-6 6-6"/>', right: '<path d="M9 18l6-6-6-6"/>',
  wallet: '<path d="M3 7a2 2 0 0 1 2-2h13v4"/><rect x="3" y="7" width="18" height="13" rx="3"/><circle cx="16.5" cy="13.5" r="1.2"/>',
  trend: '<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
  pill: '<rect x="2.5" y="8.5" width="19" height="7" rx="3.5" transform="rotate(-45 12 12)"/><path d="M9.2 9.2l5.6 5.6"/>',
  smile: '<circle cx="12" cy="12" r="9"/><path d="M8 14s1.5 2 4 2 4-2 4-2M9 9.5h.01M15 9.5h.01"/>',
  dumb: '<path d="M6 7v10M3 10v4M18 7v10M21 10v4M6 12h12"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  refresh: '<path d="M21 12a9 9 0 1 1-3-6.7L21 8M21 3v5h-5"/>',
  swap: '<path d="M7 4L3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7"/>',
  up: '<path d="M12 19V5M5 12l7-7 7 7"/>', down: '<path d="M12 5v14M19 12l-7 7-7-7"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  scale: '<rect x="3" y="3" width="18" height="18" rx="5"/><path d="M8 9a5 4 0 0 1 8 0M12 9l2-2"/>',
  edit: '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  tasks: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.7 2.7L16 9.5"/>'
};
const icon = (n, s = 20) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${IC[n] || ''}</svg>`;
const GR = [['#34c759', '#30d5c8'], ['#0a84ff', '#5e5ce6'], ['#ff375f', '#ff9f0a'], ['#bf5af2', '#ff6bd6'], ['#ff9f0a', '#ff453a'], ['#64d2ff', '#0a84ff']];
const tile = (n, g, s = 40) => `<span class="ic" style="--c1:${g[0]};--c2:${g[1]};width:${s}px;height:${s}px">${icon(n, Math.round(s * .5))}</span>`;

/* ---------- данные: память + кэш + очередь отправки в облако ---------- */
const KINDS = ['account', 'tx', 'med', 'intake', 'mood', 'weight', 'workout', 'setting', 'task', 'section'];
let db = {}; KINDS.forEach(k => db[k] = {});
let outbox = []; try { outbox = JSON.parse(localStorage.getItem(OK) || '[]'); } catch (e) {}
function persist() { try { localStorage.setItem(CK, JSON.stringify(db)); localStorage.setItem(OK, JSON.stringify(outbox)); } catch (e) {} }
const list = k => Object.values(db[k]);
function put(kind, obj) { db[kind][obj.id] = obj; queue('save', { rows: [{ kind, id: obj.id, data: obj }] }); }
function putMany(kind, objs) { objs.forEach(o => db[kind][o.id] = o); queue('save', { rows: objs.map(o => ({ kind, id: o.id, data: o })) }); }
function del(kind, ids) { ids = [].concat(ids); ids.forEach(i => delete db[kind][i]); queue('delete', { rows: ids.map(id => ({ kind, id })) }); }
function queue(action, payload) { outbox.push({ action, payload }); persist(); flush(); }
let flushing = false;
async function flush() {
  if (!REMOTE || flushing) return;
  flushing = true;
  try { while (outbox.length) { await api(outbox[0].action, outbox[0].payload); outbox.shift(); persist(); } setSync(true); }
  catch (e) { setSync(false, e.message); }
  flushing = false;
}
async function api(action, payload) {
  let r;
  try { r = await fetch(CFG.API_URL, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(Object.assign({ initData: tg.initData, action }, payload || {})) }); }
  catch (e) { throw new Error('Сервер не отвечает (' + e.message + '). Частая причина: у функции включён «Verify JWT» или неверный адрес API_URL'); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((j.error || j.msg || j.message || 'ошибка') + ' (HTTP ' + r.status + ')');
  return j;
}
/* ---------- статус облака ---------- */
const SYNC = { ok: null, err: '', at: 0 };
function syncLabel() { return !REMOTE ? '📱 локально' : SYNC.ok === false ? '⚠︎ нет связи' : '☁︎ синхр.'; }
function setSync(ok, err) {
  SYNC.ok = ok; SYNC.err = ok ? '' : (err || SYNC.err); SYNC.at = Date.now();
  const el = $('#sync'); if (!el) return; el.classList.toggle('err', ok === false); el.textContent = syncLabel();
}
function diagHtml() {
  const yes = v => v ? '<b class="pos">да</b>' : '<b class="neg">нет</b>';
  const inTg = !!(tg && tg.initData);
  let hint = '';
  if (!inTg) hint = 'Приложение открыто не через бота. Откройте его кнопкой меню в своём боте в Telegram.';
  else if (!CFG.API_URL) hint = 'В файле config.js не указан адрес сервера (API_URL). Пока данные хранятся только на этом устройстве.';
  else if (SYNC.ok === false) hint = 'Ошибка ниже. Скопируйте её и отправьте мне.';
  else if (SYNC.ok) hint = 'Всё работает: данные сохраняются в облаке.';
  return `<h3>Связь с облаком</h3><div class="card">
    <div class="row"><div class="grow">Открыто через Telegram</div>${yes(inTg)}</div>
    <div class="row"><div class="grow">Ваш Telegram ID</div><b>${esc(UID)}</b></div>
    <div class="row"><div class="grow">Адрес сервера задан</div>${yes(CFG.API_URL)}</div>
    <div class="row"><div class="grow">Связь с сервером</div>${SYNC.ok == null ? '<b>—</b>' : yes(SYNC.ok)}</div>
    <div class="row"><div class="grow">Не отправлено изменений</div><b>${outbox.length}</b></div></div>
    ${hint ? `<div class="info">${esc(hint)}</div>` : ''}
    ${SYNC.err ? `<div class="info" style="user-select:text;-webkit-user-select:text;color:var(--red)">${esc(SYNC.err)}</div>` : ''}
    ${REMOTE ? `<button class="btn" data-act="diagTest">Проверить связь</button>` : ''}<button class="btn ghost" data-act="closeSheet">Закрыть</button>`;
}
async function diagTest() {
  try { await api('ping'); setSync(true); await flush(); } catch (e) { setSync(false, e.message); }
  const sh = document.querySelector('.sheet'); if (sh) sh.innerHTML = '<div class="grab"></div>' + diagHtml();
}

/* ---------- настройки ---------- */
const DEFAULT_PAIRS = [['USD', 'RUB'], ['USD', 'THB'], ['RUB', 'USDT'], ['USD', 'USDT'], ['RUB', 'BYN'], ['BYN', 'RUB']];
const S = () => db.setting.main || (db.setting.main = { id: 'main', base: 'THB', pairs: DEFAULT_PAIRS.map(p => p.slice()) });
const saveS = () => put('setting', S());

/* ---------- курсы валют (обновление раз в час) ---------- */
let rates = null; try { rates = JSON.parse(localStorage.getItem('life_rates') || 'null'); } catch (e) {}
const per = c => rates && rates.per && rates.per[c];
function rate(a, b) { if (a === b) return 1; const pa = per(a), pb = per(b); return pa && pb ? pb / pa : null; } // сколько b в 1 a
function prevRate(a, b) { const p = rates && rates.prev; return p && p[a] && p[b] ? p[b] / p[a] : null; }
function convert(amount, from, to) { const r = rate(from, to); return r == null ? null : amount * r; }
// Курсы обновляются раз в 15 минут. С облаком — через сервер (Google Finance из таблицы + CoinGecko для USDT,
// запасной источник open.er-api.com). Без облака — напрямую из open.er-api.com и CoinGecko.
const RATES_TTL = 15 * 60e3;
async function fetchRates(force) {
  if (!force && rates && Date.now() - rates.ts < RATES_TTL) return false;
  try {
    let p, sources = null;
    if (REMOTE) {
      try { const r = await api('rates'); p = r.per; sources = r.sources; } catch (e) { p = null; }
    }
    if (!p) {
      const [a, b] = await Promise.all([
        fetch('https://open.er-api.com/v6/latest/USD').then(r => r.json()),
        fetch('https://api.coingecko.com/api/v3/simple/price?ids=tether&vs_currencies=usd').then(r => r.json()).catch(() => null)
      ]);
      if (!a || !a.rates) throw new Error('нет данных');
      p = Object.assign({}, a.rates); p.USD = 1;
      const t = b && b.tether && b.tether.usd; if (t) p.USDT = 1 / t;
      sources = {}; Object.keys(p).forEach(k => sources[k] = 'er-api'); if (t) sources.USDT = 'coingecko';
    }
    const prev = rates && rates.per && Date.now() - rates.ts > 10 * 60e3 ? rates.per : (rates && rates.prev);
    rates = { ts: Date.now(), per: p, sources, prev: prev || null };
    try { localStorage.setItem('life_rates', JSON.stringify(rates)); } catch (e) {}
    return true;
  } catch (e) { if (force) toast('Не удалось обновить курсы'); return false; }
}
const SRC_NAMES = { google: 'Google Finance', 'er-api': 'ExchangeRate-API', coingecko: 'CoinGecko', base: '' };
const rateSrc = c => (rates && rates.sources && rates.sources[c]) || '';
setInterval(async () => { if (await fetchRates()) { const ae = document.activeElement; if (!ae || !/INPUT|TEXTAREA|SELECT/.test(ae.tagName)) render(); } }, RATES_TTL);
document.addEventListener('visibilitychange', async () => { if (!document.hidden && await fetchRates()) { const ae = document.activeElement; if (!ae || !/INPUT|TEXTAREA|SELECT/.test(ae.tagName)) render(); } });

/* ---------- окна, тосты, подтверждения ---------- */
let FORM = null;
function openSheet(html, onMount, opt) {
  if (!(opt && opt.stack)) closeSheet();
  const el = document.createElement('div'); el.className = 'sheet-wrap';
  el.innerHTML = `<div class="backdrop" data-act="closeSheet"></div><div class="sheet"><div class="grab"></div>${html}</div>`;
  document.body.appendChild(el);
  if (onMount) onMount(el);
  return el;
}
function closeSheet() {
  if (typeof REC !== 'undefined' && REC) { try { REC.mr.stop(); } catch (e) {} }
  FORM = null;
  document.querySelectorAll('.sheet-wrap').forEach(e => e.remove());
}
function closeTop() {
  const all = document.querySelectorAll('.sheet-wrap');
  if (all.length > 1) all[all.length - 1].remove(); else closeSheet();
}
let toastT;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 3500); }
function ask(msg) { return new Promise(res => { if (tg && tg.showConfirm) { try { return tg.showConfirm(msg, res); } catch (e) {} } res(confirm(msg)); }); }

/* ---------- общий календарь-сетка ---------- */
function calGrid(ym, cell) {
  const off = wdIndex(ym + '-01'), dim = new Date(+ym.slice(0, 4), +ym.slice(5, 7), 0).getDate();
  let h = '<div class="cal">' + WD.map(w => `<div class="wd">${w}</div>`).join('');
  for (let i = 0; i < off; i++) h += '<div></div>';
  for (let d = 1; d <= dim; d++) h += cell(`${ym}-${pad(d)}`, d);
  return h + '</div>';
}

/* ---------- линейный график (SVG) ---------- */
function lineChart(labels, series, o) {
  o = Object.assign({ min: 0, max: 10, every: 1, ticks: 4, dec: 1 }, o || {});
  const W = 340, H = 190, L = 30, R = 12, T = 12, B = 26, iw = W - L - R, ih = H - T - B, n = labels.length;
  const x = i => L + (n === 1 ? iw / 2 : i * iw / (n - 1)), y = v => T + ih - (v - o.min) / (o.max - o.min) * ih;
  let g = '<defs>' + series.map((s, k) => `<linearGradient id="lg${k}" gradientUnits="userSpaceOnUse" x1="${L}" y1="0" x2="${W - R}" y2="0"><stop offset="0" stop-color="${s.c1}"/><stop offset="1" stop-color="${s.c2}"/></linearGradient>`).join('') + '</defs>';
  for (let k = 0; k <= o.ticks; k++) { const v = o.min + (o.max - o.min) * k / o.ticks; g += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="grid"/><text x="${L - 6}" y="${y(v) + 3}" class="axis" text-anchor="end">${nf(v, o.dec)}</text>`; }
  labels.forEach((l, i) => { if ((n - 1 - i) % o.every === 0) g += `<text x="${x(i)}" y="${H - 7}" class="axis" text-anchor="${i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'}">${esc(l)}</text>`; });
  series.forEach((s, k) => {
    const pts = []; s.values.forEach((v, i) => { if (v != null) pts.push([x(i), y(v)]); });
    if (pts.length > 1) {
      const d = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
      g += `<path d="${d} L${pts[pts.length - 1][0].toFixed(1)} ${T + ih} L${pts[0][0].toFixed(1)} ${T + ih} Z" fill="url(#lg${k})" opacity=".12"/>`;
      g += `<path d="${d}" fill="none" stroke="url(#lg${k})" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`;
    }
    pts.forEach(p => g += `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="4" fill="${s.c2}" stroke="#fff" stroke-width="1.5"/>`);
  });
  return `<svg class="chart" viewBox="0 0 ${W} ${H}">${g}</svg>`;
}

/* ---------- категории, эмодзи, цвета ---------- */
const EMOJIS = ['🍽️', '🛒', '☕️', '🍺', '🍎', '🏠', '💡', '📱', '🌐', '🚕', '🚌', '🚗', '⛽️', '✈️', '🏖️', '💊', '🏥', '🧴', '💇', '🎬', '🎮', '🎵', '📷', '🛍️', '👕', '🏋️', '⚽️', '📚', '🎓', '💼', '💻', '💰', '💳', '🏦', '🎁', '🔁', '🐶', '👶', '🧾', '🔧', '📦', '⭐️', '❤️', '🔥', '📌', '🗓️', '✅', '📞'];
const CAT_COLORS = ['#ff453a', '#ff9f0a', '#ffd60a', '#34c759', '#30d5c8', '#0a84ff', '#5e5ce6', '#bf5af2', '#ff375f', '#8e8e93'];
const etile = (e, c, s = 40) => `<span class="ic" style="--c1:${c};--c2:color-mix(in srgb,${c} 55%,#fff);width:${s}px;height:${s}px;font-size:${Math.round(s * .5)}px"><span style="position:relative;z-index:1;line-height:1">${esc(e)}</span></span>`;
const DEF_CATS = [['Еда', '🍽️', '#ff9f0a', 'expense'], ['Кафе и рестораны', '☕️', '#bf5af2', 'expense'], ['Жильё', '🏠', '#0a84ff', 'expense'], ['Транспорт', '🚕', '#ffd60a', 'expense'],
  ['Связь', '📱', '#5e5ce6', 'expense'], ['Здоровье', '💊', '#ff375f', 'expense'], ['Развлечения', '🎬', '#30d5c8', 'expense'], ['Покупки', '🛍️', '#ff453a', 'expense'],
  ['Спорт', '🏋️', '#34c759', 'expense'], ['Путешествия', '✈️', '#64d2ff', 'expense'], ['Другое', '📦', '#8e8e93', 'expense'],
  ['Зарплата', '💼', '#34c759', 'income'], ['Фриланс', '💻', '#0a84ff', 'income'], ['Перевод', '🔁', '#5e5ce6', 'income'], ['Подарок', '🎁', '#ff375f', 'income'], ['Другое', '📦', '#8e8e93', 'income']];
function ensureCats() {
  const s = S();
  if (!s.cats) { s.cats = DEF_CATS.map(([name, icon, color, type]) => ({ id: uid(), name, icon, color, type })); saveS(); }
  return s.cats;
}
const catsOf = type => ensureCats().filter(c => c.type === type);
const catByName = (name, type) => { const l = ensureCats(); return l.find(c => c.name === name && (!type || c.type === type)) || l.find(c => c.name === name) || { name, icon: '📄', color: '#8e8e93' }; };
function emojiPicker(sel) {
  return `<div class="lbl">Иконка</div><input class="emoin" name="icon" value="${esc(sel)}" maxlength="8">
    <div class="emogrid">${EMOJIS.map(e => `<button type="button" class="emo" data-act="pickEmoji" data-e="${e}">${e}</button>`).join('')}</div>`;
}
const colorPicker = sel => `<div class="lbl">Цвет</div><div class="swatches">${CAT_COLORS.map(c => `<label class="sw"><input type="radio" name="color" value="${c}" ${c === sel ? 'checked' : ''}><span style="background:${c}"></span></label>`).join('')}</div>`;

/* ---------- состояние интерфейса ---------- */
const state = {
  tab: 'budget', txLimit: 30, medDate: today(), medCal: false, calMonth: today().slice(0, 7),
  diaryDate: today(), diaryRange: 'week', bMonth: today().slice(0, 7), fAcc: null, fCat: null, tFilter: 'today', tSection: 'all', sportTab: 'plan', sportMode: 'day', sportDate: today(), sportMonth: today().slice(0, 7)
};
const TABS = [['budget', 'Бюджет', 'wallet'], ['rates', 'Курсы', 'trend'], ['meds', 'Лекарства', 'pill'], ['diary', 'Дневник', 'smile'], ['sport', 'Спорт', 'dumb'], ['tasks', 'Дела', 'tasks']];
const VIEWS = {}, ACT = {};
const head = (title, sub) => `<div class="head"><div><h1>${title}</h1>${sub ? `<p>${sub}</p>` : ''}</div><button class="sync ${SYNC.ok === false ? 'err' : ''}" id="sync" data-act="diag">${syncLabel()}</button></div>`;
function render() {
  document.body.dataset.tab = state.tab;
  $('#nav').innerHTML = TABS.map(([k, l, i], n) => `<button class="${state.tab === k ? 'on' : ''}" data-act="tab" data-k="${k}">${tile(i, GR[n], 32)}<span>${l}</span></button>`).join('');
  $('#view').innerHTML = VIEWS[state.tab]();
  if (typeof AFTER_RENDER === 'function') AFTER_RENDER();
}
function applyTheme() {
  const dark = tg && tg.colorScheme ? tg.colorScheme === 'dark' : window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches;
  document.documentElement.classList.toggle('dark', !!dark);
  document.body.classList.toggle('dark', !!dark);
  try { if (tg) { tg.setHeaderColor && tg.setHeaderColor(dark ? '#000000' : '#f2f2f7'); tg.setBackgroundColor && tg.setBackgroundColor(dark ? '#000000' : '#f2f2f7'); } } catch (e) {}
}
document.addEventListener('click', e => {
  const t = e.target.closest('[data-act]'); if (!t) return;
  const h = ACT[t.dataset.act]; if (h) h(t, e);
});
ACT.closeSheet = () => closeTop();
ACT.diag = () => openSheet(diagHtml());
ACT.diagTest = () => diagTest();
ACT.pickEmoji = t => { const f = t.closest('form'); if (f && f.elements.icon) f.elements.icon.value = t.dataset.e; };
ACT.tab = t => { state.tab = t.dataset.k; render(); window.scrollTo(0, 0); hap(); };
ACT.nav = t => { state[t.dataset.k] = addDays(state[t.dataset.k], +t.dataset.n); render(); };
ACT.navm = t => { state[t.dataset.k] = shiftMonth(state[t.dataset.k], +t.dataset.n); render(); };
ACT.goto = t => { const k = t.dataset.k; state[k] = /Month/i.test(k) ? today().slice(0, 7) : today(); render(); };
ACT.set = t => { state[t.dataset.k] = t.dataset.v === 'true' ? true : t.dataset.v === 'false' ? false : t.dataset.v; render(); };
const dateNav = (key, title, step) => `<div class="nav"><button class="arr" data-act="nav" data-k="${key}" data-n="-${step || 1}">${icon('left', 18)}</button><b data-act="goto" data-k="${key}">${title}</b><button class="arr" data-act="nav" data-k="${key}" data-n="${step || 1}">${icon('right', 18)}</button></div>`;
const monthNav = (key, title) => `<div class="nav"><button class="arr" data-act="navm" data-k="${key}" data-n="-1">${icon('left', 18)}</button><b data-act="goto" data-k="${key}">${title}</b><button class="arr" data-act="navm" data-k="${key}" data-n="1">${icon('right', 18)}</button></div>`;
const seg = (key, opts, cur) => `<div class="seg">${opts.map(([v, l]) => `<button class="${cur === v ? 'on' : ''}" data-act="set" data-k="${key}" data-v="${v}">${l}</button>`).join('')}</div>`;
