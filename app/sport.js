'use strict';
/* ======================= СПОРТ ======================= */
const woOf = d => list('workout').filter(w => w.date === d).sort((a, b) => (a.ts || 0) - (b.ts || 0));
const woLine = w => `${w.sets || '?'} × ${w.reps || '?'}${w.weight ? ' · ' + nf(w.weight, 1) + ' кг' : ''}`;
const woRow = w => `<div class="row"><span class="check ${w.done ? 'on' : ''}" data-act="togWo" data-id="${w.id}">${icon('check', 16)}</span><div class="grow" data-act="editWo" data-id="${w.id}"><b>${esc(w.name)}</b><small>${woLine(w)}</small></div><button data-act="editWo" data-id="${w.id}" style="color:var(--tx2);padding:6px">${icon('edit', 16)}</button></div>`;

VIEWS.sport = function () {
  const top = head('Спорт', 'План тренировок и вес') + seg('sportTab', [['plan', 'План'], ['weight', 'Вес']], state.sportTab);
  if (state.sportTab === 'weight') return top + weightView();
  const d = state.sportDate, add = `<button class="fab" data-act="addWo">${icon('plus', 26)}</button>`;
  const modes = seg('sportMode', [['day', 'День'], ['week', 'Неделя'], ['month', 'Месяц']], state.sportMode);
  if (state.sportMode === 'day') {
    const items = woOf(d), done = items.filter(w => w.done).length;
    return top + modes + dateNav('sportDate', d === today() ? 'Сегодня' : fmtDate(d)) +
      `<div class="card">${items.length ? `<h2>Выполнено ${done} из ${items.length}</h2><div class="bar" style="margin-bottom:6px"><i style="width:${done / items.length * 100}%"></i></div>${items.map(woRow).join('')}` : '<div class="empty">Упражнений нет. Добавьте кнопкой +</div>'}</div>` + add;
  }
  if (state.sportMode === 'week') {
    const s = startOfWeek(d);
    const rows = Array.from({ length: 7 }, (_, i) => addDays(s, i)).map(x => {
      const it = woOf(x), dn = it.filter(w => w.done).length;
      return `<div class="row" data-act="woDay" data-date="${x}"><div style="width:44px"><b>${WD[wdIndex(x)]}</b><br><small>${fmtShort(x)}</small></div><div class="grow"><b style="${x === today() ? 'color:var(--c1)' : ''}">${it.length ? `${dn}/${it.length} выполнено` : 'Отдых'}</b><small>${esc(it.slice(0, 3).map(w => w.name).join(', '))}${it.length > 3 ? '…' : ''}</small></div>${it.length ? `<div class="bar" style="width:60px"><i style="width:${dn / it.length * 100}%"></i></div>` : ''}</div>`;
    }).join('');
    return top + modes + dateNav('sportDate', `${fmtShort(s)} – ${fmtShort(addDays(s, 6))}`, 7) + `<div class="card">${rows}</div>` + add;
  }
  return top + modes + `<div class="card">${monthNav('sportMonth', monthTitle(state.sportMonth))}${calGrid(state.sportMonth, (ds, n) => {
    const it = woOf(ds), dn = it.filter(w => w.done).length;
    return `<div class="cd ${ds === today() ? 'today' : ''} ${it.length && dn === it.length ? 'full' : ''}" data-act="woDay" data-date="${ds}"><b>${n}</b>${it.length ? `<small>${dn}/${it.length}</small>` : ''}</div>`;
  })}</div>` + add;
};
ACT.woDay = t => { state.sportDate = t.dataset.date; state.sportMode = 'day'; render(); };
ACT.togWo = t => { const w = db.workout[t.dataset.id]; if (!w) return; put('workout', Object.assign({}, w, { done: !w.done })); hap(); render(); };
ACT.addWo = () => woForm();
ACT.editWo = t => woForm(t.dataset.id);
ACT.delWo = async t => { if (await ask('Удалить упражнение?')) { del('workout', t.dataset.id); closeSheet(); render(); } };
ACT.delWoSeries = async t => {
  const w = db.workout[t.dataset.id];
  if (w && w.series && await ask('Удалить это и все следующие повторы?')) {
    del('workout', list('workout').filter(x => x.series === w.series && x.date >= w.date).map(x => x.id)); closeSheet(); render();
  }
};
function woForm(id) {
  const w = id ? db.workout[id] : { name: '', sets: 3, reps: 10, weight: '', date: state.sportDate };
  const names = [...new Set(list('workout').map(x => x.name))];
  openSheet(`<h3>${id ? 'Упражнение' : 'Новое упражнение'}</h3><form id="wf">
    <label>Название<input name="name" required list="wn" value="${esc(w.name)}" placeholder="Например: Жим лёжа"></label><datalist id="wn">${names.map(n => `<option value="${esc(n)}">`).join('')}</datalist>
    <div class="two"><label>Подходы<input name="sets" inputmode="numeric" value="${w.sets || ''}"></label><label>Повторы<input name="reps" inputmode="numeric" value="${w.reps || ''}"></label><label>Вес, кг<input name="weight" inputmode="decimal" value="${w.weight || ''}"></label></div>
    <label>Дата<input name="date" type="date" value="${w.date}"></label>
    ${id ? '' : `<label>Повторять<select name="rep" id="rep"><option value="no">Не повторять</option><option value="week">Каждую неделю</option></select></label>
      <div id="repbox" hidden><div class="lbl">В какие дни</div><div class="days">${WD.map((x, i) => `<label><input type="checkbox" name="wd" value="${i}" ${i === wdIndex(w.date) ? 'checked' : ''}>${x}</label>`).join('')}</div>
      <label>Сколько недель<input name="weeks" inputmode="numeric" value="4"></label></div>`}
    <button class="btn" type="submit">Сохранить</button>
    ${id ? `<button type="button" class="btn danger" data-act="delWo" data-id="${id}">Удалить</button>${w.series ? `<button type="button" class="btn danger" data-act="delWoSeries" data-id="${id}">Удалить это и все повторы</button>` : ''}` : ''}</form>`, el => {
    const f = el.querySelector('#wf');
    if (!id) {
      const E = f.elements;
      E.rep.onchange = () => { el.querySelector('#repbox').hidden = E.rep.value !== 'week'; };
      E.name.oninput = () => {
        const last = list('workout').filter(x => x.name.toLowerCase() === E.name.value.trim().toLowerCase()).sort((a, b) => (b.ts || 0) - (a.ts || 0))[0];
        if (last) { E.sets.value = last.sets || ''; E.reps.value = last.reps || ''; E.weight.value = last.weight || ''; }
      };
    }
    f.onsubmit = ev => {
      ev.preventDefault(); const fd = new FormData(f);
      const base = { name: String(fd.get('name')).trim(), sets: parseInt(fd.get('sets')) || 0, reps: parseInt(fd.get('reps')) || 0, weight: num(fd.get('weight')) || 0 };
      const date = fd.get('date') || today();
      if (id) { put('workout', Object.assign({}, w, base, { date })); }
      else if (fd.get('rep') === 'week') {
        const wds = fd.getAll('wd').map(Number), weeks = Math.min(52, Math.max(1, parseInt(fd.get('weeks')) || 1)), series = uid(), out = [], s = startOfWeek(date);
        for (let k = 0; k < weeks; k++) wds.forEach(i => { const x = addDays(s, k * 7 + i); if (x >= date) out.push(Object.assign({ id: uid(), ts: Date.now() + out.length, date: x, done: false, series }, base)); });
        if (!out.length) return toast('Выберите день недели');
        putMany('workout', out);
      } else put('workout', Object.assign({ id: uid(), ts: Date.now(), date, done: false }, base));
      state.sportDate = date; closeSheet(); render(); hap();
    };
  });
}

function weightView() {
  const ws = list('weight').sort((a, b) => a.date < b.date ? -1 : 1), last = ws[ws.length - 1], first = ws[0];
  let chart = '<div class="empty">Добавьте первое взвешивание</div>';
  if (ws.length) {
    const pts = ws.slice(-30), vals = pts.map(x => x.kg), mn = Math.floor(Math.min(...vals) - 1), mx = Math.ceil(Math.max(...vals) + 1);
    chart = lineChart(pts.map(x => fmtShort(x.date)), [{ values: vals, c1: '#ff9f0a', c2: '#ff453a' }], { min: mn, max: mx === mn ? mn + 1 : mx, every: Math.max(1, Math.ceil(pts.length / 5)), ticks: 4, dec: 1 });
  }
  const diff = last && first && last !== first ? last.kg - first.kg : null;
  return `<div class="card"><div style="display:flex;justify-content:space-between;align-items:flex-end"><div><small>Текущий вес</small><div class="rate-v" style="font-size:34px">${last ? nf(last.kg, 1) + ' кг' : '—'}</div></div>
      ${diff != null ? `<div class="amt ${diff <= 0 ? 'pos' : 'neg'}">${diff > 0 ? '+' : ''}${nf(diff, 1)} кг<small>с начала</small></div>` : ''}</div>
    <div class="two" style="margin-top:12px"><input id="w-kg" inputmode="decimal" placeholder="Вес, кг" value=""><input id="w-date" type="date" value="${today()}"></div>
    <button class="btn" data-act="saveWeight">Записать вес</button></div>
    <div class="card"><h2>Динамика</h2>${chart}</div>` +
    (ws.length ? `<div class="card"><h2>История</h2>${ws.slice().reverse().slice(0, 15).map(x => `<div class="row"><div class="grow"><b>${nf(x.kg, 1)} кг</b><small>${fmtDate(x.date)}</small></div><button data-act="delWeight" data-id="${x.id}" style="color:var(--tx2);padding:6px">${icon('trash', 16)}</button></div>`).join('')}</div>` : '');
}
ACT.saveWeight = () => {
  const kg = num($('#w-kg').value), d = $('#w-date').value || today();
  if (!kg || kg < 20 || kg > 400) return toast('Введите вес в кг');
  put('weight', { id: d, date: d, kg }); toast('Записано'); hap(); render();
};
ACT.delWeight = t => { del('weight', t.dataset.id); render(); };

/* ======================= ЗАПУСК ======================= */
async function boot() {
  try { const c = JSON.parse(localStorage.getItem(CK) || 'null'); if (c) KINDS.forEach(k => db[k] = c[k] || {}); } catch (e) {}
  applyTheme(); render();
  fetchRates().then(ok => { if (ok) render(); });
  if (REMOTE) {
    await flush();
    if (!outbox.length) {
      try {
        const r = await api('list'), nd = {}; KINDS.forEach(k => nd[k] = {});
        r.rows.forEach(x => { if (nd[x.kind]) nd[x.kind][x.id] = x.data; });
        // Один раз на устройство: переносим в облако то, что было записано в локальном режиме.
        // Записи, которые уже есть в облаке, не трогаем — так данные с разных устройств объединяются.
        const MK = 'life_migrated_' + UID;
        let migrated = false; try { migrated = !!localStorage.getItem(MK); } catch (e) {}
        if (!migrated) {
          const up = [];
          KINDS.forEach(k => Object.keys(db[k] || {}).forEach(id => { if (!nd[k][id]) { nd[k][id] = db[k][id]; up.push({ kind: k, id, data: db[k][id] }); } }));
          db = nd;
          if (up.length) { for (let i = 0; i < up.length; i += 200) outbox.push({ action: 'save', payload: { rows: up.slice(i, i + 200) } }); persist(); await flush(); toast('Данные с этого устройства перенесены в облако: ' + up.length); }
          if (!outbox.length) { try { localStorage.setItem(MK, '1'); } catch (e) {} }
        } else db = nd;
        persist(); render(); setSync(true);
      } catch (e) { setSync(false, e.message); toast('Нет связи с облаком — нажмите на значок вверху справа'); }
    }
  }
}
boot();
