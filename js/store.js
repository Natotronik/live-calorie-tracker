// Almacenamiento local (localStorage), separado por usuario.
// Los datos viven en el dispositivo. Ver docs/ para la ruta de sincronización en la nube.

const PREFIX = 'lct:';
const SETTINGS_KEY = PREFIX + 'settings';

const read = (key, fallback) => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
};
const write = (key, value) => localStorage.setItem(key, JSON.stringify(value));

export function dateKey(d) {
  const z = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
}

// ---- Ajustes globales del dispositivo ----
export function getSettings() {
  return { apiKey: '', model: 'claude-sonnet-5-6', includeBurned: false, ...read(SETTINGS_KEY, {}) };
}
export function saveSettings(patch) {
  write(SETTINGS_KEY, { ...getSettings(), ...patch });
}

// ---- Sesión ----
const SESSION_KEY = PREFIX + 'session';
export function getSession() {
  return read(SESSION_KEY, null);
}
export function setSession(user) {
  write(SESSION_KEY, user);
}
export function clearSession() {
  localStorage.removeItem(SESSION_KEY);
}

// ---- Perfil por usuario ----
const profileKey = (uid) => `${PREFIX}${uid}:profile`;
export function getProfile(uid) {
  return read(profileKey(uid), null);
}
export function saveProfile(uid, profile) {
  write(profileKey(uid), profile);
}

// ---- Días: { meals: [], burned: number, burnedSource: string } ----
const dayKey = (uid, date) => `${PREFIX}${uid}:day:${date}`;

export function getDay(uid, date) {
  return read(dayKey(uid, date), { meals: [], burned: 0, burnedSource: '' });
}
function saveDay(uid, date, day) {
  write(dayKey(uid, date), day);
}

export function addMeal(uid, date, meal) {
  const day = getDay(uid, date);
  day.meals.push({ id: crypto.randomUUID(), time: new Date().toISOString(), ...meal });
  saveDay(uid, date, day);
}

export function deleteMeal(uid, date, mealId) {
  const day = getDay(uid, date);
  day.meals = day.meals.filter((m) => m.id !== mealId);
  saveDay(uid, date, day);
}

export function setBurned(uid, date, kcal, source) {
  const day = getDay(uid, date);
  day.burned = Math.round(kcal);
  day.burnedSource = source;
  saveDay(uid, date, day);
}

// Lista de fechas guardadas para un usuario (más recientes primero).
export function listDates(uid) {
  const prefix = `${PREFIX}${uid}:day:`;
  const dates = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k.startsWith(prefix)) dates.push(k.slice(prefix.length));
  }
  return dates.sort().reverse();
}

// ---- Exportar / importar todo ----
export function exportAll(uid) {
  const out = { app: 'live-calorie-tracker', version: 1, uid, profile: getProfile(uid), days: {} };
  for (const d of listDates(uid)) out.days[d] = getDay(uid, d);
  return JSON.stringify(out, null, 2);
}

export function importAll(uid, json) {
  const data = JSON.parse(json);
  if (data.app !== 'live-calorie-tracker') throw new Error('Archivo no válido');
  if (data.profile) saveProfile(uid, data.profile);
  for (const [date, day] of Object.entries(data.days || {})) saveDay(uid, date, day);
}
