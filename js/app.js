import { ACTIVITY, GOALS, dailyTarget, macros, validateProfile, remainingBudget, tdee } from './calc.js';
import * as store from './store.js';
import * as auth from './auth.js';
import { analyzeFoodPhoto, resizeImage } from './vision.js';
import { health, parseActivityFile } from './health.js';
import { searchFoods, scaleFood } from './foods.js';
import { CONFIG } from './config.js';

const $ = (sel, root = document) => root.querySelector(sel);
const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const todayKey = () => store.dateKey(new Date());

let user = null;
let view = 'today';
let pendingAnalysis = null; // { items, total, photo, notes }
let pendingPhoto = null;

// ---------- Arranque ----------
function boot() {
  registerServiceWorker();
  const session = store.getSession();
  if (session) startApp(session);
  else showLogin();
}

function registerServiceWorker() {
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
}

function showLogin() {
  $('#login').hidden = false;
  $('#app').hidden = true;
  if (CONFIG.googleClientId) {
    auth.renderGoogleButton($('#google-btn'), CONFIG.googleClientId, (u) => {
      store.setSession(u);
      startApp(u);
    });
  } else {
    $('#google-btn').innerHTML =
      '<p class="muted small">Inicio con Google no configurado. Revisa js/config.js (ver README).</p>';
  }
  $('#guest-btn').onclick = () => {
    const u = { id: 'local', name: 'Invitado', email: '', picture: '' };
    store.setSession(u);
    startApp(u);
  };
}

function startApp(u) {
  user = u;
  $('#login').hidden = true;
  $('#app').hidden = false;
  $('#user-name').textContent = u.name;
  bindNav();
  go('today');
  // Refresco "en vivo": redibuja Hoy cada minuto y sincroniza actividad cada 5 min si hay Health Connect.
  setInterval(() => view === 'today' && renderToday(), 60_000);
  setInterval(() => health.available() && syncHealthToday(), 5 * 60_000);
  if (health.available()) syncHealthToday();
}

function bindNav() {
  document.querySelectorAll('nav [data-view]').forEach((b) => {
    b.onclick = () => go(b.dataset.view);
  });
  $('#signout-btn').onclick = () => {
    store.clearSession();
    location.reload();
  };
}

function go(v) {
  view = v;
  document.querySelectorAll('nav [data-view]').forEach((b) => b.classList.toggle('active', b.dataset.view === v));
  const renderers = { today: renderToday, add: renderAdd, history: renderHistory, profile: renderProfile, settings: renderSettings };
  renderers[v]();
  window.scrollTo(0, 0);
}

// ---------- Hoy: tracker en vivo ----------
function needsProfile() {
  return !store.getProfile(user.id);
}

function renderToday() {
  const main = $('#main');
  if (needsProfile()) {
    main.innerHTML = `<section class="card"><h2>Bienvenido 👋</h2>
      <p>Primero completa tu perfil y objetivo para calcular tu déficit calórico.</p>
      <button class="btn primary" data-go="profile">Completar perfil</button></section>`;
    bindGo(main);
    return;
  }
  const profile = store.getProfile(user.id);
  const t = dailyTarget(profile);
  const m = macros(profile, t.target);
  const settings = store.getSettings();
  const day = store.getDay(user.id, todayKey());
  const consumed = day.meals.reduce((s, x) => s + x.kcal, 0);
  const eaten = day.meals.reduce(
    (a, x) => ({ p: a.p + (x.protein_g || 0), c: a.c + (x.carbs_g || 0), f: a.f + (x.fat_g || 0) }),
    { p: 0, c: 0, f: 0 },
  );
  const burned = day.burned || 0;
  const budget = remainingBudget({ target: t.target, consumed, burned, includeBurned: settings.includeBurned });
  const pct = Math.min(100, Math.round((consumed / budget.budget) * 100)) || 0;
  const over = budget.remaining < 0;
  const goalLabel = GOALS[profile.goal].label;
  const sourceNote = day.burnedSource ? `Fuente: ${esc(day.burnedSource)}` : 'Sin datos de actividad hoy';

  main.innerHTML = `
    <section class="card hero">
      <div class="ring" style="--p:${pct}">
        <div class="ring-inner">
          <div class="big">${consumed}</div>
          <div class="muted small">de ${budget.budget} kcal</div>
        </div>
      </div>
      <div class="stats">
        <div><span class="muted small">Restantes</span><strong class="${over ? 'bad' : 'good'}">${budget.remaining} kcal</strong></div>
        <div><span class="muted small">Consumidas</span><strong>${consumed} kcal</strong></div>
        <div><span class="muted small">Quemadas (actividad)</span><strong>${burned} kcal</strong></div>
      </div>
      <p class="muted small center">${esc(goalLabel)} · meta ${t.target} kcal · ${sourceNote}</p>
    </section>

    <section class="card">
      <h3>Macros de hoy</h3>
      ${macroBar('Proteína', eaten.p, m.protein_g, 'g')}
      ${macroBar('Carbohidratos', eaten.c, m.carbs_g, 'g')}
      ${macroBar('Grasa', eaten.f, m.fat_g, 'g')}
    </section>

    <section class="card">
      <div class="row between">
        <h3>Comidas de hoy</h3>
        <button class="btn small" data-go="add">+ Agregar</button>
      </div>
      ${
        day.meals.length
          ? day.meals
              .map(
                (x) => `<div class="meal">
                  ${x.photo ? `<img src="${x.photo}" alt="">` : '<div class="thumb">🍽️</div>'}
                  <div class="grow">
                    <strong>${esc(x.name)}</strong>
                    <div class="muted small">${new Date(x.time).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' })} · P ${x.protein_g}g · C ${x.carbs_g}g · G ${x.fat_g}g</div>
                  </div>
                  <strong>${x.kcal}</strong>
                  <button class="icon-btn" data-del="${x.id}" aria-label="Eliminar">✕</button>
                </div>`,
              )
              .join('')
          : '<p class="muted">Aún no has registrado comidas hoy.</p>'
      }
    </section>

    <section class="card">
      <h3>Actividad</h3>
      <p class="muted small">${
        health.available()
          ? 'Health Connect conectado: se sincroniza automáticamente cada 5 minutos.'
          : 'Health Connect no disponible en este navegador. Importa tu actividad desde Ajustes.'
      }</p>
      ${health.available() ? '<button class="btn" id="sync-btn">Sincronizar ahora</button>' : ''}
    </section>`;

  bindGo(main);
  main.querySelectorAll('[data-del]').forEach((b) => {
    b.onclick = () => {
      if (confirm('¿Eliminar esta comida?')) {
        store.deleteMeal(user.id, todayKey(), b.dataset.del);
        renderToday();
      }
    };
  });
  const sync = $('#sync-btn');
  if (sync) sync.onclick = () => syncHealthToday(true);
}

function macroBar(label, value, goal, unit) {
  const pct = goal ? Math.min(100, Math.round((value / goal) * 100)) : 0;
  return `<div class="macro">
    <div class="row between small"><span>${label}</span><span>${Math.round(value)} / ${goal} ${unit}</span></div>
    <div class="bar"><span style="width:${pct}%"></span></div>
  </div>`;
}

function bindGo(root) {
  root.querySelectorAll('[data-go]').forEach((b) => (b.onclick = () => go(b.dataset.go)));
}

async function syncHealthToday(manual = false) {
  try {
    const kcal = await health.readActiveCalories(todayKey());
    store.setBurned(user.id, todayKey(), kcal, 'Health Connect');
    if (view === 'today') renderToday();
  } catch (e) {
    if (manual) alert('No se pudo sincronizar: ' + e.message);
  }
}

// ---------- Agregar comida ----------
function renderAdd() {
  pendingAnalysis = null;
  pendingPhoto = null;
  const main = $('#main');
  main.innerHTML = `
    <section class="card">
      <h2>Agregar comida</h2>
      <label class="photo-drop" for="photo-input">
        <span>📷 Tomar foto o elegir imagen</span>
        <input id="photo-input" type="file" accept="image/*" capture="environment" hidden>
      </label>
      <div id="photo-preview"></div>
      <label>Contexto opcional
        <input id="hint" placeholder="Ej: con 1 cucharada de aceite, porción grande">
      </label>
      <button class="btn primary block" id="analyze-btn" disabled>Analizar con IA</button>
      <div id="analysis"></div>
    </section>

    <section class="card">
      <h3>Sin foto: buscar alimento</h3>
      <label>Alimento
        <input id="food-q" placeholder="Ej: pollo, arroz, huevo">
      </label>
      <div id="food-results"></div>
      <details>
        <summary>Registrar manualmente</summary>
        <form id="manual-form" class="form">
          <label>Nombre <input name="name" required></label>
          <label>Calorías (kcal) <input name="kcal" type="number" min="0" required></label>
          <div class="grid3">
            <label>Proteína g <input name="protein_g" type="number" min="0" value="0"></label>
            <label>Carbos g <input name="carbs_g" type="number" min="0" value="0"></label>
            <label>Grasa g <input name="fat_g" type="number" min="0" value="0"></label>
          </div>
          <button class="btn primary block">Guardar</button>
        </form>
      </details>
    </section>`;

  $('#photo-input').onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    pendingPhoto = await resizeImage(file, 1024, 0.85);
    $('#photo-preview').innerHTML = `<img class="preview" src="${pendingPhoto}" alt="Vista previa">`;
    $('#analyze-btn').disabled = false;
  };

  $('#analyze-btn').onclick = async () => {
    const settings = store.getSettings();
    const box = $('#analysis');
    if (!settings.apiKey) {
      box.innerHTML = '<p class="bad">Añade tu clave API de Gemini en Ajustes para analizar fotos.</p>';
      return;
    }
    box.innerHTML = '<p class="muted">Analizando…</p>';
    try {
      const result = await analyzeFoodPhoto({
        apiKey: settings.apiKey,
        model: settings.model,
        imageDataUrl: pendingPhoto,
        hint: $('#hint').value.trim(),
      });
      pendingAnalysis = { ...result, photo: await resizeImage(dataUrlToFile(pendingPhoto), 160, 0.6) };
      renderAnalysis();
    } catch (err) {
      box.innerHTML = `<p class="bad">${esc(err.message)}</p>`;
    }
  };

  const q = $('#food-q');
  q.oninput = () => {
    const list = searchFoods(q.value);
    $('#food-results').innerHTML = list.length
      ? list
          .map(
            (f, i) => `<div class="food-row">
              <span class="grow">${esc(f.name)} <span class="muted small">${f.kcal} kcal/100g</span></span>
              <input type="number" class="grams" data-i="${i}" value="100" min="1" style="width:80px"> g
              <button class="btn small" data-add="${i}">Agregar</button></div>`,
          )
          .join('')
      : q.value
        ? '<p class="muted small">Sin resultados. Usa registro manual.</p>'
        : '';
    $('#food-results').querySelectorAll('[data-add]').forEach((b) => {
      b.onclick = () => {
        const i = Number(b.dataset.add);
        const grams = Number($(`.grams[data-i="${i}"]`).value) || 100;
        const scaled = scaleFood(list[i], grams);
        store.addMeal(user.id, todayKey(), { ...scaled, source: 'base de alimentos' });
        go('today');
      };
    });
  };

  $('#manual-form').onsubmit = (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    store.addMeal(user.id, todayKey(), {
      name: String(f.get('name')),
      kcal: Math.round(Number(f.get('kcal')) || 0),
      protein_g: Math.round(Number(f.get('protein_g')) || 0),
      carbs_g: Math.round(Number(f.get('carbs_g')) || 0),
      fat_g: Math.round(Number(f.get('fat_g')) || 0),
      source: 'manual',
    });
    go('today');
  };
}

function renderAnalysis() {
  const a = pendingAnalysis;
  const rows = a.items
    .map(
      (it, i) => `<tr>
        <td><input data-f="name" data-i="${i}" value="${esc(it.name)}"></td>
        <td><input data-f="kcal" data-i="${i}" type="number" value="${it.kcal}" style="width:70px"></td>
      </tr>`,
    )
    .join('');
  $('#analysis').innerHTML = `
    <p class="muted small">Confianza: ${esc(a.confidence)}. ${esc(a.notes)}</p>
    ${
      a.items.length
        ? `<table class="items"><thead><tr><th>Alimento</th><th>kcal</th></tr></thead><tbody>${rows}</tbody></table>
           <p><strong id="analysis-total"></strong></p>
           <button class="btn primary block" id="save-analysis">Guardar comida</button>`
        : '<p class="bad">No se detectaron alimentos en la foto.</p>'
    }`;
  const recalc = () => {
    // Recalcula el total desde los kcal editados (macros se escalan proporcionalmente).
    const inputs = [...document.querySelectorAll('#analysis input[data-f="kcal"]')];
    const kcal = inputs.reduce((s, el) => s + (Number(el.value) || 0), 0);
    pendingAnalysis.total.kcal = kcal;
    $('#analysis-total').textContent = `Total: ${kcal} kcal`;
  };
  document.querySelectorAll('#analysis input[data-f]').forEach((el) => {
    el.oninput = () => {
      const i = Number(el.dataset.i);
      if (el.dataset.f === 'name') pendingAnalysis.items[i].name = el.value;
      else pendingAnalysis.items[i].kcal = Number(el.value) || 0;
      recalc();
    };
  });
  recalc();
  const save = $('#save-analysis');
  if (save) {
    save.onclick = () => {
      const names = pendingAnalysis.items.map((x) => x.name).join(', ');
      const t = pendingAnalysis.total;
      store.addMeal(user.id, todayKey(), {
        name: names,
        kcal: Math.round(t.kcal),
        protein_g: Math.round(t.protein_g),
        carbs_g: Math.round(t.carbs_g),
        fat_g: Math.round(t.fat_g),
        photo: pendingAnalysis.photo,
        source: 'foto IA',
      });
      go('today');
    };
  }
}

function dataUrlToFile(dataUrl) {
  const [meta, b64] = dataUrl.split(',');
  const type = meta.match(/data:(.*?);/)[1];
  const bin = atob(b64);
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new File([bytes], 'photo.jpg', { type });
}

// ---------- Historial ----------
function renderHistory() {
  const profile = store.getProfile(user.id);
  const target = profile ? dailyTarget(profile).target : 0;
  const dates = store.listDates(user.id).slice(0, 30);
  const rows = dates
    .map((d) => {
      const day = store.getDay(user.id, d);
      const kcal = day.meals.reduce((s, x) => s + x.kcal, 0);
      const diff = target ? target - kcal : 0;
      return `<tr>
        <td>${d}</td><td>${kcal}</td><td>${day.burned || 0}</td>
        <td class="${diff < 0 ? 'bad' : 'good'}">${target ? diff : '—'}</td></tr>`;
    })
    .join('');
  $('#main').innerHTML = `
    <section class="card">
      <h2>Historial</h2>
      <p class="muted small">Meta diaria: ${target || '—'} kcal. Diferencia positiva = te quedó presupuesto.</p>
      ${
        dates.length
          ? `<table class="items"><thead><tr><th>Fecha</th><th>Comidas</th><th>Quemadas</th><th>Diferencia</th></tr></thead><tbody>${rows}</tbody></table>`
          : '<p class="muted">Aún no hay historial.</p>'
      }
    </section>`;
}

// ---------- Perfil y objetivos ----------
function renderProfile() {
  const p = store.getProfile(user.id) || { sex: 'male', age: 30, heightCm: 170, weightKg: 75, activity: 'moderate', goal: 'lean' };
  const opts = (obj, sel) =>
    Object.entries(obj)
      .map(([k, v]) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${esc(v.label)}</option>`)
      .join('');
  $('#main').innerHTML = `
    <section class="card">
      <h2>Perfil y objetivo</h2>
      <form id="profile-form" class="form">
        <div class="grid2">
          <label>Sexo
            <select name="sex">
              <option value="male" ${p.sex === 'male' ? 'selected' : ''}>Hombre</option>
              <option value="female" ${p.sex === 'female' ? 'selected' : ''}>Mujer</option>
            </select>
          </label>
          <label>Edad <input name="age" type="number" value="${p.age}" min="14" max="100"></label>
          <label>Altura (cm) <input name="heightCm" type="number" value="${p.heightCm}" min="100" max="230"></label>
          <label>Peso (kg) <input name="weightKg" type="number" step="0.1" value="${p.weightKg}" min="30" max="300"></label>
        </div>
        <label>Actividad <select name="activity">${opts(ACTIVITY, p.activity)}</select></label>
        <label>Objetivo <select name="goal">${opts(GOALS, p.goal)}</select></label>
        <div id="profile-summary"></div>
        <button class="btn primary block">Guardar y calcular</button>
      </form>
    </section>`;

  const form = $('#profile-form');
  const readForm = () => {
    const f = new FormData(form);
    return {
      sex: f.get('sex'),
      age: Number(f.get('age')),
      heightCm: Number(f.get('heightCm')),
      weightKg: Number(f.get('weightKg')),
      activity: f.get('activity'),
      goal: f.get('goal'),
    };
  };
  const summary = () => {
    const cur = readForm();
    const errors = validateProfile(cur);
    if (errors.length) {
      $('#profile-summary').innerHTML = `<p class="bad small">${errors.map(esc).join(' · ')}</p>`;
      return;
    }
    const t = dailyTarget(cur);
    const m = macros(cur, t.target);
    const word = t.balance < 0 ? 'déficit' : t.balance > 0 ? 'superávit' : 'mantenimiento';
    $('#profile-summary').innerHTML = `
      <div class="summary">
        <div><span class="muted small">Gasto diario (TDEE)</span><strong>${t.maintenance} kcal</strong></div>
        <div><span class="muted small">Meta diaria</span><strong>${t.target} kcal</strong></div>
        <div><span class="muted small">${word}</span><strong>${Math.abs(t.balance)} kcal/día</strong></div>
        <div><span class="muted small">Macros</span><strong>P ${m.protein_g}g · C ${m.carbs_g}g · G ${m.fat_g}g</strong></div>
      </div>
      ${t.floorApplied ? '<p class="muted small">Se aplicó el mínimo de seguridad de kcal.</p>' : ''}
      <p class="muted small">Estimación orientativa (Mifflin-St Jeor). Ajusta según tu progreso real cada 2–3 semanas.</p>`;
  };
  form.oninput = summary;
  summary();
  form.onsubmit = (e) => {
    e.preventDefault();
    const cur = readForm();
    const errors = validateProfile(cur);
    if (errors.length) return alert(errors.join('\n'));
    store.saveProfile(user.id, cur);
    go('today');
  };
}

// ---------- Ajustes ----------
function renderSettings() {
  const s = store.getSettings();
  $('#main').innerHTML = `
    <section class="card">
      <h2>Ajustes</h2>
      <form id="settings-form" class="form">
        <label>Clave API de Gemini (gratis, para analizar fotos)
          <input name="apiKey" type="password" value="${esc(s.apiKey)}" autocomplete="off" placeholder="AIza…">
        </label>
        <p class="muted small">Créala gratis en Google AI Studio (aistudio.google.com). Se guarda solo en este dispositivo. Nunca la subas a GitHub.</p>
        <label>Modelo <input name="model" value="${esc(s.model)}"></label>
        <label class="check"><input type="checkbox" name="includeBurned" ${s.includeBurned ? 'checked' : ''}>
          Sumar calorías quemadas al presupuesto del día</label>
        <button class="btn primary block">Guardar ajustes</button>
      </form>
    </section>

    <section class="card">
      <h3>Actividad (Xiaomi / Mi Fitness)</h3>
      <p class="muted small">Importa un CSV o JSON con fecha y kcal activas: <code>date,active_kcal</code> (ej. <code>2026-12-26,420</code>).</p>
      <input type="file" id="activity-file" accept=".csv,.json,application/json,text/csv">
    </section>

    <section class="card">
      <h3>Datos</h3>
      <div class="row">
        <button class="btn" id="export-btn">Exportar JSON</button>
        <label class="btn" for="import-file">Importar JSON<input id="import-file" type="file" accept="application/json" hidden></label>
      </div>
      <p class="muted small">Sesión: ${esc(user.email || user.name)}</p>
      <button class="btn danger" id="reset-btn">Borrar datos de este usuario</button>
    </section>`;

  $('#settings-form').onsubmit = (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    store.saveSettings({
      apiKey: String(f.get('apiKey')).trim(),
      model: String(f.get('model')).trim() || 'gemini-3.8-flash',
      includeBurned: f.get('includeBurned') === 'on',
    });
    alert('Ajustes guardados');
  };

  $('#activity-file').onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const rows = parseActivityFile(await file.text());
    rows.forEach((r) => store.setBurned(user.id, r.date, r.kcal, 'Archivo importado'));
    alert(`Importados ${rows.length} días de actividad`);
  };

  $('#export-btn').onclick = () => {
    const blob = new Blob([store.exportAll(user.id)], { type: 'application/json' });
    const a = Object.assign(document.createElement('a'), {
      href: URL.createObjectURL(blob),
      download: `live-calorie-tracker-${todayKey()}.json`,
    });
    a.click();
  };

  $('#import-file').onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      store.importAll(user.id, await file.text());
      alert('Datos importados');
      go('today');
    } catch (err) {
      alert('Error al importar: ' + err.message);
    }
  };

  $('#reset-btn').onclick = () => {
    if (!confirm('Esto borra perfil y comidas de este usuario en este dispositivo. ¿Continuar?')) return;
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (k.startsWith(`lct:${user.id}:`)) localStorage.removeItem(k);
    }
    go('today');
  };
}

boot();
