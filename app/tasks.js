'use strict';
/* ======================= ДЕЛА ======================= */
const PRIO = [['Нет', '#8e8e93'], ['Низкая', '#0a84ff'], ['Средняя', '#ff9f0a'], ['Критично', '#ff453a']];
const INBOX = { id: 'inbox', name: 'Входящие', icon: '📥', color: '#0a84ff' };
const REPEATS = [['none', 'Не повторять'], ['daily', 'Каждый день'], ['weekly', 'Каждую неделю'], ['monthly', 'Каждый месяц']];
const sections = () => [INBOX].concat(list('section').sort((a, b) => (a.ts || 0) - (b.ts || 0)));
const secOf = id => sections().find(s => s.id === id) || INBOX;
const tSec = t => t.sectionId || 'inbox';
function nextDue(t) {
  const base = t.due || today();
  if (t.repeat === 'daily') return addDays(base, 1);
  if (t.repeat === 'weekly') return addDays(base, 7);
  const d = parse(base); d.setMonth(d.getMonth() + 1); return iso(d);
}
const dayGroup = d => !d ? 'Без даты' : d < today() ? 'Просрочено' : d === today() ? 'Сегодня' : d === addDays(today(), 1) ? 'Завтра' : fmtDate(d);
const FILTERS = [['today', 'Сегодня'], ['upcoming', 'Скоро'], ['all', 'Все'], ['done', 'Готово']];
const matchF = (t, f) => f === 'done' ? !!t.done : !t.done && (f === 'all' || (f === 'today' ? t.due && t.due <= today() : t.due && t.due > today()));
const inSec = t => state.tSection === 'all' || tSec(t) === state.tSection;
const cmpTask = (a, b) => (a.due || '9999') < (b.due || '9999') ? -1 : (a.due || '9999') > (b.due || '9999') ? 1 : ((b.prio || 0) - (a.prio || 0)) || ((a.ts || 0) - (b.ts || 0));

VIEWS.tasks = function () {
  const all = list('task').filter(inSec);
  const cnt = f => all.filter(t => matchF(t, f)).length;
  const items = all.filter(t => matchF(t, state.tFilter));
  if (state.tFilter === 'done') items.sort((a, b) => (b.doneAt || 0) - (a.doneAt || 0)); else items.sort(cmpTask);
  const filt = `<div class="seg">${FILTERS.map(([k, l]) => `<button class="${state.tFilter === k ? 'on' : ''}" data-act="set" data-k="tFilter" data-v="${k}">${l}${k !== 'done' && cnt(k) ? ` ${cnt(k)}` : ''}</button>`).join('')}</div>`;
  const secs = `<div class="tchips"><button class="catchip ${state.tSection === 'all' ? 'on' : ''}" data-act="set" data-k="tSection" data-v="all">Все</button>${sections().map(s => `<button class="catchip ${state.tSection === s.id ? 'on' : ''}" data-act="set" data-k="tSection" data-v="${s.id}">${esc(s.icon)} ${esc(s.name)}</button>`).join('')}<button class="catchip" data-act="addSection">＋ Раздел</button>${state.tSection !== 'all' && state.tSection !== 'inbox' ? `<button class="catchip" data-act="editSection" data-id="${state.tSection}">${icon('edit', 12)} Изменить</button>` : ''}</div>`;
  let body = '';
  if (!items.length) body = `<div class="card empty">${state.tFilter === 'done' ? 'Выполненных задач пока нет' : state.tFilter === 'today' ? 'На сегодня задач нет 🎉' : 'Задач нет. Добавьте строкой выше'}</div>`;
  else if (state.tFilter === 'done') body = `<div class="card">${items.map(taskRow).join('')}<button class="btn danger" data-act="clearDone">Очистить выполненные</button></div>`;
  else {
    const groups = []; items.forEach(t => { const g = dayGroup(t.due); let x = groups.find(y => y.g === g); if (!x) groups.push(x = { g, l: [] }); x.l.push(t); });
    body = groups.map(x => `<div class="grp ${x.g === 'Просрочено' ? 'late' : ''}">${esc(x.g)} · ${x.l.length}</div><div class="card" style="padding:6px 14px">${x.l.map(taskRow).join('')}</div>`).join('');
  }
  return head('Дела', fmtDate(today())) + filt + secs +
    `<form id="qa" class="qa"><input id="qa-t" autocomplete="off" placeholder="Новая задача… (завтра, !!, #раздел)"><button class="btn" type="submit">${icon('plus', 22)}</button></form>` + body +
    `<button class="fab mic" data-act="micTask">${icon('mic', 22)}</button><button class="fab" data-act="addTask">${icon('plus', 26)}</button>`;
};
function taskRow(t) {
  const p = PRIO[t.prio || 0], s = secOf(tSec(t)), subs = t.subs || [], sd = subs.filter(x => x.done).length;
  const late = !t.done && t.due && t.due < today();
  const meta = [`${esc(s.icon)} ${esc(s.name)}`];
  if (t.due) meta.push(`<span class="${late ? 'late-t' : ''}">${t.due === today() ? 'сегодня' : fmtShort(t.due)}${t.time ? ' ' + t.time : ''}</span>`);
  if (subs.length) meta.push(`☑︎ ${sd}/${subs.length}`);
  if (t.repeat && t.repeat !== 'none') meta.push('↻');
  if (t.prio) meta.push(`<span style="color:${p[1]};font-weight:600">${p[0]}</span>`);
  return `<div class="row trow ${t.done ? 'done' : ''}"><span class="check tcheck ${t.done ? 'on' : ''}" style="${t.done ? '' : `border-color:${p[1]};background:color-mix(in srgb,${p[1]} 12%,transparent)`}" data-act="togTask" data-id="${t.id}">${icon('check', 16)}</span>
    <div class="grow" data-act="editTask" data-id="${t.id}"><b>${esc(t.title)}</b><small>${meta.join(' · ')}</small></div></div>`;
}
ACT.togTask = t => {
  const k = db.task[t.dataset.id]; if (!k) return;
  if (!k.done && k.repeat && k.repeat !== 'none') {
    put('task', Object.assign({}, k, { id: uid(), done: true, doneAt: Date.now(), repeat: 'none', ts: Date.now() }));
    const nx = Object.assign({}, k, { due: nextDue(k), subs: (k.subs || []).map(s => Object.assign({}, s, { done: false })) });
    put('task', nx); toast('Повтор: следующая задача ' + fmtShort(nx.due));
  } else put('task', Object.assign({}, k, { done: !k.done, doneAt: !k.done ? Date.now() : null }));
  hap(); render();
};
ACT.clearDone = async () => { if (await ask('Удалить все выполненные задачи?')) { del('task', list('task').filter(t => t.done && inSec(t)).map(t => t.id)); render(); } };
ACT.addTask = () => taskForm();
ACT.micTask = () => { taskForm(); setTimeout(() => ACT.rec(), 50); };
ACT.editTask = t => taskForm(t.dataset.id);

/* быстрый ввод: «купить молоко завтра !! #дом» */
document.addEventListener('submit', e => {
  if (e.target.id !== 'qa') return;
  e.preventDefault();
  let txt = $('#qa-t').value.trim(); if (!txt) return;
  const t = { id: uid(), ts: Date.now(), done: false, prio: 0, due: '', sectionId: state.tSection !== 'all' ? state.tSection : 'inbox', repeat: 'none', subs: [] };
  const dm = txt.match(/(^|\s)(сегодня|завтра|послезавтра)(?=\s|$)/i);
  if (dm) { t.due = addDays(today(), { 'сегодня': 0, 'завтра': 1, 'послезавтра': 2 }[dm[2].toLowerCase()]); txt = txt.replace(dm[0], ' '); }
  const pm = txt.match(/(^|\s)(!{1,3})(?=\s|$)/);
  if (pm) { t.prio = pm[2].length; txt = txt.replace(pm[0], ' '); }
  const hm = txt.match(/(^|\s)#(\S+)/);
  if (hm) { const s = sections().find(x => x.name.toLowerCase().startsWith(hm[2].toLowerCase())); if (s) { t.sectionId = s.id; txt = txt.replace(hm[0], ' '); } }
  if (!t.due && state.tFilter === 'today') t.due = today();
  t.title = txt.replace(/\s+/g, ' ').trim() || 'Задача';
  put('task', t); hap(); render();
  const el = $('#qa-t'); if (el) el.focus();
});

function taskForm(id) {
  const old = id ? db.task[id] : null;
  const t = old ? Object.assign({}, old) : { title: '', notes: '', due: state.tFilter === 'today' ? today() : '', time: '', prio: 0, sectionId: state.tSection !== 'all' ? state.tSection : 'inbox', repeat: 'none', subs: [] };
  let subs = (t.subs || []).map(s => Object.assign({}, s));
  openSheet(`<h3>${id ? 'Задача' : 'Новая задача'}</h3>
    <div class="voice"><button type="button" id="recbtn" data-act="rec">${icon('mic', 18)}<span id="reclbl">Сказать</span></button>
      <input id="vtext" placeholder="или фразой: завтра в 10 позвонить в банк, срочно"><button type="button" class="btn small" data-act="parse">Разобрать</button></div>
    <form id="tf">
    <label>Название<input name="title" required value="${esc(t.title)}" placeholder="Что нужно сделать?"></label>
    <label>Заметка<textarea name="notes" style="min-height:70px" placeholder="Подробности">${esc(t.notes || '')}</textarea></label>
    <div class="two"><label>Срок<input name="due" type="date" value="${t.due || ''}"></label><label>Время<input name="time" type="time" value="${t.time || ''}"></label></div>
    <div class="chips2" style="margin:8px 0 0">${[['Сегодня', 0], ['Завтра', 1], ['Через неделю', 7], ['Без даты', -1]].map(([l, n]) => `<button type="button" class="catchip" data-d="${n}">${l}</button>`).join('')}</div>
    <div class="lbl">Критичность</div><div class="days">${PRIO.map(([l, c], i) => `<label><input type="radio" name="prio" value="${i}" ${(t.prio || 0) === i ? 'checked' : ''}><i class="pd" style="background:${c}"></i>${l}</label>`).join('')}</div>
    <label>Раздел<select name="sec">${sections().map(s => `<option value="${s.id}" ${s.id === tSec(t) ? 'selected' : ''}>${esc(s.icon)} ${esc(s.name)}</option>`).join('')}</select></label>
    <label>Повтор<select name="repeat">${REPEATS.map(([k, l]) => `<option value="${k}" ${k === (t.repeat || 'none') ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    <div class="lbl">Подзадачи</div><div id="subs"></div><button type="button" class="btn small ghost" id="addsub" style="margin-top:10px">${icon('plus', 16)} Подзадача</button>
    <button class="btn" type="submit">Сохранить</button>${id ? `<button type="button" class="btn danger" id="tdel">Удалить задачу</button>` : ''}</form>`, el => {
    const f = el.querySelector('#tf'), E = f.elements;
    function renderSubs() {
      const box = el.querySelector('#subs');
      box.innerHTML = subs.map((s, i) => `<div class="subrow"><span class="check ${s.done ? 'on' : ''}" data-i="${i}">${icon('check', 14)}</span><input type="text" data-i="${i}" value="${esc(s.t)}" placeholder="Подзадача"><button type="button" data-x="${i}" style="color:var(--tx2);padding:6px">${icon('x', 16)}</button></div>`).join('');
      box.querySelectorAll('.check').forEach(c => c.onclick = () => { subs[+c.dataset.i].done = !subs[+c.dataset.i].done; renderSubs(); });
      box.querySelectorAll('input[type=text]').forEach(inp => inp.oninput = () => { subs[+inp.dataset.i].t = inp.value; });
      box.querySelectorAll('[data-x]').forEach(b => b.onclick = () => { subs.splice(+b.dataset.x, 1); renderSubs(); });
    }
    renderSubs();
    FORM = {
      mode: 'task',
      apply(p) {
        if (!p) return;
        if (p.title) E.title.value = p.title;
        if (p.notes) E.notes.value = p.notes;
        if (p.due && /^\d{4}-\d{2}-\d{2}$/.test(p.due)) E.due.value = p.due;
        if (p.time && /^\d{1,2}:\d{2}$/.test(p.time)) E.time.value = p.time.padStart(5, '0');
        if (p.prio != null && PRIO[+p.prio]) { const r = f.querySelector(`[name=prio][value="${+p.prio}"]`); if (r) r.checked = true; }
        if (p.section) { const sc = sections().find(x => x.name.toLowerCase() === String(p.section).toLowerCase()); if (sc) E.sec.value = sc.id; }
        if (p.repeat && REPEATS.some(r => r[0] === p.repeat)) E.repeat.value = p.repeat;
        if (Array.isArray(p.subs) && p.subs.length) { subs = subs.concat(p.subs.filter(Boolean).map(x => ({ id: uid(), t: String(x), done: false }))); renderSubs(); }
      }
    };
    el.querySelector('#addsub').onclick = () => { subs.push({ id: uid(), t: '', done: false }); renderSubs(); const ins = el.querySelectorAll('#subs input[type=text]'); ins[ins.length - 1].focus(); };
    el.querySelectorAll('[data-d]').forEach(b => b.onclick = () => { const n = +b.dataset.d; E.due.value = n < 0 ? '' : addDays(today(), n); });
    f.onsubmit = ev => {
      ev.preventDefault();
      const title = E.title.value.trim(); if (!title) return;
      const prio = +((f.querySelector('[name=prio]:checked') || {}).value || 0);
      const k = Object.assign({}, old || { id: uid(), ts: Date.now(), done: false }, {
        title, notes: E.notes.value.trim(), due: E.due.value || '', time: E.due.value ? E.time.value || '' : '', prio, sectionId: E.sec.value, repeat: E.repeat.value,
        subs: subs.filter(s => s.t.trim()).map(s => ({ id: s.id || uid(), t: s.t.trim(), done: !!s.done }))
      });
      put('task', k); closeSheet(); render(); hap();
    };
    const d = el.querySelector('#tdel');
    if (d) d.onclick = async () => { if (await ask('Удалить задачу?')) { del('task', id); closeSheet(); render(); } };
  });
}

/* разделы */
ACT.addSection = () => sectionForm();
ACT.editSection = t => sectionForm(t.dataset.id);
function sectionForm(id) {
  const s = id ? db.section[id] : { name: '', icon: '📁', color: CAT_COLORS[5] };
  openSheet(`<h3>${id ? 'Раздел' : 'Новый раздел'}</h3><form id="sf"><label>Название<input name="name" required value="${esc(s.name)}" placeholder="Например: Работа, Дом, Покупки"></label>${emojiPicker(s.icon)}
    <button class="btn" type="submit">Сохранить</button>${id ? `<button type="button" class="btn danger" id="sdel">Удалить раздел</button>` : ''}</form>`, el => {
    el.querySelector('#sf').onsubmit = ev => {
      ev.preventDefault(); const f = ev.target.elements, name = f.name.value.trim(); if (!name) return;
      const o = Object.assign({}, s, { id: id || uid(), ts: s.ts || Date.now(), name, icon: f.icon.value.trim() || '📁' });
      put('section', o); state.tSection = o.id; closeSheet(); render();
    };
    const d = el.querySelector('#sdel');
    if (d) d.onclick = async () => {
      if (await ask('Удалить раздел? Задачи переедут во «Входящие».')) {
        const mv = list('task').filter(t => t.sectionId === id).map(t => Object.assign({}, t, { sectionId: 'inbox' }));
        if (mv.length) putMany('task', mv); del('section', id); state.tSection = 'all'; closeSheet(); render();
      }
    };
  });
}
