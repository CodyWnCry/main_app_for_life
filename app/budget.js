'use strict';
/* ======================= БЮДЖЕТ ======================= */
const allCats = () => new Set(ensureCats().map(c => c.name));

function balances() {
  const b = {};
  list('account').forEach(a => b[a.id] = Number(a.initial) || 0);
  list('tx').forEach(t => {
    if (t.type === 'exchange') {
      if (b[t.accountId] !== undefined) b[t.accountId] -= t.accountAmount;
      if (b[t.toAccountId] !== undefined) b[t.toAccountId] += t.toAmount;
    } else if (b[t.accountId] !== undefined) b[t.accountId] += (t.type === 'income' ? 1 : -1) * t.accountAmount;
  });
  return b;
}
// Рыночный курс фиксируется в операции в момент добавления и при редактировании не меняется
// (если валюты операции те же). Пересчитывается только при смене валютной пары.
const lockedMarket = (old, cur, unit) => old && old.rt && old.rt.cur === cur && old.rt.per === unit && old.rt.market ? old.rt : null;
function mkRt(cur, unit, actual, old) {
  const lk = lockedMarket(old, cur, unit);
  if (lk) return { cur, per: unit, actual, market: lk.market, marketAt: lk.marketAt || old.ts };
  return { cur, per: unit, actual, market: rate(unit, cur), marketAt: rates ? rates.ts : null };
}
const fixedNote = (old, cur, unit) => { const lk = lockedMarket(old, cur, unit); if (!lk) return ''; const d = new Date(lk.marketAt || old.ts); return `<br><small>Рыночный курс зафиксирован ${d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })} в ${d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}</small>`; };
// Цвет потери на курсе: до 5% — зелёный, 5–7% — жёлтый, от 7% — красный
const lossCls = l => l == null ? '' : l < 5 ? 'pos' : l < 7 ? 'warn' : 'neg';
function rateLine(cur, unit, actual, market, income) {
  const d = market ? (actual / market - 1) * 100 : null;
  const loss = d == null ? null : income ? -d : d; // >0 — потеря, <0 — выгода
  return `<b>Ваш курс:</b> 1 ${unit} = ${rfmt(actual)} ${sym(cur)}` + (market ? ` · рынок ${rfmt(market)} · <span class="${lossCls(loss)}">${d > 0 ? '+' : ''}${nf(d, 2)}%</span>` : '');
}
// Потеря на курсе по одной операции: сколько отдали/получили против рыночного курса (в валюте счёта)
function txLoss(t) {
  const r = t.rt; if (!r || !r.market || !r.actual || !t.accountAmount) return null;
  const units = t.accountAmount / r.actual, fair = units * r.market;
  return { cur: r.cur, fair, loss: t.type === 'income' ? fair - t.accountAmount : t.accountAmount - fair };
}
function lossStats(filter, base) {
  let loss = 0, fair = 0, n = 0;
  list('tx').forEach(t => {
    if (!filter(t)) return; const x = txLoss(t); if (!x) return;
    const l = convert(x.loss, x.cur, base), f = convert(x.fair, x.cur, base); if (l == null || f == null) return;
    loss += l; fair += f; n++;
  });
  return { loss, fair, n, pct: fair ? loss / fair * 100 : null };
}
function lossCard(base) {
  const byAcc = t => !state.fAcc || t.accountId === state.fAcc || t.toAccountId === state.fAcc;
  const m = lossStats(t => byAcc(t) && t.date.slice(0, 7) === state.bMonth, base), all = lossStats(byAcc, base);
  if (!all.n) return '';
  const box = (title, x) => `<div><small>${title}</small>${x.n ? `<b class="${lossCls(x.pct)}">${x.pct > 0 ? '−' : '+'}${nf(Math.abs(x.pct), 2)}%</b><small>${x.loss > 0 ? 'потеряно' : 'выгода'} ≈ ${nf(Math.abs(x.loss), 0)} ${sym(base)} · ${x.n} опер.</small>` : '<b>—</b><small>нет операций</small>'}</div>`;
  return `<div class="card"><h2>Потери на курсе${state.fAcc ? ' · ' + esc(db.account[state.fAcc].name) : ''}</h2>
    <div class="stat" style="margin-top:0">${box(monthTitle(state.bMonth), m)}${box('За всё время', all)}</div>
    <small style="display:block;margin-top:8px">Сколько вы теряете, когда обмениваете или платите в другой валюте по курсу хуже рыночного. Считаются все операции с разными валютами.</small></div>`;
}

VIEWS.budget = function () {
  const accs = list('account'), bal = balances(), base = S().base;
  if (state.fAcc && !db.account[state.fAcc]) state.fAcc = null;
  let total = 0, inc = 0, exp = 0;
  accs.forEach(a => { const c = convert(bal[a.id], a.currency, base); if (c != null) total += c; });
  const m = today().slice(0, 7);
  list('tx').forEach(t => {
    if (t.date.slice(0, 7) !== m || t.type === 'exchange') return;
    const a = db.account[t.accountId]; const v = a ? convert(t.accountAmount, a.currency, base) : null;
    if (v == null) return; if (t.type === 'income') inc += v; else exp += v;
  });
  const hero = `<div class="hero"><small>Всего на счетах</small><div class="big">${money(total, base)}</div>
    <div class="chips">${['RUB', 'BYN', 'THB', 'USD', 'USDT'].map(c => `<button class="chip ${c === base ? 'on' : ''}" data-act="base" data-c="${c}">${c}</button>`).join('')}</div>
    <div class="hero-row"><div><small>Доход за месяц</small><b>+${money(inc, base)}</b></div><div><small>Расход за месяц</small><b>−${money(exp, base)}</b></div></div></div>`;
  const accHtml = `<div class="accs">${accs.map(a => {
    const g = GR[a.grad || 0], b = bal[a.id], inb = a.currency !== base ? convert(b, a.currency, base) : null;
    return `<div class="acc ${state.fAcc === a.id ? 'sel' : ''}" style="--c1:${g[0]};--c2:${g[1]}" data-act="filtAcc" data-id="${a.id}">
      <div class="acc-top"><span class="acc-name">${esc(a.name)}</span><button class="acc-edit" data-act="editAcc" data-id="${a.id}">${icon('edit', 14)}</button></div>
      <small>${(CUR[a.currency] || {}).flag || ''} ${a.currency}</small><div class="acc-bal">${money(b, a.currency)}</div>${inb != null ? `<small>≈ ${money(inb, base)}</small>` : ''}</div>`;
  }).join('')}<div class="acc add" data-act="addAcc">${icon('plus', 26)}</div></div>`;
  let txs = list('tx').sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : (b.ts || 0) - (a.ts || 0)));
  if (state.fAcc) txs = txs.filter(t => t.accountId === state.fAcc || t.toAccountId === state.fAcc);
  if (state.fCat) txs = txs.filter(t => t.category === state.fCat);
  const rows = txs.slice(0, state.txLimit).map(txRow).join('');
  const more = txs.length > state.txLimit ? `<button class="btn ghost" data-act="moreTx">Показать ещё</button>` : '';
  const filt = (state.fAcc || state.fCat) ? `<div class="chips2">${state.fAcc ? `<button class="fchip" data-act="clearFilt" data-k="fAcc">${esc(db.account[state.fAcc].name)} ✕</button>` : ''}${state.fCat ? `<button class="fchip" data-act="clearFilt" data-k="fCat">${esc(state.fCat)} ✕</button>` : ''}</div>` : '';
  return head('Бюджет', fmtDate(today())) + hero + accHtml + lossCard(base) + donutCard(base) +
    `<div class="card"><div class="card-h"><h2>Операции${state.fAcc ? ' · ' + esc(db.account[state.fAcc].name) : ''}</h2><button class="btn small ghost" data-act="catManager">Категории</button></div>${filt}${rows || '<div class="empty">Операций нет.<br>Нажмите + или 🎤</div>'}${more}</div>` +
    `<button class="fab mic" data-act="micFab">${icon('mic', 22)}</button><button class="fab" data-act="addTx">${icon('plus', 26)}</button>`;
};
function donutCard(base) {
  const ym = state.bMonth, by = {}; let total = 0;
  list('tx').forEach(t => {
    if (t.type !== 'expense' || t.date.slice(0, 7) !== ym) return;
    if (state.fAcc && t.accountId !== state.fAcc) return;
    const a = db.account[t.accountId], v = a ? convert(t.accountAmount, a.currency, base) : null; if (v == null) return;
    const k = t.category || 'Другое'; by[k] = (by[k] || 0) + v; total += v;
  });
  const items = Object.entries(by).sort((a, b) => b[1] - a[1]);
  let body = '<div class="empty">В этом месяце расходов нет</div>';
  if (items.length) {
    const C = 2 * Math.PI * 44; let off = 0, segs = '';
    items.forEach(([k, v]) => {
      const len = v / total * C, gap = items.length > 1 ? 2 : 0, dash = Math.max(0.5, len - gap);
      segs += `<circle cx="60" cy="60" r="44" fill="none" stroke="${catByName(k, 'expense').color}" stroke-width="16" stroke-dasharray="${dash.toFixed(2)} ${(C - dash).toFixed(2)}" stroke-dashoffset="${(-off).toFixed(2)}" transform="rotate(-90 60 60)"/>`;
      off += len;
    });
    body = `<div class="donut"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="44" fill="none" stroke="var(--input)" stroke-width="16"/>${segs}</svg>
      <div class="donut-c"><small>Расходы</small><b>${nf(total, 0)} ${sym(base)}</b></div></div>
      ${items.map(([k, v]) => { const c = catByName(k, 'expense'); return `<div class="row ${state.fCat === k ? 'selrow' : ''}" data-act="filtCat" data-c="${esc(k)}">${etile(c.icon, c.color, 34)}<div class="grow"><b>${esc(k)}</b><small>${nf(v / total * 100, 0)}%</small></div><div class="amt">${nf(v, 0)} ${sym(base)}</div></div>`; }).join('')}`;
  }
  return `<div class="card"><h2>Расходы по категориям${state.fAcc ? ' · ' + esc(db.account[state.fAcc].name) : ''}</h2>${monthNav('bMonth', monthTitle(ym))}${body}</div>`;
}
function txRow(t) {
  const a = db.account[t.accountId] || { name: '(удалённый счёт)', currency: t.opCurrency || '' };
  let main, subAmt = '', cls = '', tl;
  if (t.type === 'exchange') {
    const b = db.account[t.toAccountId] || { name: '?', currency: '' };
    main = `${money(t.accountAmount, a.currency)} → ${money(t.toAmount, b.currency)}`; tl = tile('swap', GR[1], 38);
  } else {
    const s = t.type === 'income' ? '+' : '−'; cls = t.type === 'income' ? 'pos' : '';
    main = `${s}${money(t.opAmount, t.opCurrency)}`;
    if (t.opCurrency !== a.currency) subAmt = `<small>${s}${money(t.accountAmount, a.currency)}</small>`;
    const c = catByName(t.category, t.type); tl = etile(c.icon, c.color, 38);
  }
  const rt = t.rt ? `<div class="rt">${rateLine(t.rt.cur, t.rt.per, t.rt.actual, t.rt.market, t.type === 'income')}</div>` : '';
  return `<div class="row" data-act="editTx" data-id="${t.id}">${tl}<div class="grow"><b>${esc(t.category || 'Обмен')}${t.note ? ' · ' + esc(t.note) : ''}</b><small>${fmtShort(t.date)} · ${esc(a.name)}</small>${rt}</div><div class="amt ${cls}">${main}${subAmt}</div></div>`;
}
ACT.base = t => { S().base = t.dataset.c; saveS(); render(); };
ACT.moreTx = () => { state.txLimit += 40; render(); };
ACT.addAcc = () => accForm();
ACT.editAcc = t => accForm(t.dataset.id);
ACT.filtAcc = t => { state.fAcc = state.fAcc === t.dataset.id ? null : t.dataset.id; render(); };
ACT.filtCat = t => { state.fCat = state.fCat === t.dataset.c ? null : t.dataset.c; render(); };
ACT.clearFilt = t => { state[t.dataset.k] = null; render(); };
ACT.addTx = () => txForm();
ACT.editTx = t => txForm(t.dataset.id);
ACT.delAcc = async t => { if (await ask('Удалить счёт? Операции останутся в истории.')) { del('account', t.dataset.id); state.fAcc = null; closeSheet(); render(); } };
ACT.delTx = async t => { if (await ask('Удалить операцию?')) { del('tx', t.dataset.id); closeSheet(); render(); } };
ACT.micFab = () => { txForm(); setTimeout(() => ACT.rec(), 50); };

/* ---------- категории: менеджер и редактор ---------- */
function catEditor(id, type, done) {
  const c = id ? ensureCats().find(x => x.id === id) : { name: '', icon: '📌', color: CAT_COLORS[5], type };
  openSheet(`<h3>${id ? 'Категория' : 'Новая категория'} · ${c.type === 'income' ? 'доход' : 'расход'}</h3><form id="cf">
    <label>Название<input name="name" required value="${esc(c.name)}" placeholder="Например: Подписки"></label>
    ${emojiPicker(c.icon)}${colorPicker(c.color)}
    <button class="btn" type="submit">Сохранить</button>${id ? `<button type="button" class="btn danger" id="cdel">Удалить категорию</button>` : ''}</form>`, el => {
    el.querySelector('#cf').onsubmit = ev => {
      ev.preventDefault(); const f = ev.target.elements, name = f.name.value.trim(); if (!name) return;
      const s = S(); ensureCats();
      let cat = id ? s.cats.find(x => x.id === id) : null; const oldName = cat && cat.name;
      if (!cat) { cat = { id: uid(), type: c.type }; s.cats.push(cat); }
      Object.assign(cat, { name, icon: f.icon.value.trim() || '📌', color: (ev.target.querySelector('[name=color]:checked') || {}).value || CAT_COLORS[5] });
      saveS();
      if (oldName && oldName !== name) { const ch = list('tx').filter(t => t.category === oldName && t.type === c.type).map(t => Object.assign({}, t, { category: name })); if (ch.length) putMany('tx', ch); }
      closeTop(); done && done(cat); render();
    };
    const d = el.querySelector('#cdel');
    if (d) d.onclick = async () => { if (await ask('Удалить категорию? Старые операции сохранятся.')) { S().cats = S().cats.filter(x => x.id !== id); saveS(); closeTop(); done && done(null); render(); } };
  }, { stack: true });
}
function catManager() {
  const row = c => `<div class="row" data-act="editCatM" data-id="${c.id}">${etile(c.icon, c.color, 36)}<div class="grow"><b>${esc(c.name)}</b></div>${icon('edit', 16)}</div>`;
  const el = openSheet(`<h3>Категории</h3><div class="card"><h2>Расходы</h2>${catsOf('expense').map(row).join('')}<button class="btn small ghost" data-act="newCatM" data-type="expense" style="margin-top:10px">${icon('plus', 16)} Новая</button></div>
    <div class="card"><h2>Доходы</h2>${catsOf('income').map(row).join('')}<button class="btn small ghost" data-act="newCatM" data-type="income" style="margin-top:10px">${icon('plus', 16)} Новая</button></div>
    <button class="btn" data-act="closeSheet">Готово</button>`, null, { stack: true });
}
const reopenMgr = () => { closeTop(); catManager(); if (FORM && FORM.refreshCats) FORM.refreshCats(); };
ACT.catManager = () => catManager();
ACT.editCatM = t => catEditor(t.dataset.id, null, () => reopenMgr());
ACT.newCatM = t => catEditor(null, t.dataset.type, () => reopenMgr());

function accForm(id) {
  const a = id ? db.account[id] : { name: '', currency: 'THB', initial: 0, grad: 0 };
  openSheet(`<h3>${id ? 'Счёт' : 'Новый счёт'}</h3><form id="accf">
    <label>Название<input name="name" required value="${esc(a.name)}" placeholder="Например: Kasikorn, Тинькофф, Наличные"></label>
    <label>Валюта счёта<select name="currency">${curOpts(a.currency)}</select></label>
    <label>Начальный баланс<input name="initial" inputmode="decimal" value="${a.initial || ''}" placeholder="0"></label>
    <div class="lbl">Цвет карточки</div><div class="swatches">${GR.map((g, i) => `<label class="sw"><input type="radio" name="grad" value="${i}" ${i === (a.grad || 0) ? 'checked' : ''}><span style="background:linear-gradient(135deg,${g[0]},${g[1]})"></span></label>`).join('')}</div>
    <button class="btn" type="submit">Сохранить</button>
    ${id ? `<button type="button" class="btn danger" data-act="delAcc" data-id="${id}">Удалить счёт</button>` : ''}</form>`, el => {
    el.querySelector('#accf').onsubmit = ev => {
      ev.preventDefault(); const f = new FormData(ev.target);
      put('account', { id: id || uid(), name: String(f.get('name')).trim(), currency: f.get('currency'), initial: num(f.get('initial')) || 0, grad: +f.get('grad') });
      closeSheet(); render();
    };
  });
}

function txForm(id) {
  const accs = list('account');
  if (!accs.length) { toast('Сначала добавьте счёт'); return accForm(); }
  const old = id ? db.tx[id] : null;
  let type = old ? old.type : 'expense', curTouched = !!old;
  const accOpts = sel => accs.map(a => `<option value="${a.id}" ${a.id === sel ? 'selected' : ''}>${esc(a.name)} · ${a.currency}</option>`).join('');
  const toDef = old && old.toAccountId ? old.toAccountId : (accs[1] || accs[0]).id;
  const val = {
    date: old ? old.date : today(), cat: old && old.type !== 'exchange' ? old.category : '', acc: old ? old.accountId : accs[0].id,
    amt: old ? (old.type === 'exchange' ? old.accountAmount : old.opAmount) : '', cur: old && old.opCurrency ? old.opCurrency : accs[0].currency,
    accamt: old && old.type !== 'exchange' && old.opCurrency !== (db.account[old.accountId] || {}).currency ? old.accountAmount : '',
    toamt: old && old.type === 'exchange' ? old.toAmount : '', note: old ? old.note || '' : ''
  };
  openSheet(`<h3>${id ? 'Операция' : 'Новая операция'}</h3>
    <div class="voice"><button type="button" id="recbtn" data-act="rec">${icon('mic', 18)}<span id="reclbl">Сказать</span></button>
      <input id="vtext" placeholder="или фразой: купил 100$ за 9000₽ с рублёвого"><button type="button" class="btn small" data-act="parse">Разобрать</button></div>
    <div class="seg" id="tseg"><button type="button" data-t="expense">Расход</button><button type="button" data-t="income">Доход</button><button type="button" data-t="exchange">Обмен</button></div>
    <form id="txf">
      <label>Дата<input id="f-date" type="date" value="${val.date}"></label>
      <div class="r-cat"><div class="lbl">Категория</div><div class="chips2" id="catgrid"></div><input type="hidden" id="f-cat" value="${esc(val.cat)}"></div>
      <label id="l-acc">Счёт<select id="f-acc">${accOpts(val.acc)}</select></label>
      <div class="two"><label><span id="l-amt">Сумма</span><input id="f-amt" inputmode="decimal" value="${val.amt}" placeholder="0"></label>
        <label class="r-cur">Валюта<select id="f-cur">${curOpts(val.cur)}</select></label></div>
      <label class="r-accamt"><span id="l-accamt"></span><input id="f-accamt" inputmode="decimal" value="${val.accamt}" placeholder="если пусто — по рыночному курсу"></label>
      <div class="r-ex"><label>На счёт<select id="f-to">${accOpts(toDef)}</select></label>
        <label><span id="l-toamt">Получено</span><input id="f-toamt" inputmode="decimal" value="${val.toamt}" placeholder="0"></label></div>
      <label>Заметка<input id="f-note" value="${esc(val.note)}" placeholder="необязательно"></label>
      <div class="info" id="f-info"></div>
      <button class="btn" type="submit">Сохранить</button>
      ${id ? `<button type="button" class="btn danger" data-act="delTx" data-id="${id}">Удалить операцию</button>` : ''}</form>`, el => {
    const F = k => el.querySelector('#' + k);
    function renderCats() {
      const ct = type === 'income' ? 'income' : 'expense', cs = catsOf(ct), box = F('catgrid');
      if (type !== 'exchange' && F('f-cat').value && !cs.some(c => c.name === F('f-cat').value) && old && old.type === type) { /* старая категория вне списка — оставляем */ }
      else if (!cs.some(c => c.name === F('f-cat').value)) F('f-cat').value = '';
      box.innerHTML = cs.map(c => `<button type="button" class="catchip ${F('f-cat').value === c.name ? 'on' : ''}" data-c="${esc(c.name)}">${esc(c.icon)} ${esc(c.name)}</button>`).join('') + `<button type="button" class="catchip" data-new="1">＋ Новая</button><button type="button" class="catchip" data-mg="1">${icon('edit', 12)} Править</button>`;
      box.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { F('f-cat').value = b.dataset.c; renderCats(); });
      box.querySelector('[data-new]').onclick = () => catEditor(null, ct, c => { if (c) F('f-cat').value = c.name; renderCats(); });
      box.querySelector('[data-mg]').onclick = () => catManager();
    }
    function sync() {
      const acc = db.account[F('f-acc').value], ex = type === 'exchange', to = db.account[F('f-to').value];
      el.querySelectorAll('#tseg [data-t]').forEach(b => b.classList.toggle('on', b.dataset.t === type));
      el.querySelector('.r-cat').hidden = ex; el.querySelector('.r-cur').hidden = ex; el.querySelector('.r-ex').hidden = !ex;
      F('l-acc').firstChild.textContent = type === 'income' ? 'На счёт' : 'Со счёта';
      F('l-amt').textContent = ex ? `Списано (${acc.currency})` : 'Сумма операции';
      F('l-toamt').textContent = `Получено (${to ? to.currency : ''})`;
      const diff = !ex && F('f-cur').value !== acc.currency;
      el.querySelector('.r-accamt').hidden = !diff;
      F('l-accamt').textContent = `Фактически ${type === 'income' ? 'зачислено' : 'списано'}, ${acc.currency}`;
      renderCats();
      info();
    }
    function info() {
      const acc = db.account[F('f-acc').value], a = num(F('f-amt').value); let h = '';
      if (type === 'exchange') {
        const to = db.account[F('f-to').value], b = num(F('f-toamt').value);
        if (acc && to && acc.currency !== to.currency) {
          const lk = lockedMarket(old, acc.currency, to.currency), mk = lk ? lk.market : rate(to.currency, acc.currency);
          if (a && b) h = rateLine(acc.currency, to.currency, a / b, mk, false);
          else if (mk) h = `Рыночный курс: 1 ${to.currency} = ${rfmt(mk)} ${acc.currency}`;
          if (h) h += fixedNote(old, acc.currency, to.currency);
        }
      } else {
        const cur = F('f-cur').value;
        if (acc && cur !== acc.currency) {
          const lk = lockedMarket(old, acc.currency, cur), mk = lk ? lk.market : rate(cur, acc.currency), b = num(F('f-accamt').value);
          if (a && b) h = rateLine(acc.currency, cur, b / a, mk, type === 'income');
          else if (mk) h = `Рыночный курс: 1 ${cur} = ${rfmt(mk)} ${acc.currency}` + (a ? ` · по рынку ≈ ${nf(a * mk)} ${sym(acc.currency)}` : '');
          if (h) h += fixedNote(old, acc.currency, cur);
        }
      }
      F('f-info').innerHTML = h;
    }
    el.querySelectorAll('#tseg [data-t]').forEach(b => b.onclick = () => { type = b.dataset.t; sync(); });
    F('f-acc').onchange = () => { if (!curTouched) F('f-cur').value = db.account[F('f-acc').value].currency; sync(); };
    F('f-cur').onchange = () => { curTouched = true; sync(); };
    ['f-amt', 'f-accamt', 'f-toamt'].forEach(k => F(k).oninput = info);
    F('f-to').onchange = sync;
    if (!old) F('f-cur').value = db.account[F('f-acc').value].currency;
    sync();
    FORM = {
      refreshCats() { renderCats(); },
      apply(p) {
        if (!p) return;
        if (['expense', 'income', 'exchange'].includes(p.type)) type = p.type;
        const a1 = findAcc(p.account), a2 = findAcc(p.to_account);
        if (a1) F('f-acc').value = a1.id;
        if (a2) F('f-to').value = a2.id;
        if (p.date && /^\d{4}-\d{2}-\d{2}$/.test(p.date)) F('f-date').value = p.date;
        if (type === 'exchange') {
          if (p.account_amount != null) F('f-amt').value = p.account_amount; else if (p.amount != null && !p.account_amount) F('f-amt').value = p.amount;
          if (p.to_amount != null) F('f-toamt').value = p.to_amount;
        } else {
          if (p.amount != null) F('f-amt').value = p.amount;
          if (p.currency && CUR[p.currency]) { F('f-cur').value = p.currency; curTouched = true; }
          if (p.account_amount != null) F('f-accamt').value = p.account_amount;
          if (p.category) { const cc = catsOf(type === 'income' ? 'income' : 'expense').find(c => c.name.toLowerCase() === String(p.category).toLowerCase()); let nm = cc ? cc.name : String(p.category).trim();
          if (!cc && nm) { S().cats.push({ id: uid(), name: nm, icon: '📌', color: CAT_COLORS[5], type: type === 'income' ? 'income' : 'expense' }); saveS(); }
          F('f-cat').value = nm; }
        }
        if (p.note) F('f-note').value = p.note;
        sync();
      }
    };
    el.querySelector('#txf').onsubmit = async ev => {
      ev.preventDefault();
      const acc = db.account[F('f-acc').value], a = num(F('f-amt').value);
      const pairCur = type === 'exchange' ? (db.account[F('f-to').value] || {}).currency : F('f-cur').value;
      if (pairCur && pairCur !== acc.currency && !lockedMarket(old, acc.currency, pairCur) && rate(pairCur, acc.currency) == null) {
        toast('Загружаю курс…'); await fetchRates(true);
        if (rate(pairCur, acc.currency) == null) toast('Курс не загрузился — операция сохранится без рыночного курса');
      }
      if (!a || a <= 0) return toast('Введите сумму');
      const t = { id: id || uid(), ts: old ? old.ts : Date.now(), type, date: F('f-date').value || today(), note: F('f-note').value.trim(), accountId: acc.id };
      if (type === 'exchange') {
        const to = db.account[F('f-to').value], b = num(F('f-toamt').value);
        if (!b || b <= 0 || to.id === acc.id) return toast('Проверьте счета и суммы');
        Object.assign(t, { accountAmount: a, toAccountId: to.id, toAmount: b, category: 'Обмен' });
        if (acc.currency !== to.currency) t.rt = mkRt(acc.currency, to.currency, a / b, old);
      } else {
        const cur = F('f-cur').value;
        Object.assign(t, { category: F('f-cat').value.trim() || 'Другое', opCurrency: cur, opAmount: a });
        if (cur === acc.currency) t.accountAmount = a;
        else {
          let b = num(F('f-accamt').value);
          if (!b) { const mk = rate(cur, acc.currency); if (!mk) return toast('Введите фактическую сумму'); b = a * mk; }
          t.accountAmount = b; t.rt = mkRt(acc.currency, cur, b / a, old);
        }
      }
      put('tx', t); closeSheet(); render(); hap();
    };
  });
}
const findAcc = n => {
  if (!n) return null; n = String(n).toLowerCase(); const l = list('account');
  return l.find(a => a.name.toLowerCase() === n) || l.find(a => a.name.toLowerCase().includes(n) || n.includes(a.name.toLowerCase())) || null;
};

/* ---------- голос ---------- */
let REC = null;
const recUI = on => { const b = $('#recbtn'); if (!b) return; b.classList.toggle('rec', on); const l = $('#reclbl'); if (l) l.textContent = on ? 'Стоп' : 'Сказать'; };
async function blobToWav(blob) {
  const buf = await blob.arrayBuffer();
  const ac = new (window.AudioContext || window.webkitAudioContext)();
  const audio = await new Promise((res, rej) => ac.decodeAudioData(buf, res, rej));
  const off = new OfflineAudioContext(1, Math.max(1, Math.ceil(audio.duration * 16000)), 16000);
  const src = off.createBufferSource(); src.buffer = audio; src.connect(off.destination); src.start();
  const pcm = (await off.startRendering()).getChannelData(0);
  const ab = new ArrayBuffer(44 + pcm.length * 2), v = new DataView(ab);
  const w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); v.setUint32(4, 36 + pcm.length * 2, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, 16000, true); v.setUint32(28, 32000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, pcm.length * 2, true);
  for (let i = 0; i < pcm.length; i++) { const s = Math.max(-1, Math.min(1, pcm[i])); v.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true); }
  try { ac.close(); } catch (e) {}
  return ab;
}
const b64 = ab => { const u = new Uint8Array(ab); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
async function runVoice(payload) {
  if (!REMOTE) return toast('Голос заработает после подключения облака (см. SETUP.md)');
  const btn = $('#recbtn'); if (btn) btn.style.opacity = .5;
  toast('Разбираю…');
  try {
    const mode = FORM && FORM.mode === 'task' ? 'task' : 'tx';
    const ctx = mode === 'task'
      ? { today: today(), weekday: parse(today()).toLocaleDateString('ru-RU', { weekday: 'long' }), sections: sections().map(s => s.name) }
      : { today: today(), accounts: list('account').map(a => ({ name: a.name, currency: a.currency })), categories: [...allCats()] };
    const p = await api('voice', Object.assign({}, payload, { mode, context: ctx }));
    if (FORM) FORM.apply(p);
    toast(p.transcript ? '«' + p.transcript + '» — проверьте поля' : 'Готово — проверьте поля');
  } catch (e) { toast('Ошибка: ' + e.message); }
  if (btn) btn.style.opacity = 1;
}
ACT.parse = () => { const el = $('#vtext'); const text = el && el.value.trim(); if (!text) return toast(FORM && FORM.mode === 'task' ? 'Напишите или наговорите задачу' : 'Напишите или наговорите операцию'); runVoice({ text }); };
ACT.rec = async () => {
  if (REC) { try { REC.mr.stop(); } catch (e) {} return; }
  if (!navigator.mediaDevices || !window.MediaRecorder) return toast('Микрофон недоступен. Продиктуйте через микрофон клавиатуры в поле и нажмите «Разобрать»');
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const mr = new MediaRecorder(stream), chunks = [];
    mr.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
    mr.onstop = async () => {
      stream.getTracks().forEach(t => t.stop()); REC = null; recUI(false);
      try { const wav = await blobToWav(new Blob(chunks, { type: mr.mimeType || 'audio/webm' })); await runVoice({ audio: b64(wav), mime: 'audio/wav' }); }
      catch (e) { toast('Не удалось обработать запись: ' + e.message); }
    };
    REC = { mr }; mr.start(); recUI(true);
    setTimeout(() => { if (REC && REC.mr === mr && mr.state === 'recording') mr.stop(); }, 30000);
  } catch (e) { toast('Нет доступа к микрофону. Продиктуйте через клавиатуру телефона и нажмите «Разобрать»'); }
};

/* ======================= КУРСЫ ======================= */
function srcLine() {
  if (!rates || !rates.sources) return 'Источник: ExchangeRate-API и CoinGecko.';
  const by = {}; Object.keys(CUR).forEach(c => { const s = rateSrc(c); if (s && s !== 'base') (by[s] = by[s] || []).push(c); });
  const parts = Object.entries(by).map(([s, cs]) => `${SRC_NAMES[s] || s}: ${cs.join(', ')}`);
  const er = by['er-api'] ? ' <a href="https://www.exchangerate-api.com" target="_blank" style="color:inherit">Rates By Exchange Rate API</a>.' : '';
  return 'Источники — ' + parts.join(' · ') + '.' + er + (by['er-api'] && by.google ? ' ExchangeRate-API — запасной источник, обновляется раз в сутки.' : '');
}
VIEWS.rates = function () {
  const pairs = S().pairs;
  const upd = rates ? new Date(rates.ts).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }) : '—';
  const cards = pairs.map(([a, b], i) => {
    const r = rate(a, b), pr = prevRate(a, b), chg = r && pr ? (r / pr - 1) * 100 : null;
    return `<div class="row"><div class="grow"><b>${CUR[a].flag} ${a} → ${CUR[b].flag} ${b}</b><small>1 ${b} = ${rfmt(r ? 1 / r : null)} ${sym(a)}</small></div>
      <div class="amt"><span class="rate-v">${rfmt(r)}</span> ${sym(b)}${chg != null && Math.abs(chg) >= 0.005 ? `<small class="${chg >= 0 ? 'pos' : 'neg'}">${chg > 0 ? '+' : ''}${nf(chg, 2)}%</small>` : ''}</div>
      <button data-act="delPair" data-i="${i}" style="color:var(--tx2);padding:6px">${icon('x', 16)}</button></div>`;
  }).join('');
  return head('Курсы', `Обновлено в ${upd} · каждые 15 минут`) +
    `<div class="card"><h2>Пары</h2>${cards || '<div class="empty">Добавьте пару</div>'}
      <div class="two"><button class="btn small ghost" data-act="addPair" style="margin-top:10px">${icon('plus', 16)} Пара</button><button class="btn small" data-act="refreshRates" style="margin-top:10px">${icon('refresh', 16)} Обновить</button></div></div>
     <div class="card"><h2>Конвертер</h2><div class="two"><input id="cv-a" inputmode="decimal" placeholder="Сумма" value="100" oninput="conv()"><select id="cv-f" onchange="conv()">${curOpts('USD')}</select></div>
      <div class="two" style="margin-top:8px"><div class="rate-v" id="cv-r" style="align-self:center">—</div><select id="cv-t" onchange="conv()">${curOpts('THB')}</select></div></div>
     <p class="sub" style="padding:0 6px">${srcLine()} Это рыночные курсы, не курсы банков и обменников.</p>`;
};
window.conv = () => {
  const a = num($('#cv-a').value), f = $('#cv-f').value, t = $('#cv-t').value, r = rate(f, t);
  $('#cv-r').textContent = a != null && r != null ? `${nf(a * r, 4)} ${sym(t)}` : '—';
};
const AFTER_RENDER = () => { if (state.tab === 'rates' && $('#cv-a')) window.conv(); };
ACT.refreshRates = async () => { toast('Обновляю…'); if (await fetchRates(true)) { toast('Курсы обновлены'); render(); AFTER_RENDER(); } };
ACT.delPair = t => { S().pairs.splice(+t.dataset.i, 1); saveS(); render(); AFTER_RENDER(); };
ACT.addPair = () => openSheet(`<h3>Новая пара</h3><form id="pf"><label>Из<select name="a">${curOpts('USD')}</select></label><label>В<select name="b">${curOpts('EUR')}</select></label><button class="btn" type="submit">Добавить</button></form>`, el => {
  el.querySelector('#pf').onsubmit = ev => { ev.preventDefault(); const f = new FormData(ev.target); const a = f.get('a'), b = f.get('b'); if (a === b) return toast('Выберите разные валюты'); S().pairs.push([a, b]); saveS(); closeSheet(); render(); AFTER_RENDER(); };
});
