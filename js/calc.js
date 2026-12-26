// Cálculos nutricionales puros (sin DOM) — fáciles de testear.
// Fórmulas: Mifflin-St Jeor para TMB, factor de actividad para TDEE.

export const ACTIVITY = {
  sedentary: { label: 'Sedentario (poco o nada de ejercicio)', factor: 1.2 },
  light: { label: 'Ligero (1-3 días/semana)', factor: 1.375 },
  moderate: { label: 'Moderado (3-5 días/semana)', factor: 1.55 },
  active: { label: 'Intenso (6-7 días/semana)', factor: 1.725 },
  athlete: { label: 'Muy intenso (atleta / trabajo físico)', factor: 1.9 },
};

// adjust: porcentaje sobre mantenimiento (negativo = déficit).
// protein: gramos de proteína por kg de peso corporal.
export const GOALS = {
  lose: { label: 'Bajar de peso', adjust: -0.2, protein: 2.0 },
  lean: { label: 'Reducir grasa y mantenerme lean', adjust: -0.1, protein: 2.2 },
  muscle: { label: 'Desarrollar músculo', adjust: 0.1, protein: 1.8 },
};

// Mínimos de seguridad recomendados (kcal/día).
export const FLOOR_KCAL = { male: 1500, female: 1200 };

export function bmr({ sex, weightKg, heightCm, age }) {
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age;
  return sex === 'female' ? base - 161 : base + 5;
}

export function tdee(profile) {
  return bmr(profile) * ACTIVITY[profile.activity].factor;
}

export function validateProfile(p) {
  const errors = [];
  if (!['male', 'female'].includes(p.sex)) errors.push('Selecciona sexo');
  if (!(p.age >= 14 && p.age <= 100)) errors.push('Edad entre 14 y 100');
  if (!(p.heightCm >= 100 && p.heightCm <= 230)) errors.push('Altura entre 100 y 230 cm');
  if (!(p.weightKg >= 30 && p.weightKg <= 300)) errors.push('Peso entre 30 y 300 kg');
  if (!ACTIVITY[p.activity]) errors.push('Selecciona nivel de actividad');
  if (!GOALS[p.goal]) errors.push('Selecciona objetivo');
  return errors;
}

// Devuelve el presupuesto diario según objetivo.
// balance = target - maintenance (negativo = déficit, positivo = superávit).
export function dailyTarget(profile) {
  const maintenance = tdee(profile);
  const goal = GOALS[profile.goal];
  const floor = FLOOR_KCAL[profile.sex];
  const raw = maintenance * (1 + goal.adjust);
  const target = Math.max(raw, floor);
  return {
    maintenance: Math.round(maintenance),
    target: Math.round(target),
    balance: Math.round(target - maintenance),
    floorApplied: raw < floor,
  };
}

// Macros: proteína según objetivo, grasa 25% de las kcal, carbohidratos el resto.
export function macros(profile, kcal) {
  const protein_g = Math.round(profile.weightKg * GOALS[profile.goal].protein);
  const fat_g = Math.round((kcal * 0.25) / 9);
  const carbs_g = Math.max(0, Math.round((kcal - protein_g * 4 - fat_g * 9) / 4));
  return { protein_g, fat_g, carbs_g };
}

// Presupuesto restante del día.
// Si includeBurned es true, la actividad quemada aumenta lo que puedes comer.
export function remainingBudget({ target, consumed, burned = 0, includeBurned = false }) {
  const budget = target + (includeBurned ? burned : 0);
  return {
    budget: Math.round(budget),
    remaining: Math.round(budget - consumed),
  };
}
