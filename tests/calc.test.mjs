import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bmr, tdee, dailyTarget, macros, remainingBudget, validateProfile } from '../js/calc.js';
import { parseFoodJson, extractGeminiText } from '../js/vision.js';
import { parseActivityFile } from '../js/health.js';

const male = { sex: 'male', age: 30, heightCm: 180, weightKg: 80, activity: 'moderate', goal: 'lose' };
const female = { sex: 'female', age: 28, heightCm: 165, weightKg: 60, activity: 'sedentary', goal: 'lose' };

test('TMB Mifflin-St Jeor hombre y mujer', () => {
  assert.equal(bmr(male), 1780);
  assert.equal(bmr(female), 1330.25);
});

test('TDEE = TMB x factor de actividad', () => {
  assert.equal(Math.round(tdee(male)), 2759);
});

test('objetivo bajar de peso aplica déficit del 20%', () => {
  const t = dailyTarget(male);
  assert.equal(t.maintenance, 2759);
  assert.equal(t.target, 2207);
  assert.equal(t.balance, -552);
  assert.equal(t.floorApplied, false);
});

test('objetivo músculo aplica superávit del 10%', () => {
  const t = dailyTarget({ ...male, goal: 'muscle' });
  assert.equal(t.target, Math.round(2759 * 1.1));
  assert.ok(t.balance > 0);
});

test('nunca baja del mínimo de seguridad', () => {
  const t = dailyTarget({ sex: 'female', age: 60, heightCm: 155, weightKg: 45, activity: 'sedentary', goal: 'lose' });
  assert.equal(t.target, 1200);
  assert.equal(t.floorApplied, true);
});

test('macros: proteína según peso y objetivo, grasa 25% de kcal', () => {
  const m = macros(male, 2207);
  assert.equal(m.protein_g, 160); // 80 kg x 2.0 g
  assert.equal(m.fat_g, Math.round((2207 * 0.25) / 9));
  assert.ok(m.carbs_g > 0);
});

test('presupuesto restante, con y sin actividad quemada', () => {
  assert.deepEqual(remainingBudget({ target: 2000, consumed: 1500 }), { budget: 2000, remaining: 500 });
  assert.deepEqual(remainingBudget({ target: 2000, consumed: 1500, burned: 300, includeBurned: true }), {
    budget: 2300,
    remaining: 800,
  });
  assert.equal(remainingBudget({ target: 2000, consumed: 2100 }).remaining, -100);
});

test('validación de perfil', () => {
  assert.deepEqual(validateProfile(male), []);
  assert.ok(validateProfile({ ...male, age: 5 }).length > 0);
  assert.ok(validateProfile({ ...male, goal: 'nope' }).length > 0);
});

test('parseFoodJson lee JSON dentro de texto y suma totales', () => {
  const text = `Aquí va: {"items":[{"name":"Arroz","grams":200,"kcal":260,"protein_g":5,"carbs_g":56,"fat_g":0.6},
    {"name":"Pollo","grams":150,"kcal":250,"protein_g":46,"carbs_g":0,"fat_g":5}],"confidence":"medium","notes":"ok"}`;
  const r = parseFoodJson(text);
  assert.equal(r.items.length, 2);
  assert.equal(r.total.kcal, 510);
  assert.equal(r.total.protein_g, 51);
  assert.equal(r.confidence, 'medium');
});

test('extractGeminiText toma el texto de candidates y omite partes de pensamiento', () => {
  const data = {
    candidates: [{ content: { parts: [{ text: 'pensando', thought: true }, { text: '{"items":[]}' }] } }],
  };
  assert.equal(extractGeminiText(data), '{"items":[]}');
  assert.equal(extractGeminiText({}), '');
});

test('parseFoodJson falla sin JSON', () => {
  assert.throws(() => parseFoodJson('no hay nada aquí'));
});

test('parseActivityFile acepta CSV con y sin cabecera, y JSON', () => {
  assert.deepEqual(parseActivityFile('date,active_kcal\n2026-12-25,400\n2026-12-26,512'), [
    { date: '2026-12-25', kcal: 400 },
    { date: '2026-12-26', kcal: 512 },
  ]);
  assert.deepEqual(parseActivityFile('[{"date":"2026-12-26","active_kcal":300}]'), [{ date: '2026-12-26', kcal: 300 }]);
});
