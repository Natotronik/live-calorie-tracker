// Sincronización de actividad (calorías quemadas).
//
// Ruta 1 (Android, recomendada): Health Connect. Xiaomi Fit / Mi Fitness puede escribir ahí
// en regiones compatibles. Un plugin nativo de Capacitor llamado "HealthConnect" expone
// readActiveCalories({ date }) -> { kcal }. Ver docs/ANDROID_IOS.md.
//
// Ruta 2 (fallback universal): importar un archivo CSV o JSON exportado desde tu app.
// Xiaomi no ofrece una API pública, así que esta es la vía sin plugin.

export const health = {
  available() {
    return Boolean(window.Capacitor?.Plugins?.HealthConnect);
  },
  async readActiveCalories(date) {
    const plugin = window.Capacitor?.Plugins?.HealthConnect;
    if (!plugin) throw new Error('Health Connect no está disponible en este dispositivo');
    const { kcal } = await plugin.readActiveCalories({ date });
    return Number(kcal) || 0;
  },
};

// Acepta:
//   CSV:  date,active_kcal   (cabecera opcional; fecha YYYY-MM-DD)
//   JSON: [{"date":"YYYY-MM-DD","active_kcal":123}, ...]
export function parseActivityFile(text) {
  const trimmed = text.trim();
  const rows = [];
  if (trimmed.startsWith('[')) {
    for (const r of JSON.parse(trimmed)) {
      rows.push({ date: String(r.date), kcal: Number(r.active_kcal ?? r.kcal) || 0 });
    }
  } else {
    for (const line of trimmed.split(/\r?\n/)) {
      const [date, kcal] = line.split(',').map((s) => s.trim());
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) continue; // salta cabeceras
      const n = Number(kcal);
      if (Number.isFinite(n)) rows.push({ date, kcal: n });
    }
  }
  return rows.filter((r) => /^\d{4}-\d{2}-\d{2}$/.test(r.date));
}
