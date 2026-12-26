// Análisis de fotos de comida con la API de Claude (visión).
// La clave API la pone el usuario en Ajustes y se guarda solo en su dispositivo.

const API_URL = 'https://api.anthropic.com/v1/messages';

const SYSTEM = `Eres un nutricionista experto en estimar calorías y macronutrientes de platos a partir de fotos.
Identifica cada alimento visible, estima su peso en gramos y sus valores nutricionales.
Responde SOLO con un objeto JSON válido, sin texto adicional, con esta forma:
{"items":[{"name":"string","grams":number,"kcal":number,"protein_g":number,"carbs_g":number,"fat_g":number}],"confidence":"low|medium|high","notes":"string"}
Si la imagen no contiene comida, devuelve items vacío y explícalo en notes.`;

// Redimensiona una imagen y devuelve un data URL JPEG.
export function resizeImage(file, maxSide = 1024, quality = 0.85) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/jpeg', quality));
    };
    img.onerror = (e) => {
      URL.revokeObjectURL(url);
      reject(e);
    };
    img.src = url;
  });
}

// Extrae y normaliza el JSON que devuelve el modelo.
export function parseFoodJson(text) {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end < 0) throw new Error('La respuesta no contiene JSON');
  const data = JSON.parse(text.slice(start, end + 1));
  const num = (v) => (Number.isFinite(Number(v)) ? Math.max(0, Math.round(Number(v))) : 0);
  const items = (Array.isArray(data.items) ? data.items : []).map((it) => ({
    name: String(it.name || 'Alimento'),
    grams: num(it.grams),
    kcal: num(it.kcal),
    protein_g: num(it.protein_g),
    carbs_g: num(it.carbs_g),
    fat_g: num(it.fat_g),
  }));
  const total = items.reduce(
    (t, it) => ({
      kcal: t.kcal + it.kcal,
      protein_g: t.protein_g + it.protein_g,
      carbs_g: t.carbs_g + it.carbs_g,
      fat_g: t.fat_g + it.fat_g,
    }),
    { kcal: 0, protein_g: 0, carbs_g: 0, fat_g: 0 },
  );
  return { items, total, confidence: data.confidence || 'low', notes: data.notes || '' };
}

export async function analyzeFoodPhoto({ apiKey, model, imageDataUrl, hint = '' }) {
  if (!apiKey) throw new Error('Añade tu clave API de Claude en Ajustes');
  const base64 = imageDataUrl.split(',')[1];
  const res = await fetch(API_URL, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
      // Necesario para llamar a la API desde el navegador (uso personal con tu propia clave).
      'anthropic-dangerous-direct-browser-access': 'true',
    },
    body: JSON.stringify({
      model,
      max_tokens: 1024,
      system: SYSTEM,
      messages: [
        {
          role: 'user',
          content: [
            { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: base64 } },
            { type: 'text', text: `Estima las calorías de este plato.${hint ? ' Contexto: ' + hint : ''}` },
          ],
        },
      ],
    }),
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Error de la API (${res.status}): ${body.slice(0, 200)}`);
  }
  const data = await res.json();
  const text = data.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
  return parseFoodJson(text);
}
