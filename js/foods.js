// Base pequeña de alimentos (valores aproximados por 100 g).
// Sirve para registrar comidas sin foto. Amplíala libremente.

export const FOODS = [
  { name: 'Arroz blanco cocido', kcal: 130, protein_g: 2.7, carbs_g: 28, fat_g: 0.3 },
  { name: 'Arroz integral cocido', kcal: 123, protein_g: 2.7, carbs_g: 25.6, fat_g: 1 },
  { name: 'Pechuga de pollo cocida', kcal: 165, protein_g: 31, carbs_g: 0, fat_g: 3.6 },
  { name: 'Muslo de pollo asado', kcal: 209, protein_g: 26, carbs_g: 0, fat_g: 10.9 },
  { name: 'Carne de res magra cocida', kcal: 217, protein_g: 26, carbs_g: 0, fat_g: 12 },
  { name: 'Huevo entero', kcal: 155, protein_g: 13, carbs_g: 1.1, fat_g: 11 },
  { name: 'Clara de huevo', kcal: 52, protein_g: 11, carbs_g: 0.7, fat_g: 0.2 },
  { name: 'Salmón cocido', kcal: 206, protein_g: 22, carbs_g: 0, fat_g: 12 },
  { name: 'Atún en agua (escurrido)', kcal: 116, protein_g: 26, carbs_g: 0, fat_g: 1 },
  { name: 'Avena cruda', kcal: 389, protein_g: 17, carbs_g: 66, fat_g: 7 },
  { name: 'Pan integral', kcal: 247, protein_g: 13, carbs_g: 41, fat_g: 3.4 },
  { name: 'Tortilla de maíz', kcal: 218, protein_g: 5.7, carbs_g: 44.6, fat_g: 2.9 },
  { name: 'Papa cocida', kcal: 87, protein_g: 1.9, carbs_g: 20, fat_g: 0.1 },
  { name: 'Camote (batata) cocido', kcal: 90, protein_g: 2, carbs_g: 21, fat_g: 0.2 },
  { name: 'Frijoles cocidos', kcal: 127, protein_g: 8.7, carbs_g: 22.8, fat_g: 0.5 },
  { name: 'Lentejas cocidas', kcal: 116, protein_g: 9, carbs_g: 20, fat_g: 0.4 },
  { name: 'Yogur griego natural', kcal: 59, protein_g: 10, carbs_g: 3.6, fat_g: 0.4 },
  { name: 'Queso fresco', kcal: 264, protein_g: 18, carbs_g: 3, fat_g: 20 },
  { name: 'Leche entera', kcal: 61, protein_g: 3.2, carbs_g: 4.8, fat_g: 3.3 },
  { name: 'Plátano', kcal: 89, protein_g: 1.1, carbs_g: 23, fat_g: 0.3 },
  { name: 'Manzana', kcal: 52, protein_g: 0.3, carbs_g: 14, fat_g: 0.2 },
  { name: 'Aguacate', kcal: 160, protein_g: 2, carbs_g: 8.5, fat_g: 14.7 },
  { name: 'Brócoli cocido', kcal: 35, protein_g: 2.4, carbs_g: 7, fat_g: 0.4 },
  { name: 'Ensalada mixta', kcal: 20, protein_g: 1.5, carbs_g: 3.5, fat_g: 0.2 },
  { name: 'Aceite de oliva', kcal: 884, protein_g: 0, carbs_g: 0, fat_g: 100 },
  { name: 'Almendras', kcal: 579, protein_g: 21, carbs_g: 22, fat_g: 50 },
  { name: 'Mantequilla de maní', kcal: 588, protein_g: 25, carbs_g: 20, fat_g: 50 },
  { name: 'Proteína en polvo (whey)', kcal: 380, protein_g: 75, carbs_g: 8, fat_g: 5 },
];

export function searchFoods(query) {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return FOODS.filter((f) => f.name.toLowerCase().includes(q)).slice(0, 8);
}

// Escala los valores por 100 g a la cantidad indicada.
export function scaleFood(food, grams) {
  const f = grams / 100;
  return {
    name: `${food.name} (${Math.round(grams)} g)`,
    kcal: Math.round(food.kcal * f),
    protein_g: Math.round(food.protein_g * f),
    carbs_g: Math.round(food.carbs_g * f),
    fat_g: Math.round(food.fat_g * f),
  };
}
