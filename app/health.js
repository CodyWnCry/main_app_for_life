'use strict';
/* ======================= ЛЕКАРСТВА ======================= */
const SLOTS = [['morning', 'Утро', 'sun', GR[4]], ['day', 'День', 'sun', GR[2]], ['evening', 'Вечер', 'moon', GR[3]]];
const SL = SLOTS.map(s => s[0]);
const MC = ['#ff375f', '#ff9f0a', '#ffd60a', '#30d158', '#64d2ff', '#0a84ff', '#bf5af2'];
const medDays = m => m.days != null ? m.days : (m.total ? Math.ceil(m.total / Math.max(1, m.slots.length)) : 0);
// день засчитывается, когда отмечены ВСЕ приёмы этого дня
function medFullDays(m) {
  const by = {};
  list('intake').forEach(i => { if (i.medId === m.id) (by[i.date] = by[i.date] || new Set()).add(i.slot); });
  return Object.keys(by).filter(d => m.slots.every(sl => by[d].has(sl))).sort();
}
function medEnd(m) { const n = medDays(m), f = medFullDays(m); return n > 0 && f.length >= n ? f[n - 1] : null; }
function medActive(m, d) { if (m.start > d) return false; const e = medEnd(m); return !e || d <= e; }

VIEWS.meds = function () {
  const meds = list('med');
  const addBtn = `<button class="fab" data-act="addMed">${icon('plus', 26)}</button>`;
  if (state.medCal) {
    return head('Лекарства', 'Календарь приёма') + `<div class="seg"><button data-act="set" data-k="medCal" data-v="false">Список</button><button class="on">Календарь</button></div>` +
      `<div class="card">${monthNav('calMonth', monthTitle(state.calMonth))}${calGrid(state.calMonth, (ds, d) => {
        const dots = []; let exp = 0, got = 0;
        meds.filter(m => medActive(m, ds)).forEach(m => m.slots.forEach(s => {
          const tk = !!db.intake[`${m.id}|${ds}|${s}`]; exp++; if (tk) got++;
          dots.push(`<i class="${tk ? 'f' : ds < today() ? 'm' : ''}" style="--dc:${m.color}"></i>`);
        }));
        return `<div class="cd ${ds === today() ? 'today' : ''} ${exp && got === exp ? 'full' : ''}" data-act="medDay" data-date="${ds}"><b>${d}</b><div class="dots">${dots.join('')}</div></div>`;
      })}<div class="legend"><span>● принято</span><span>○ ждёт</span><span>◌ пропущено</span></div></div>` + addBtn;
  }
  const d = state.medDate;
  const secs = SLOTS.map(([k, l, ic, g]) => {
    const items = meds.filter(m => m.slots.includes(k) && medActive(m, d));
    if (!items.length) return '';
    return `<div class="card"><div class="slot-h">${tile(ic, g, 30)}${l}</div>${items.map(m => {
      const tk = !!db.intake[`${m.id}|${d}|${k}`];
      return `<div class="row" data-act="togMed" data-med="${m.id}" data-date="${d}" data-slot="${k}"><span class="dot" style="background:${m.color}"></span><div class="grow"><b>${esc(m.name)}</b>${m.dose ? `<small>${esc(m.dose)}</small>` : ''}</div><span class="check ${tk ? 'on' : ''}">${icon('check', 16)}</span></div>`;
    }).join('')}</div>`;
  }).join('');
  const courses = meds.map(m => {
    const n = medFullDays(m).length, N = medDays(m), left = N > 0 ? Math.max(0, N - n) : null, pct = N > 0 ? Math.min(100, n / N * 100) : 0;
    return `<div class="row" data-act="editMed" data-id="${m.id}" style="align-items:flex-start"><span class="dot" style="background:${m.color};margin-top:6px"></span><div class="grow"><b>${esc(m.name)}</b>
      <small>${N > 0 ? `Принято дней: ${n} из ${N} · осталось ${left}` : `Принято дней: ${n} (без ограничения)`}${medEnd(m) ? ' · курс завершён ✓' : ''}</small>${N > 0 ? `<div class="bar"><i style="width:${pct}%"></i></div>` : ''}</div>${icon('edit', 16)}</div>`;
  }).join('');
  return head('Лекарства', fmtDate(d)) +
    `<div class="seg"><button class="on">Список</button><button data-act="set" data-k="medCal" data-v="true">${icon('cal', 14)} Календарь</button></div>` +
    dateNav('medDate', d === today() ? 'Сегодня' : fmtDate(d)) +
    (secs || `<div class="card empty">${meds.length ? 'На этот день приёмов нет' : 'Добавьте первое лекарство кнопкой +'}</div>`) +
    (meds.length ? `<div class="card"><h2>Курсы приёма</h2>${courses}</div>` : '') + addBtn;
};
ACT.medDay = t => { state.medDate = t.dataset.date; state.medCal = false; render(); };
ACT.togMed = t => {
  const { med, date, slot } = t.dataset, id = `${med}|${date}|${slot}`;
  if (db.intake[id]) del('intake', id);
  else {
    put('intake', { id, medId: med, date, slot, ts: Date.now() });
  }
  hap(); render();
};
ACT.addMed = () => medForm();
ACT.editMed = t => medForm(t.dataset.id);
ACT.delMed = async t => {
  if (await ask('Удалить лекарство и всю историю приёма?')) {
    const id = t.dataset.id; const ins = list('intake').filter(i => i.medId === id).map(i => i.id);
    if (ins.length) del('intake', ins); del('med', id); closeSheet(); render();
  }
};
function medForm(id) {
  const m = id ? db.med[id] : { name: '', dose: '', slots: ['morning'], days: 14, start: today(), color: MC[0] };
  openSheet(`<h3>${id ? 'Лекарство' : 'Новое лекарство'}</h3><form id="mf">
    <label>Название<input name="name" required value="${esc(m.name)}" placeholder="Например: Витамин D"></label>
    <label>Дозировка / заметка<input name="dose" value="${esc(m.dose)}" placeholder="1 таблетка после еды"></label>
    <div class="lbl">Когда принимать</div><div class="days">${SLOTS.map(([k, l]) => `<label><input type="checkbox" name="slot" value="${k}" ${m.slots.includes(k) ? 'checked' : ''}>${l}</label>`).join('')}</div>
    <label>Сколько дней принимать<input name="days" inputmode="numeric" value="${medDays(m) || ''}" placeholder="0 = без ограничения"></label>
    <small style="display:block;margin-top:4px">День засчитывается, когда отмечены все приёмы этого дня.</small>
    <label>Дата начала<input name="start" type="date" value="${m.start}"></label>
    <div class="lbl">Цвет</div><div class="swatches">${MC.map(c => `<label class="sw"><input type="radio" name="color" value="${c}" ${c === m.color ? 'checked' : ''}><span style="background:${c}"></span></label>`).join('')}</div>
    <button class="btn" type="submit">Сохранить</button>${id ? `<button type="button" class="btn danger" data-act="delMed" data-id="${id}">Удалить</button>` : ''}</form>`, el => {
    el.querySelector('#mf').onsubmit = ev => {
      ev.preventDefault(); const f = new FormData(ev.target), slots = SL.filter(s => f.getAll('slot').includes(s));
      if (!slots.length) return toast('Выберите время приёма');
      put('med', { id: id || uid(), name: String(f.get('name')).trim(), dose: String(f.get('dose')).trim(), slots, days: Math.max(0, parseInt(f.get('days')) || 0), start: f.get('start') || today(), color: f.get('color') });
      closeSheet(); render();
    };
  });
}

/* ======================= ДНЕВНИК ======================= */
const slider = (id, v) => `<div class="range-row"><div class="rng-wrap"><input id="${id}" class="rng" type="range" min="1" max="10" step="1" value="${v}" style="--p:${(v - 1) / 9 * 100}%" oninput="rngUpd(this)"><div class="scale">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => `<span>${n}</span>`).join('')}</div></div><output>${v}</output></div>`;
window.rngUpd = el => { el.style.setProperty('--p', ((el.value - 1) / 9 * 100) + '%'); el.closest('.range-row').querySelector('output').textContent = el.value; if (el.id === 'd-mood') $('#mo-e').textContent = moodEmo(+el.value); else $('#en-e').textContent = enEmo(+el.value); };
const moodEmo = v => v <= 2 ? '😣' : v <= 4 ? '😕' : v <= 6 ? '😐' : v <= 8 ? '🙂' : '😄';
const enEmo = v => v <= 3 ? '🪫' : v <= 7 ? '🔋' : '⚡️';
VIEWS.diary = function () {
  const d = state.diaryDate, e = db.mood[d] || {}, mood = e.mood || 6, en = e.energy || 6;
  const n = state.diaryRange === 'week' ? 7 : 30, days = [];
  for (let i = n - 1; i >= 0; i--) days.push(addDays(today(), -i));
  const mv = days.map(x => db.mood[x] ? db.mood[x].mood : null), ev = days.map(x => db.mood[x] ? db.mood[x].energy : null);
  const avg = a => { const v = a.filter(x => x != null); return v.length ? nf(v.reduce((s, x) => s + x, 0) / v.length, 1) : '—'; };
  const labels = days.map(x => n === 7 ? WD[wdIndex(x)] : `${+x.slice(8)}.${x.slice(5, 7)}`);
  const recent = list('mood').sort((a, b) => a.date < b.date ? 1 : -1).slice(0, 10);
  return head('Дневник', 'Мысли, настроение, энергия') +
    dateNav('diaryDate', d === today() ? 'Сегодня' : fmtDate(d)) +
    `<div class="card"><label style="margin-top:0">Как прошёл день?<textarea id="d-text" placeholder="Мысли за день…">${esc(e.text || '')}</textarea></label>
      <div class="lbl">Настроение <span id="mo-e">${moodEmo(mood)}</span></div>${slider('d-mood', mood)}
      <div class="lbl">Энергия <span id="en-e">${enEmo(en)}</span></div>${slider('d-en', en)}
      <button class="btn" data-act="saveMood">Сохранить</button>${db.mood[d] ? `<button class="btn danger" data-act="delMood">Удалить запись</button>` : ''}</div>` +
    `<div class="card"><h2>Графики</h2>${seg('diaryRange', [['week', 'Неделя'], ['month', 'Месяц']], state.diaryRange)}
      ${lineChart(labels, [{ values: mv, c1: '#bf5af2', c2: '#ff6bd6' }, { values: ev, c1: '#ff9f0a', c2: '#ff453a' }], { min: 0, max: 10, ticks: 5, dec: 0, every: n === 7 ? 1 : 6 })}
      <div class="legend"><span><i style="background:#d45ae8"></i>Настроение</span><span><i style="background:#ff7a1a"></i>Энергия</span></div>
      <div class="stat"><div><small>Среднее настроение</small><b>${avg(mv)}</b></div><div><small>Средняя энергия</small><b>${avg(ev)}</b></div></div></div>` +
    (recent.length ? `<div class="card"><h2>Последние записи</h2>${recent.map(r => `<div class="row" data-act="openDay" data-date="${r.date}"><span style="font-size:24px">${moodEmo(r.mood)}</span><div class="grow"><b>${fmtShort(r.date)} · ${r.mood}/10 · ⚡${r.energy}/10</b><small>${esc((r.text || '').slice(0, 70))}</small></div></div>`).join('')}</div>` : '');
};
ACT.openDay = t => { state.diaryDate = t.dataset.date; render(); window.scrollTo(0, 0); };
ACT.saveMood = () => {
  const d = state.diaryDate;
  put('mood', { id: d, date: d, mood: +$('#d-mood').value, energy: +$('#d-en').value, text: $('#d-text').value.trim() });
  toast('Сохранено'); hap(); render();
};
ACT.delMood = async () => { if (await ask('Удалить запись за этот день?')) { del('mood', state.diaryDate); render(); } };
