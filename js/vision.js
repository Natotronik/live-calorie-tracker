// Análisis de fotos de comida con la Gemini API (nivel gratuito de Google AI Studio).
// La clave API la pone el usuario en Ajustes y se guarda solo en su dispositivo.

const API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';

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

// Gemini devuelve el texto en candidates[0].content.parts; ignora las partes de "pensamiento".
export function extractGeminiText(data) {
  const parts = data?.candidates?.[0]?.content?.parts || [];
  return parts
    .filter((p) => p.text && !p.thought)
    .map((p) => p.text)
    .join('');
}

export async function analyzeFoodPhoto({ apiKey, model, imageDataUrl, hint = '' }) {
  if (!apiKey) throw new Error('Añade tu clave API de Gemini en Ajustes');
  const base64 = imageDataUrl.split(',')[1];
  const res = await fetch(`${API_BASE}/${encodeURIComponent(model)}:generateContent`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-goog-api-key': apiKey,
    },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM }] },
      contents: [
        {
          parts: [
            { inline_data: { mime_type: 'image/jpeg', data: base64 } },
            { text: `Estima las calorías de este plato.${hint ? ' Contexto: ' + hint : ''}` },
          ],
        },
      ],
      generationConfig: { responseMimeType: 'application/json' },
    }),
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Error de la API de Gemini (${res.status}): ${body.slice(0, 200)}`);
  }
  const data = await res.json();
  return parseFoodJson(extractGeminiText(data));
}
